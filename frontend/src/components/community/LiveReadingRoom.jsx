import { useEffect, useRef, useState } from 'react';
import { PiCopy, PiHandPalm, PiMicrophone, PiMicrophoneSlash, PiPhoneDisconnect, PiUsers, PiVideoCamera, PiVideoCameraSlash } from 'react-icons/pi';
import { Link } from 'react-router-dom';
import { useActiveLiveRooms } from '../../hooks/useActiveLiveRooms';
import { errorMessage } from './communityData';
import LiveCallTools from './LiveCallTools';
import { useLiveRoom } from '../../hooks/useLiveRoom';

function MediaTile({ name, stream, camera, mic, hand, state, local = false }) {
  const video = useRef(null);
  const [playBlocked, setPlayBlocked] = useState(false);
  useEffect(() => {
    const element = video.current;
    element.srcObject = stream || null;
    let current = true;
    setPlayBlocked(false);
    if (stream) element.play().catch((error) => { if (current && error.name === 'NotAllowedError') setPlayBlocked(true); });
    return () => { current = false; element.srcObject = null; };
  }, [stream]);
  const hasVideo = stream && camera;
  return <article className="live-tile">
    <video ref={video} autoPlay playsInline muted={local} className={hasVideo ? 'live-visible-video' : 'live-hidden-video'}
      aria-label={`${name} video`} />
    {!hasVideo && <span className="live-initial" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>}
    <footer><span>{name}{local && ' (you)'}</span>
      {state === 'failed' ? <small>Connection failed</small> : !local && state !== 'connected' ? <small>Connecting…</small> : null}
      {playBlocked && <button type="button" className="live-play" onClick={() => video.current.play().then(() => setPlayBlocked(false)).catch(() => {})}>Enable playback</button>}
      {hand && <PiHandPalm className="live-raised-icon" aria-label="Hand raised" />}
      {mic ? <PiMicrophone aria-label="Microphone on" /> : <PiMicrophoneSlash aria-label="Muted" />}
    </footer>
  </article>;
}

export default function LiveReadingRoom({ room, user, joined, pending, onJoinRoom }) {
  const call = useLiveRoom(room.slug, user?.token);
  const [copied, setCopied] = useState('');
  const [handPending, setHandPending] = useState(false);
  const [controlError, setControlError] = useState('');
  const { data: presence } = useActiveLiveRooms(room.slug, !call.session);
  const activeCall = presence[0];
  const full = activeCall && activeCall.count >= activeCall.capacity;
  const hand = Boolean(call.participants.find(({ id }) => id === call.session)?.hand);

  const toggleHand = async () => {
    setHandPending(true);
    setControlError('');
    try { await call.runFeature('hand', { raised: !hand }); }
    catch (error) { setControlError(errorMessage(error, 'Could not update your hand status.')); }
    finally { setHandPending(false); }
  };
  const invite = async () => {
    const target = new URL(`/community/parlour/${encodeURIComponent(room.slug)}?tab=live`, window.location.origin);
    try { await navigator.clipboard.writeText(target.href); setCopied('Live room link copied.'); }
    catch { setCopied('Copy this page’s address to share the live room.'); }
  };

  return <section className="edition-panel live-room" aria-labelledby="live-room-title">
    <header className="live-room-heading">
      <div><h2 id="live-room-title">Live reading room</h2><p>{call.session ? room.title : 'Meet in this room for a live book discussion.'}</p></div>
      <div className="live-control-row">
        {!call.session && <Link className="edition-button" to="/community?tab=live">All live rooms</Link>}
        <button className="edition-button" type="button" onClick={invite}><PiCopy aria-hidden="true" /> Copy room link</button>
      </div>
    </header>
    {copied && <p className="live-status" role="status">{copied}</p>}
    {call.session && controlError && <p className="live-status" role="alert">{controlError}</p>}
    {call.issue && <p className="live-status" role="alert">{call.issue}</p>}
    {!call.session ? <div className="live-lobby">
      <PiVideoCamera aria-hidden="true" />
      <h3>{full ? 'This call is full' : joined ? 'Ready to join?' : 'Join the reading room first'}</h3>
      {activeCall && <p className="live-lobby-count"><PiUsers aria-hidden="true" /> {activeCall.count}/{activeCall.capacity} in the call now</p>}
      <p>{joined ? 'Your microphone and camera start off.' : 'The live call is available to signed-in room members.'}</p>
      <button className="edition-button edition-primary" type="button" disabled={pending || call.joining || Boolean(full)}
        onClick={joined ? call.join : onJoinRoom}>{joined ? call.joining ? 'Joining…' : 'Join live call' : user ? 'Join room' : 'Sign in to join'}</button>
    </div> : <>
      <p className="live-count" aria-live="polite"><PiUsers aria-hidden="true" /> {call.participants.length} in the call</p>
      <div className="live-grid">
        <MediaTile name={user.username} stream={call.localVideo} camera={call.media.video} mic={call.media.audio} hand={hand} local />
        {call.participants.filter(({ id }) => id !== call.session).map(({ id, name, camera, mic, hand: readerHand }) => <MediaTile key={id}
          name={name} stream={call.remote[id]?.stream} state={call.remote[id]?.state} camera={camera} mic={mic} hand={readerHand} />)}
      </div>
      {call.participants.length === 1 && <p className="live-status">Waiting for another reader to join.</p>}
      <div className="live-controls" role="group" aria-label="Call controls">
        <button className="edition-button" type="button" aria-pressed={call.media.audio} disabled={Boolean(call.pending)}
          onClick={() => call.toggleMedia('audio')}>{call.media.audio ? <PiMicrophone /> : <PiMicrophoneSlash />}
          {call.media.audio ? 'Mute microphone' : 'Turn on microphone'}</button>
        <button className="edition-button" type="button" aria-pressed={call.media.video} disabled={Boolean(call.pending)}
          onClick={() => call.toggleMedia('video')}>{call.media.video ? <PiVideoCamera /> : <PiVideoCameraSlash />}
          {call.media.video ? 'Turn off camera' : 'Turn on camera'}</button>
        <button className="edition-button" type="button" aria-pressed={hand} disabled={handPending} onClick={toggleHand}>
          <PiHandPalm aria-hidden="true" /> {hand ? 'Lower hand' : 'Raise hand'}
        </button>
        <button className="edition-button live-leave" type="button" onClick={() => { setControlError(''); call.leave(); }}><PiPhoneDisconnect /> Leave call</button>
      </div>
      <LiveCallTools call={call} />
    </>}
  </section>;
}
