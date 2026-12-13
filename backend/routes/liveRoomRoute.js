import express from 'express';
import { randomUUID } from 'node:crypto';
import { stopWritesWhen } from '../middleware/siteControls.js';
import { protect } from '../middleware/authMiddleware.js';
import { LiveRoom } from '../models/liveRoomModel.js';
import { Parlour } from '../models/parlourModel.js';

const router = express.Router();
const capacity = 6;
const idleLimit = 45_000;
const signalLimit = 384_000;
const meetingIce = (() => {
  try {
    const configured = JSON.parse(process.env.LIVE_ROOM_ICE_SERVERS || 'null');
    if (Array.isArray(configured)) return configured;
  } catch {
    console.warn('LIVE_ROOM_ICE_SERVERS must be a JSON array.');
  }
  return [{ urls: 'stun:stun.l.google.com:19302' }];
})();

// A revision check keeps joins, heartbeats, and signals atomic across backend workers.
async function withRoom(roomId, mutate) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const stored = await LiveRoom.findById(roomId).lean();
    const now = Date.now();
    const participants = (stored?.participants || []).filter((entry) => now - entry.seen <= idleLimit);
    const features = {
      messages: participants.length ? stored?.messages || [] : [],
      timer: participants.length ? stored?.timer || null : null,
    };
    const result = mutate(participants, now, features);
    if (result.status >= 400 || (!stored && !participants.length)) return result;
    const data = {
      revision: randomUUID(), participants,
      messages: participants.length ? features.messages : [],
      timer: participants.length ? features.timer : null,
      expiresAt: new Date(now + (participants.length ? idleLimit : 0)),
    };
    if (stored) {
      const update = await LiveRoom.updateOne({ _id: roomId, revision: stored.revision }, { $set: data });
      if (update.matchedCount) return result;
    } else {
      try {
        await LiveRoom.create({ _id: roomId, ...data });
        return result;
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
  }
  return { status: 503, body: { message: 'The room is busy. Try again in a moment.' } };
}

router.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
router.get('/active', async (req, res, next) => {
  try {
    const slug = req.query.room;
    if (slug !== undefined && (typeof slug !== 'string' || !/^[a-z0-9-]{1,110}$/.test(slug))) return res.sendStatus(400);
    const now = Date.now();
    const cutoff = now - idleLimit;
    const match = { archivedAt: null };
    if (slug) match.slug = slug;
    const active = await LiveRoom.aggregate([
      { $match: { expiresAt: { $gt: new Date(now) }, 'participants.seen': { $gte: cutoff } } },
      { $project: { count: { $size: { $filter: { input: '$participants', as: 'person', cond: { $gte: ['$$person.seen', cutoff] } } } } } },
      { $lookup: { from: Parlour.collection.name, localField: '_id', foreignField: '_id', as: 'parlour' } },
      { $unwind: '$parlour' },
      { $match: Object.fromEntries(Object.entries(match).map(([key, value]) => [`parlour.${key}`, value])) },
      { $sort: { count: -1, 'parlour.title': 1, _id: 1 } },
      { $limit: 80 },
      { $project: { _id: 0, count: 1, slug: '$parlour.slug', title: '$parlour.title', book: '$parlour.currentBook', chapters: '$parlour.currentChapter' } },
    ]);
    res.json(active.map((room) => ({ ...room, capacity })));
  } catch (error) { next(error); }
});

router.use(protect);
router.param('slug', async (req, res, next, slug) => {
  if (!/^[a-z0-9-]{1,110}$/.test(slug)) return res.sendStatus(404);
  try {
    const room = await Parlour.findOne({ slug, archivedAt: null }).select('membersList').lean();
    if (!room) return res.status(404).json({ message: 'Reading room unavailable.' });
    if (!room.membersList.includes(req.user.username)) return res.status(403).json({ message: 'Join the reading room before entering the live call.' });
    req.liveRoomId = room._id;
    next();
  } catch (error) { next(error); }
});

function roster(room) {
  return room.map(({ id, name, mic, camera, hand }) => ({ id, name, mic, camera, hand: Boolean(hand) }));
}

function session(req, room) {
  const id = req.body?.session;
  return room.find((entry) => entry.id === id && entry.account === String(req.user._id));
}

const expired = { status: 410, body: { message: 'This call session expired. Join again to reconnect.' } };

function handle(action) {
  return async (req, res, next) => {
    try {
      const { status, body } = await withRoom(req.liveRoomId, (participants, now, features) => action(req, participants, now, features));
      if (body) return res.status(status).json(body);
      return res.sendStatus(status);
    } catch (error) {
      next(error);
    }
  };
}

