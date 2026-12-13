import LiveRoomDirectory from '../components/community/LiveRoomDirectory';
import { useCallback, useContext, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  PiArrowRight, PiBookOpen, PiBookmarkSimple, PiChatCircle, PiClock, PiEnvelope,
  PiHeadphones, PiNotePencil, PiPlus, PiUsers, PiSparkle, PiVideoCamera,
} from 'react-icons/pi';
import { useSnackbar } from 'notistack';
import Navbar from '../components/Navbar';
import Footer from '../components/layout/Footer';
import AmbientSoundboard from '../components/common/AmbientSoundboard';
import LiteraryLetterModal from '../components/common/LiteraryLetterModal';
import MarginaliaBoard from '../components/common/MarginaliaBoard';
import SocraticDebateLectern from '../components/common/SocraticDebateLectern';
import CommunityDiscussions from '../components/community/CommunityDiscussions';
import { ClubMatchmaker } from './ReadingDesk';
import CommunityStudio from '../components/community/CommunityStudio';
import { CommunityAvatar, CommunityDialog, CommunityState } from '../components/community/CommunityUI';
import { dateLabel, errorMessage, includesReader, roomKey, useCommunityResource } from '../components/community/communityData';
import { AuthContext } from '../context/AuthContext';
import { useSiteSettings } from '../context/useSiteSettings';
import { communityService } from '../services/api';
import { getBookCoverUrl } from '../utils/imageHelper';
import { useLiveStream } from '../utils/liveEvents';

const SECTIONS = [
  ['discussions', 'Discussions', PiChatCircle],
  ['rooms', 'Reading rooms', PiBookOpen],
  ['live', 'Live Rooms', PiVideoCamera],
  ['circles', 'Club matchmaker', PiUsers],
  ['studio', 'Community Studio', PiSparkle],
  ['saved', 'Saved posts', PiBookmarkSimple],
  ['sprints', 'Reading sprints', PiHeadphones],
  ['marginalia', 'Marginalia', PiNotePencil],
  ['debate', 'Weekly debate', PiChatCircle],
  ['readers', 'Find readers', PiUsers],
  ['activity', 'Activity', PiClock],
];

const ACTIVITY_LABELS = {
  started_book: 'started reading', finished_book: 'finished', highlighted_passage: 'highlighted a passage in',
  joined_parlour: 'joined', created_list: 'published', published_reflection: 'posted in',
};

