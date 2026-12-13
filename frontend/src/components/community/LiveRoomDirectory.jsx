import { Link } from 'react-router-dom';
import { PiBookOpen, PiUsers, PiVideoCamera } from 'react-icons/pi';
import { useActiveLiveRooms } from '../../hooks/useActiveLiveRooms';
import { CommunityState } from './CommunityUI';

export default function LiveRoomDirectory() {
  const rooms = useActiveLiveRooms();
  return <section className="edition-panel live-room live-directory" aria-labelledby="active-live-title">
    <header className="live-room-heading">
      <div><h2 id="active-live-title">Live Rooms</h2><p>Join a reading call already in progress.</p></div>
      {rooms.status === 'ready' && <span className="comm-live">{rooms.data.length} active</span>}
    </header>
    <CommunityState status={rooms.status} retry={rooms.refresh} error="Could not load active calls." />
    {rooms.status === 'ready' && !rooms.data.length && <div className="live-lobby">
      <PiVideoCamera aria-hidden="true" />
      <h3>No calls right now</h3>
      <p>Open any reading room to start a call.</p>
      <Link className="edition-button" to="/community?tab=rooms">Browse reading rooms</Link>
    </div>}
    <ul className="live-directory-grid">
      {rooms.data.map(({ slug, title, count, capacity, book }) => <li key={slug} className="live-directory-card">
        <div className="live-directory-meta"><span className="comm-live">In progress</span><span><PiUsers aria-hidden="true" /> {count}/{capacity} in the call</span></div>
        <h3>{title}</h3>
        {book && <p><PiBookOpen aria-hidden="true" /> {book}</p>}
        <Link className="edition-button edition-primary" to={`/community/parlour/${encodeURIComponent(slug)}?tab=live`} aria-label={`${count >= capacity ? 'View' : 'Join'} ${title} live room`}>
          <PiVideoCamera aria-hidden="true" /> {count >= capacity ? 'View full room' : 'Join live room'}
        </Link>
      </li>)}
    </ul>
  </section>;
}
