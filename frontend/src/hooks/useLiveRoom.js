import { useEffect, useRef, useState } from 'react';
import { API_BASE_URL, liveRoomService } from '../services/api';
import { errorMessage } from '../components/community/communityData';

const messageForMedia = (error, kind) => {
  const device = kind === 'audio' ? 'microphone' : 'camera';
  return ['NotAllowedError', 'SecurityError'].includes(error.name)
    ? `Allow ${device} access in your browser to turn it on.`
    : `Could not start your ${device}. Check that it is connected and available.`;
};

export function useLiveRoom(slug, token) {
  const [session, setSession] = useState(null);
  const [joining, setJoining] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [remote, setRemote] = useState({});
  const [messages, setMessages] = useState([]);
  const [timer, setTimer] = useState(null);
  const [media, setMedia] = useState({ audio: false, video: false });
  const [localVideo, setLocalVideo] = useState(null);
  const [pending, setPending] = useState('');
  const [issue, setIssue] = useState('');
  const active = useRef(null);
  const requested = useRef(0);

  function dispose(call, keepalive = false) {
    if (!call || call.closed) return;
    call.closed = true;
    clearTimeout(call.timer);
    call.peers.forEach(({ peer }) => peer.close());
    call.tracks.forEach((track) => track.stop());
    if (keepalive) {
      fetch(`${API_BASE_URL}/live-rooms/${encodeURIComponent(slug)}/leave`, {
        method: 'POST', keepalive: true,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ session: call.id }),
      }).catch(() => {});
    } else {
      liveRoomService.leave(slug, call.id, token).catch(() => {});
    }
  }

  useEffect(() => {
    const onHide = () => { dispose(active.current, true); };
    const onRestore = (event) => { if (event.persisted && active.current?.closed) leave(); };
    window.addEventListener('pagehide', onHide);
    window.addEventListener('pageshow', onRestore);
    return () => {
      requested.current += 1;
      dispose(active.current, true);
      active.current = null;
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('pageshow', onRestore);
    };
    // This live room is mounted for a single authenticated reader and room.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, token]);

  const leave = () => {
    requested.current += 1;
    dispose(active.current);
    active.current = null;
    setSession(null); setJoining(false); setPending('');
    setParticipants([]); setRemote({}); setMessages([]); setTimer(null); setLocalVideo(null); setMedia({ audio: false, video: false });
  };

  function send(call, to, signal) {
    if (call.closed) return Promise.resolve();
    return liveRoomService.signal(slug, { session: call.id, to, signal }, token);
  }

  function connect(call, id, offering = false) {
    const existing = call.peers.get(id);
    if (existing) return existing;
    if (call.closed) return null;
    const peer = new RTCPeerConnection({ iceServers: call.iceServers });
    const stream = new MediaStream();
    const entry = { peer, stream, candidates: [], senders: {} };
    call.peers.set(id, entry);
    peer.ontrack = ({ track }) => {
      if (!call.closed) {
        stream.addTrack(track);
        setRemote((current) => ({ ...current, [id]: { stream, state: peer.connectionState } }));
      }
    };
    peer.onconnectionstatechange = () => {
      if (!call.closed && call.peers.get(id) === entry) {
        setRemote((current) => ({ ...current, [id]: { stream, state: peer.connectionState } }));
      }
    };
    peer.onicecandidate = ({ candidate }) => {
      if (candidate) send(call, id, { type: 'ice', candidate: candidate.toJSON() }).catch(() => {});
    };
    if (offering) {
      for (const kind of ['audio', 'video']) {
        const sender = peer.addTransceiver(kind, { direction: 'sendrecv' }).sender;
        entry.senders[kind] = sender;
        const track = call.tracks.get(kind);
        if (track) sender.replaceTrack(track).catch(() => {});
      }
    }
    return entry;
  }

  async function sync(call) {
    if (call.closed) return;
    try {
      const { data } = await liveRoomService.sync(slug, {
        session: call.id, after: call.after, mic: call.tracks.has('audio'), camera: call.tracks.has('video'),
      }, token);
      if (call.closed) return;
      setParticipants(data.participants);
      setMessages(data.messages || []);
      setTimer(data.timer || null);
      const others = new Set(data.participants.map(({ id }) => id).filter((id) => id !== call.id));

      for (const [id, entry] of call.peers) {
        if (others.has(id)) continue;
        call.peers.delete(id);
        entry.peer.close();
        setRemote((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)));
      }

      for (const id of others) {
        if (call.id > id || call.peers.has(id)) continue;
        try {
          const { peer } = connect(call, id, true);
          await peer.setLocalDescription(await peer.createOffer());
          await send(call, id, peer.localDescription.toJSON());
        } catch {
          call.peers.get(id)?.peer.close();
          call.peers.delete(id);
        }
      }

      for (const { sequence, from, signal } of data.signals) {
        if (call.closed) return;
        call.after = sequence;
        if (!others.has(from)) continue;
        try {
          const entry = connect(call, from);
          if (!entry) return;
          const { peer } = entry;
          if (signal.type === 'ice') {
            if (peer.remoteDescription) await peer.addIceCandidate(signal.candidate);
            else entry.candidates.push(signal.candidate);
          } else {
            await peer.setRemoteDescription(signal);
            for (const candidate of entry.candidates.splice(0)) await peer.addIceCandidate(candidate).catch(() => {});
            if (signal.type === 'offer') {
              for (const transceiver of peer.getTransceivers()) {
                const kind = transceiver.receiver.track.kind;
                transceiver.direction = 'sendrecv';
                entry.senders[kind] = transceiver.sender;
                await transceiver.sender.replaceTrack(call.tracks.get(kind) || null);
              }
              await peer.setLocalDescription(await peer.createAnswer());
              await send(call, from, peer.localDescription.toJSON());
            }
          }
        } catch {
          if (!call.closed) setIssue('A peer could not connect. Leave and rejoin if the connection does not recover.');
        }
      }
      if (call.syncFailed) { call.syncFailed = false; setIssue(''); }
    } catch (error) {
      if (call.closed) return;
      if ([401, 403, 404, 410].includes(error.response?.status)) {
        leave();
        setIssue(errorMessage(error, 'Your call session ended. Join again to reconnect.'));
        return;
      }
      call.syncFailed = true;
      setIssue('Connection interrupted. Reconnecting…');
    }
    if (!call.closed) call.timer = setTimeout(() => sync(call), 750);
  }

  const join = async () => {
    if (active.current || joining) return;
    if (typeof RTCPeerConnection !== 'function') { setIssue('This browser does not support live calls.'); return; }
    const attempt = ++requested.current;
    setJoining(true); setIssue('');
    try {
      const { data } = await liveRoomService.join(slug, token);
      const call = { id: data.id, iceServers: data.iceServers, after: 0, peers: new Map(), tracks: new Map() };
      if (attempt !== requested.current) { dispose(call); return; }
      active.current = call;
      setSession(call.id); setParticipants(data.participants);
      setMessages(data.messages || []); setTimer(data.timer || null);
      sync(call);
    } catch (error) {
      if (attempt === requested.current) setIssue(errorMessage(error, 'Could not join the live call.'));
    } finally {
      if (attempt === requested.current) setJoining(false);
    }
  };

  const toggleMedia = async (kind) => {
    const call = active.current;
    if (!call || call.closed || pending) return;
    const current = call.tracks.get(kind);
    let newTrack;
    setPending(kind); setIssue('');
    try {
      if (!current) {
        if (!navigator.mediaDevices?.getUserMedia) {
          setIssue('Microphone and camera require HTTPS or localhost.');
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({ [kind]: true });
        newTrack = stream.getTracks()[0];
        if (call.closed) { stream.getTracks().forEach((track) => track.stop()); return; }
      } else {
        current.stop();
        call.tracks.delete(kind);
      }
      if (newTrack) {
        call.tracks.set(kind, newTrack);
        newTrack.onended = () => {
          if (call.closed || call.tracks.get(kind) !== newTrack) return;
          call.tracks.delete(kind);
          setMedia((previous) => ({ ...previous, [kind]: false }));
          if (kind === 'video') setLocalVideo(null);
        };
      }
      setMedia((previous) => ({ ...previous, [kind]: Boolean(newTrack) }));
      if (kind === 'video') setLocalVideo(newTrack ? new MediaStream([newTrack]) : null);
      await Promise.allSettled([...call.peers.values()].map(({ senders }) => senders[kind]?.replaceTrack(newTrack || null)));
    } catch (error) {
      if (!call.closed) setIssue(messageForMedia(error, kind));
    } finally {
      if (!call.closed) setPending('');
    }
  };

  const runFeature = async (action, fields) => {
    const call = active.current;
    if (!call || call.closed) throw new Error('Join the call to use this control.');
    await liveRoomService[action](slug, { session: call.id, ...fields }, token);
  };

  return { session, participants, remote, media, localVideo, issue, joining, pending, join, leave, toggleMedia, messages, timer, runFeature };
}