function RoomDirectory({ rooms, state, onJoin, pending, user, onCreate }) {
  const [query, setQuery] = useState('');
  const [joinedOnly, setJoinedOnly] = useState(false);
  const needle = query.trim().toLowerCase();
  const filtered = rooms.filter((room) =>
    (!joinedOnly || includesReader(room.membersList, user)) &&
    (!needle || [room.title, room.desc, room.currentBook, room.category].some((value) => value?.toLowerCase().includes(needle)))
  );

  return (
    <section>
      <div className="comm-section-heading"><h2>Reading rooms</h2><button className="comm-primary" type="button" onClick={onCreate}><PiPlus /> Create room</button></div>
      <div className="comm-controls">
        <input type="search" aria-label="Search reading rooms" placeholder="Search by room, book, or genre…" value={query} onChange={(event) => setQuery(event.target.value)} />
        {user && <button type="button" aria-pressed={joinedOnly} onClick={() => setJoinedOnly(!joinedOnly)}>Joined rooms</button>}
      </div>
      <CommunityState status={state.status} retry={state.refresh} />
      {state.status === 'ready' && !filtered.length && <div className="comm-state">{joinedOnly ? 'No joined rooms match this view.' : 'No reading rooms match your search.'}</div>}
      <div className="comm-room-grid">
        {filtered.map((room) => {
          const slug = roomKey(room);
          const cover = getBookCoverUrl(room.currentBookCover, room.currentBook);
          const joined = includesReader(room.membersList, user);
          return (
            <article className="comm-room-card" key={slug}>
              <div className="comm-room-art">
                {cover && room.currentBook ? <img src={cover} alt="" onError={(event) => { event.currentTarget.hidden = true; }} /> : <PiBookOpen aria-hidden="true" />}
              </div>
              <div className="comm-room-card-body">
                <span className="comm-tag">{room.category || 'General literature'}</span>
                <h3><Link to={`/community/parlour/${slug}`}>{room.title}</Link></h3>
                {room.desc && <p>{room.desc}</p>}
                {room.currentBook && <small>Reading {room.currentBook}</small>}
                <footer>
                  <span><PiUsers aria-hidden="true" /> {room.members ?? room.membersList?.length ?? 0}</span>
                  <button disabled={pending === slug} type="button" aria-pressed={joined} onClick={() => onJoin(room)}>{joined ? 'Leave room' : 'Join room'}</button>
                  <Link to={`/community/parlour/${slug}`} aria-label={`Open ${room.title}`}>Open <PiArrowRight /></Link>
                </footer>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function ReaderDirectory({ user, onMessage }) {
  const [query, setQuery] = useState('');
  const state = useCommunityResource(communityService.getCommunityReaders, []);
  const needle = query.trim().toLowerCase();
  const readers = state.data.filter((reader) =>
    reader.username !== user?.username && [reader.username, reader.currentBook, reader.shared].some((value) => value?.toLowerCase().includes(needle))
  );
  return (
    <section>
      <div className="comm-section-heading"><h2>Find readers</h2></div>
      <div className="comm-controls"><input type="search" aria-label="Search readers" placeholder="Search readers or books…" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      <CommunityState status={state.status} retry={state.refresh} />
      {state.status === 'ready' && !readers.length && <div className="comm-state">No readers match your search.</div>}
      <div className="comm-reader-grid">
        {readers.map((reader) => (
          <article className="comm-reader-card" key={reader.id}>
            <CommunityAvatar name={reader.username} image={reader.avatar} />
            <div><Link className="comm-author" to={`/reader/${encodeURIComponent(reader.handle)}`}>{reader.username}</Link>
              {reader.currentBook && <p>Reading {reader.currentBook}</p>}</div>
            {reader.handle && user && <button className="comm-icon" type="button" aria-label={`Message ${reader.username}`} onClick={() => onMessage(reader.handle)}><PiEnvelope /></button>}
          </article>
        ))}
      </div>
    </section>
  );
}

function ActivityFeed({ user, signIn }) {
  const [scope, setScope] = useState('global');
  const load = useCallback(() => communityService.getActivityFeed(scope), [scope]);
  const state = useCommunityResource(load, []);
  useLiveStream({ 'activity:created': () => state.refresh(true) });

  return (
    <section>
      <div className="comm-section-heading">
        <h2>Activity</h2>
        <div className="comm-segmented">
          <button type="button" aria-pressed={scope === 'global'} onClick={() => setScope('global')}>Everyone</button>
          <button type="button" aria-pressed={scope === 'following'} onClick={() => user ? setScope('following') : signIn()}>Following</button>
        </div>
      </div>
      <CommunityState status={state.status} retry={state.refresh} />
      {state.status === 'ready' && !state.data.length && <div className="comm-state">{scope === 'following' ? 'No recent activity from readers you follow.' : 'No recent activity.'}</div>}
      {state.status === 'ready' && state.data.map((item) => (
        <article className="comm-activity" key={item._id}>
          <CommunityAvatar name={item.actorName} image={item.actorAvatar} />
          <div><Link className="comm-author" to={`/reader/${encodeURIComponent(item.actorHandle)}`}>{item.actorName}</Link>{' '}
            {ACTIVITY_LABELS[item.type] || 'shared'} <strong>{item.targetTitle}</strong>
            {item.excerpt && <p>{item.excerpt}</p>}</div>
          <time dateTime={item.createdAt}>{dateLabel(item.createdAt)}</time>
        </article>
      ))}
    </section>
  );
}

function CreateRoom({ onClose, onCreated }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  return (
    <CommunityDialog title="Create a reading room" onClose={onClose}>
      <form className="comm-form" onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setPending(true);
        setError('');
        try {
          const { data } = await communityService.createParlour(Object.fromEntries(form));
          onCreated(data);
        } catch (err) {
          setError(errorMessage(err, 'Could not create the room. Try again.'));
        } finally {
          setPending(false);
        }
      }}>
        <label>Room name<input required autoFocus name="title" maxLength={80} /></label>
        <label>Description<textarea name="desc" rows={3} maxLength={600} placeholder="What will readers discuss here?" /></label>
        <label>Genre or topic<input name="category" maxLength={60} placeholder="e.g. Literary fiction" /></label>
        <label>Current book <small>Optional</small><input name="currentBook" maxLength={120} /></label>
        {error && <p role="alert">{error}</p>}
        <div className="comm-dialog-actions"><button type="button" onClick={onClose}>Cancel</button><button type="submit" className="comm-primary" disabled={pending}>{pending ? 'Creating…' : 'Create room'}</button></div>
      </form>
    </CommunityDialog>
  );
}

export default function Community() {
  const { communityReadOnly } = useSiteSettings();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { enqueueSnackbar } = useSnackbar();
  const [roomPending, setRoomPending] = useState('');
  const [creating, setCreating] = useState(false);
  const [mail, setMail] = useState(null);
  const [progress, setProgress] = useState(null);
  const [claiming, setClaiming] = useState(false);
  const [sprintRoom, setSprintRoom] = useState('');
  const state = useCommunityResource(communityService.getParlours, []);
  const live = useLiveStream({
    'parlour:created': () => state.refresh(true),
    'parlour:updated': () => state.refresh(true),
    'parlour:joined': () => state.refresh(true),
  });

  useEffect(() => {
    let current = true;
    setProgress(null);
    if (user?.email) {
      communityService.getUserProgress(user.email).then(({ data }) => {
        if (current) setProgress({ claimed: data.claimedToday, xp: data.sanctuaryXp });
      }).catch(() => {});
    }
    return () => { current = false; };
  }, [user?.email]);

  const selectedSprintRoom = state.data.find((item) => roomKey(item) === sprintRoom) || state.data[0];
  const requestedTab = params.get('tab');
  const focusedId = params.get('post') || '';
  const tab = focusedId ? 'discussions' : SECTIONS.some(([id]) => id === requestedTab) ? requestedTab : 'discussions';
  const signIn = () => navigate('/login', { state: { from: { pathname: location.pathname + location.search } } });
  const openMail = (recipient = '', subject = '') => user ? setMail({ recipient, subject }) : signIn();
  const openCreate = () => user ? setCreating(true) : signIn();

  return (
    <div className="library-route comm-page min-h-screen flex flex-col">
      <Navbar />
      <main className="comm-shell">
        {tab === 'studio' ? (
          <div className="studio-topline">
            <Link to="/community">Community</Link>
            <button type="button" onClick={() => openMail()}><PiEnvelope /> Mailbox</button>
          </div>
        ) : <header className="comm-hero">
          <div>
            <h1>Reading community</h1>
            <p>Find a room for your current read, trade notes, or read together in a timed sprint.</p>
          </div>
          <div className="comm-hero-actions">
            {live.status === 'live' && <span className="comm-live">Live community</span>}
            <Link className="studio-launch" to="/community?tab=studio"><PiSparkle /> Open Studio</Link>
            <button type="button" onClick={() => openMail()}><PiEnvelope /> Mailbox</button>
          </div>
        </header>}

        <div className="comm-layout">
          <aside className="comm-sidebar">
            <nav aria-label="Community navigation">
              {SECTIONS.map(([id, label, Icon]) => (
                <Link key={id} to={id === 'discussions' ? '/community' : `/community?tab=${id}`} aria-current={tab === id ? 'page' : undefined}>
                  <Icon aria-hidden="true" /> {label}
                </Link>
              ))}
            </nav>
            <div className="comm-side-panel">
              <Link to="/lists">Reading lists <PiArrowRight /></Link>
              {user && <Link to="/wrapped">Reading Wrapped <PiArrowRight /></Link>}
              {user && <button type="button" disabled={claiming || progress?.claimed} onClick={async () => {
                setClaiming(true);
                try {
                  const { data } = await communityService.claimDailyXp();
                  setProgress({ claimed: true, xp: data.sanctuaryXp });
                  enqueueSnackbar('Daily reading reward claimed.', { variant: 'success' });
                } catch (error) {
                  if (error.response?.status === 409) setProgress((current) => ({ ...current, claimed: true }));
                  enqueueSnackbar(errorMessage(error, 'Could not claim the daily reward.'), { variant: 'error' });
                } finally {
                  setClaiming(false);
                }
              }}>{progress?.claimed ? 'Daily reward claimed' : 'Claim daily reading reward'}</button>}
              {progress?.xp != null && <span className="comm-side-xp">{progress.xp} reading XP</span>}
            </div>
          </aside>

          <div className="comm-content" key={tab}>
            {communityReadOnly && <p className="comm-state" role="status">Community is temporarily read-only.</p>}
            {(tab === 'discussions' || tab === 'saved') && <CommunityDiscussions rooms={state.data} saved={tab === 'saved'} focusedId={focusedId} />}
            {tab === 'rooms' && <RoomDirectory rooms={state.data} state={state} pending={roomPending} user={user} onCreate={openCreate} onJoin={async (room) => {
              if (!user) { signIn(); return; }
              const slug = roomKey(room);
              setRoomPending(slug);
              try {
                const { data } = await communityService.toggleJoinParlour(slug);
                state.setData((current) => current.map((item) => roomKey(item) === slug ? { ...item, ...data } : item));
              } catch (error) {
                enqueueSnackbar(errorMessage(error, 'Could not update room membership.'), { variant: 'error' });
              } finally {
                setRoomPending('');
              }
            }} />}
            {tab === 'live' && <LiveRoomDirectory />}
            {tab === 'circles' && <ClubMatchmaker />}
            {tab === 'studio' && <CommunityStudio />}
            {tab === 'sprints' && <section>
              <div className="comm-section-heading"><h2>Reading sprints</h2>
                {state.data.length > 0 && <select aria-label="Sprint room" value={selectedSprintRoom ? roomKey(selectedSprintRoom) : ''} onChange={(event) => setSprintRoom(event.target.value)}>
                  {state.data.map((room) => <option key={roomKey(room)} value={roomKey(room)}>{room.title}</option>)}
                </select>}
              </div>
              <CommunityState status={state.status} retry={state.refresh} />
              {state.status === 'ready' && selectedSprintRoom && <AmbientSoundboard
                key={roomKey(selectedSprintRoom)} parlourSlug={roomKey(selectedSprintRoom)} parlourTitle={selectedSprintRoom.title}
              />}

            </section>}
            {tab === 'marginalia' && <MarginaliaBoard onOpenLetterModal={openMail} />}
            {tab === 'debate' && <SocraticDebateLectern />}
            {tab === 'readers' && <ReaderDirectory user={user} onMessage={openMail} />}
            {tab === 'activity' && <ActivityFeed user={user} signIn={signIn} />}
          </div>
        </div>
      </main>
      {creating && <CreateRoom onClose={() => setCreating(false)} onCreated={(room) => {
        setCreating(false);
        setParams({ tab: 'rooms' }, { replace: true });
        navigate(`/community/parlour/${roomKey(room)}`);
      }} />}
      {mail && <LiteraryLetterModal isOpen onClose={() => setMail(null)} initialRecipient={mail.recipient || null} initialSubject={mail.subject || ''} />}
      <Footer />
    </div>
  );
}
