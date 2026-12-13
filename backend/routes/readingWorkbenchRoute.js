import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { stopWritesWhen } from '../middleware/siteControls.js';
import { Book } from '../models/bookModel.js';
import { User } from '../models/userModel.js';
import { Annotation } from '../models/annotationModel.js';
import { ReadingProgress } from '../models/readingProgressModel.js';
import { Parlour } from '../models/parlourModel.js';
import { ChapterCheckpoint, ChapterThread, PassageConnection } from '../models/readingWorkbenchModel.js';
import { auditEmitter } from '../utils/eventBus.js';

const router = express.Router();
const id = (value) => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
const text = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const integer = (value, max) => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= max ? Number(value) : 0;
const bookFields = 'title author image isbn pageCount ebookFormat';
const passageFields = 'bookId selectedText marginNote page cfiRange';
const passage = { select: passageFields, populate: { path: 'bookId', select: bookFields } };

router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
router.use(protect);

const handler = (action) => (req, res, next) => Promise.resolve(action(req, res)).catch(next);

router.get('/checkpoints/:book', handler(async (req, res) => {
  if (!id(req.params.book)) return res.sendStatus(404);
  const reader = req.user._id;
  const book = req.params.book;
  const checkpoints = await ChapterCheckpoint.find({ reader, book }).sort({ chapter: -1 }).limit(12).lean();
  const latest = checkpoints[0];
  const notes = latest ? await Annotation.find({ userId: reader, bookId: book, page: { $lte: latest.page } })
    .select(passageFields).sort({ page: -1, createdAt: -1 }).limit(6).lean() : [];
  res.json({ checkpoints, notes, through: latest?.chapter || 0 });
}));

router.put('/checkpoints/:book', handler(async (req, res) => {
  const book = req.params.book;
  if (!id(book) || !(await Book.exists({ _id: book }))) return res.sendStatus(404);
  const chapter = integer(req.body?.chapter, 10000);
  const page = integer(req.body?.page, 100000);
  if (!chapter || !page) return res.status(400).json({ message: 'Enter a completed chapter and its ending page.' });
  const filter = { reader: req.user._id, book, chapter };
  const update = { $set: {
    title: text(req.body.title, 160), note: text(req.body.note, 1600), page,
    location: text(req.body.location, 800),
  } };
  try {
    const checkpoint = await ChapterCheckpoint.findOneAndUpdate(filter, update, { new: true, upsert: true });
    res.json(checkpoint);
  } catch (error) {
    if (error.code !== 11000) throw error;
    const checkpoint = await ChapterCheckpoint.findOneAndUpdate(filter, update, { new: true });
    res.json(checkpoint);
  }
}));

router.get('/queue', handler(async (req, res) => {
  const minutes = integer(req.query.minutes, 1440);
  if (!minutes) return res.status(400).json({ message: 'Enter a reading window from 1 to 1,440 minutes.' });
  const [user, progress, checkpoints] = await Promise.all([
    User.findById(req.user._id).select('savedShelf').lean(),
    ReadingProgress.find({ userId: req.user._id }).select('bookId page percentage totalPages status readingMinutes lastReadAt').sort({ lastReadAt: -1 }).lean(),
    ChapterCheckpoint.aggregate([
      { $match: { reader: req.user._id } },
      { $sort: { chapter: -1 } },
      { $group: { _id: '$book', page: { $first: '$page' }, chapter: { $first: '$chapter' } } },
    ]),
  ]);
  const shelf = user?.savedShelf || [];
  const byProgress = new Map(progress.map((item) => [String(item.bookId), item]));
  const byCheckpoint = new Map(checkpoints.map((item) => [String(item._id), item]));
  const ids = [...new Set([...progress.map((item) => String(item.bookId)), ...shelf.map((item) => String(item.bookId)), ...byCheckpoint.keys()])].filter(id);
  const books = await Book.find({ _id: { $in: ids } }).select(bookFields).lean();
  const shelfFinished = new Set(shelf.filter((item) => (item.readingStatus || item.status) === 'finished').map((item) => String(item.bookId)));
  const sample = progress.filter((item) => item.status === 'finished' && item.readingMinutes >= 15 && item.totalPages >= 20);
  const measured = sample.reduce((sum, item) => sum + item.totalPages / item.readingMinutes, 0) / (sample.length || 1);
  const pace = measured >= 0.2 && measured <= 4 ? measured : 0.8;
  const budget = Math.max(1, Math.floor(pace * minutes));
  const items = books.flatMap((book) => {
    const key = String(book._id);
    const current = byProgress.get(key);
    const mark = byCheckpoint.get(key);
    if (shelfFinished.has(key) || current?.status === 'finished') return [];
    const total = book.pageCount || 0;
    const start = Math.max(1, current?.page || 1, mark ? mark.page + 1 : 1);
    if (total > 0 && start > total) return [];
    const pages = total > 0 ? Math.min(total - start + 1, budget) : 0;
    const chapterSize = mark && mark.chapter >= 2 && mark.page >= mark.chapter ? Math.round(mark.page / mark.chapter) : 0;
    const chapters = chapterSize && pages >= chapterSize ? Math.floor(pages / chapterSize) : 0;
    return [{ book, start, end: pages ? start + pages - 1 : null, pages, chapters, lastChapter: mark?.chapter || 0,
      resumes: Boolean(current || mark), finishes: Boolean(pages && start + pages - 1 === total) }];
  }).sort((a, b) => Number(b.finishes) - Number(a.finishes) || Number(b.resumes) - Number(a.resumes) || b.pages - a.pages);
  res.json({ items: items.slice(0, 10), pace: Math.round(pace * 100) / 100, personalized: pace === measured });
}));