router.post('/:slug/join', handle((req, room, now, features) => {
  const account = String(req.user._id);
  const previous = room.findIndex((entry) => entry.account === account);
  if (previous >= 0) room.splice(previous, 1);
  if (room.length >= capacity) return { status: 409, body: { message: 'This call is full. Try again when someone leaves.' } };
  const id = randomUUID();
  room.push({ id, account, name: req.user.username, seen: now, mic: false, camera: false, hand: false, signals: [], sequence: 0 });
  return { status: 201, body: { id, participants: roster(room), iceServers: meetingIce, capacity, messages: features.messages, timer: features.timer } };
}));

router.post('/:slug/sync', handle((req, room, now, features) => {
  const participant = session(req, room);
  if (!participant) return expired;
  const { after, mic, camera } = req.body;
  if (!Number.isSafeInteger(after) || after < 0 || after > participant.sequence) return { status: 400 };
  participant.seen = now;
  participant.mic = mic === true;
  participant.camera = camera === true;
  participant.signals = participant.signals.filter((message) => message.sequence > after);
  return { status: 200, body: { participants: roster(room), signals: participant.signals, messages: features.messages, timer: features.timer } };
}));

router.post('/:slug/hand', handle((req, room) => {
  const participant = session(req, room);
  if (!participant) return expired;
  if (typeof req.body.raised !== 'boolean') return { status: 400 };
  participant.hand = req.body.raised;
  return { status: 200, body: { raised: participant.hand } };
}));

router.post('/:slug/messages', stopWritesWhen('communityReadOnly', 'Chat is temporarily read-only.', { allowAdmin: false }), handle((req, room, now, features) => {
  const participant = session(req, room);
  if (!participant) return expired;
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 500) return { status: 400, body: { message: 'Enter a message of up to 500 characters.' } };
  if (now - (participant.lastMessage || 0) < 1000) return { status: 429, body: { message: 'Wait a moment before sending another message.' } };
  participant.lastMessage = now;
  const message = { id: randomUUID(), sender: participant.id, name: participant.name, text, sentAt: now };
  features.messages = [...features.messages.slice(-39), message];
  return { status: 201, body: message };
}));

router.post('/:slug/timer', handle((req, room, now, features) => {
  const participant = session(req, room);
  if (!participant) return expired;
  const { minutes } = req.body;
  if (![0, 5, 10, 15, 25].includes(minutes)) return { status: 400 };
  if (features.timer?.endsAt > now && room.some((entry) => entry.id === features.timer.startedBy) && features.timer.startedBy !== participant.id) {
    return { status: 409, body: { message: 'The reader who started this timer can end it.' } };
  }
  features.timer = minutes ? { endsAt: now + minutes * 60_000, startedBy: participant.id, name: participant.name } : null;
  return { status: 200, body: { timer: features.timer } };
}));

router.post('/:slug/signal', handle((req, room) => {
  const participant = session(req, room);
  if (!participant) return expired;
  const { to, signal } = req.body;
  const target = room.find((entry) => entry.id === to);
  if (!target || target.id === participant.id) return { status: 404 };
  let payload;
  if (['offer', 'answer'].includes(signal?.type) && typeof signal.sdp === 'string' && signal.sdp.length <= 40_000) {
    payload = { type: signal.type, sdp: signal.sdp };
  } else if (signal?.type === 'ice' && typeof signal.candidate?.candidate === 'string' && signal.candidate.candidate.length <= 4096) {
    const { candidate, sdpMid, sdpMLineIndex, usernameFragment } = signal.candidate;
    if (![sdpMid, usernameFragment].every((value) => typeof value === 'string' && value.length <= 256 || value == null)
      || !(sdpMLineIndex == null || Number.isInteger(sdpMLineIndex) && sdpMLineIndex >= 0 && sdpMLineIndex <= 8)) return { status: 400 };
    payload = { type: 'ice', candidate: { candidate, sdpMid, sdpMLineIndex, usernameFragment } };
  } else return { status: 400 };
  const bytes = Buffer.byteLength(JSON.stringify(payload));
  if (target.signals.length >= 180 || target.signals.reduce((size, item) => size + item.bytes, bytes) > signalLimit) return { status: 429 };
  target.signals.push({ from: participant.id, sequence: ++target.sequence, signal: payload, bytes });
  return { status: 204 };
}));

router.post('/:slug/leave', handle((req, room) => {
  const participant = session(req, room);
  if (participant) room.splice(room.indexOf(participant), 1);
  return { status: 204 };
}));

export default router;