router.get('/passages', handler(async (req, res) => {
  const query = { userId: req.user._id };
  if (req.query.book) {
    if (!id(req.query.book)) return res.sendStatus(404);
    query.bookId = req.query.book;
  }
  const passages = await Annotation.find(query).select(passageFields).populate('bookId', bookFields).sort({ createdAt: -1 }).limit(150).lean();
  res.json(passages.filter((entry) => entry.bookId));
}));

router.get('/connections', handler(async (req, res) => {
  const items = await PassageConnection.find({ reader: req.user._id }).sort({ createdAt: -1 }).limit(100)
    .populate({ path: 'first', ...passage }).populate({ path: 'second', ...passage }).lean();
  res.json(items);
}));

router.post('/connections', handler(async (req, res) => {
  const { first, second } = req.body || {};
  const theme = text(req.body?.theme, 80);
  const note = text(req.body?.note, 1200);
  if (!id(first) || !id(second) || first === second || !theme || !note) {
    return res.status(400).json({ message: 'Choose two highlights and enter a theme and note.' });
  }
  const annotations = await Annotation.find({ userId: req.user._id, _id: { $in: [first, second] } }).select('bookId').lean();
  if (annotations.length !== 2 || String(annotations[0].bookId) === String(annotations[1].bookId)) {
    return res.status(400).json({ message: 'Choose your own highlights from two different books.' });
  }
  const [left, right] = [first, second].map((value) => value.toLowerCase()).sort();
  try {
    const item = await PassageConnection.create({ reader: req.user._id, first: left, second: right, theme, note });
    res.status(201).json(item);
  } catch (error) {
    if (error.code !== 11000) throw error;
    res.status(409).json({ message: 'These passages are already connected.' });
  }
}));

router.delete('/connections/:id', handler(async (req, res) => {
  if (!id(req.params.id)) return res.sendStatus(404);
  const result = await PassageConnection.deleteOne({ reader: req.user._id, _id: req.params.id });
  res.sendStatus(result.deletedCount ? 204 : 404);
}));

router.get('/circles', handler(async (req, res) => {
  const filter = { archivedAt: null, 'readingCircle.nextMeeting': { $gte: new Date() }, 'readingCircle.book': { $exists: true } };
  if (req.query.book) {
    if (!id(req.query.book)) return res.sendStatus(400);
    filter['readingCircle.book'] = req.query.book;
  }
  const pace = integer(req.query.pace, 14);
  if (pace) filter['readingCircle.chaptersPerWeek'] = pace;
  const from = req.query.from ? new Date(req.query.from) : null;
  if (from && Number.isFinite(from.getTime()) && from > filter['readingCircle.nextMeeting'].$gte) filter['readingCircle.nextMeeting'].$gte = from;
  const until = req.query.until ? new Date(req.query.until) : null;
  if (until && Number.isFinite(until.getTime())) filter['readingCircle.nextMeeting'].$lte = until;
  const items = await Parlour.find(filter).select('slug title desc members readingCircle readingSchedule')
    .populate('readingCircle.book', bookFields).sort({ 'readingCircle.nextMeeting': 1 }).limit(50).lean();
  res.json(items.filter((room) => room.readingCircle.book).map(({ readingSchedule, ...room }) => ({
    ...room, readingSchedule: (readingSchedule || []).map(({ weekLabel, chapterRange, targetDate }) => ({ weekLabel, chapterRange, targetDate })),
  })));
}));

router.use('/rooms', stopWritesWhen('communityReadOnly', 'Community is temporarily read-only.', { allowAdmin: false }));
const findRoom = (slug) => Parlour.findOne({ slug, archivedAt: null });
const joined = (room, req) => room.membersList.includes(req.user.username);
const host = (room, req) => room.curator === req.user.username || req.user.role === 'admin';
const roomEvent = (room) => auditEmitter.logEvent('chapter-club:changed', { slug: room.slug });

router.put('/rooms/:slug/circle', handler(async (req, res) => {
  const room = await findRoom(req.params.slug);
  if (!room) return res.sendStatus(404);
  if (!host(room, req)) return res.status(403).json({ message: 'Only the room host can edit the circle.' });
  const book = id(req.body?.book) ? await Book.findById(req.body.book).select(bookFields).lean() : null;
  const chaptersPerWeek = integer(req.body?.pace, 14);
  const capacity = req.body?.capacity == null ? 8 : integer(req.body.capacity, 24);
  const nextMeeting = new Date(req.body?.meeting || '');
  if (!book || !chaptersPerWeek || capacity < 2 || !Number.isFinite(nextMeeting.getTime()) || nextMeeting <= new Date()) {
    return res.status(400).json({ message: 'Choose a catalog book, a weekly pace, a group size from 2 to 24, and a future meeting.' });
  }
  room.readingCircle = { book: book._id, chaptersPerWeek, capacity, nextMeeting };
  room.currentBook = book.title;
  room.currentBookAuthor = book.author;
  room.currentBookCover = book.image || '';
  await room.save();
  roomEvent(room);
  res.json(room.readingCircle);
}));

const throughChapter = async (reader, book) => {
  const latest = await ChapterCheckpoint.findOne({ reader, book }).sort({ chapter: -1 }).select('chapter').lean();
  return latest?.chapter || 0;
};

router.get('/rooms/:slug/threads', handler(async (req, res) => {
  const room = await findRoom(req.params.slug);
  if (!room) return res.sendStatus(404);
  if (!joined(room, req)) return res.status(403).json({ message: 'Join the room to see its chapter threads.' });
  if (!room.readingCircle?.book) return res.json({ through: 0, threads: [] });
  const book = room.readingCircle.book;
  const through = await throughChapter(req.user._id, book);
  // Fetch locked metadata separately so spoiler text is never serialized for an ineligible reader.
  const filter = { room: room._id, book };
  const [locked, open] = await Promise.all([
    ChapterThread.find({ ...filter, chapter: { $gt: through } }).select('chapter kind createdAt').sort({ createdAt: -1 }).limit(50).lean(),
    ChapterThread.find({ ...filter, chapter: { $lte: through } }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);
  const threads = [...locked.map((item) => ({ ...item, locked: true })), ...open]
    .sort((a, b) => b.createdAt - a.createdAt).slice(0, 50);
  res.json({ through, threads });
}));

router.post('/rooms/:slug/threads', handler(async (req, res) => {
  const room = await findRoom(req.params.slug);
  if (!room) return res.sendStatus(404);
  if (!joined(room, req)) return res.sendStatus(403);
  const book = room.readingCircle?.book;
  const chapter = integer(req.body?.chapter, 10000);
  const content = text(req.body?.text, 1800);
  const kind = req.body?.kind;
  const passageText = kind === 'annotation' ? text(req.body?.passage, 600) : '';
  if (!book || !chapter || !content || !['discussion', 'annotation'].includes(kind) || (kind === 'annotation' && !passageText)) {
    return res.status(400).json({ message: 'Choose a chapter and add a message or annotated passage.' });
  }
  if (chapter > await throughChapter(req.user._id, book)) return res.status(403).json({ message: 'Mark that chapter complete in the reader first.' });
  const thread = await ChapterThread.create({ room: room._id, book, author: req.user._id, name: req.user.username, chapter, kind, text: content, passage: passageText });
  roomEvent(room);
  res.status(201).json(thread);
}));

router.post('/rooms/:slug/threads/:thread/replies', handler(async (req, res) => {
  const room = await findRoom(req.params.slug);
  if (!room || !id(req.params.thread) || !room.readingCircle?.book) return res.sendStatus(404);
  if (!joined(room, req)) return res.sendStatus(403);
  const content = text(req.body?.text, 900);
  if (!content) return res.status(400).json({ message: 'Enter a reply.' });
  const through = await throughChapter(req.user._id, room.readingCircle.book);
  const thread = await ChapterThread.findOneAndUpdate(
    { _id: req.params.thread, room: room._id, book: room.readingCircle.book, chapter: { $lte: through }, 'replies.99': { $exists: false } },
    { $push: { replies: { author: req.user._id, name: req.user.username, text: content } } }, { new: true },
  );
  if (!thread) return res.status(409).json({ message: 'This thread is locked, full, or unavailable.' });
  roomEvent(room);
  res.sendStatus(201);
}));

router.delete('/rooms/:slug/threads/:thread', handler(async (req, res) => {
  const room = await findRoom(req.params.slug);
  if (!room || !id(req.params.thread)) return res.sendStatus(404);
  const filter = { _id: req.params.thread, room: room._id };
  if (!host(room, req)) filter.author = req.user._id;
  const result = await ChapterThread.deleteOne(filter);
  if (!result.deletedCount) return res.sendStatus(404);
  roomEvent(room);
  res.sendStatus(204);
}));

export default router;
