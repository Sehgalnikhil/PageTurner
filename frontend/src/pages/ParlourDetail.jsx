import { useCallback, useContext, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { PiArrowLeft, PiBookOpen, PiCalendar, PiChatCircle, PiEnvelope, PiHeadphones, PiSparkle, PiUsers, PiVideoCamera } from 'react-icons/pi';
import { useSnackbar } from 'notistack';
import Navbar from '../components/Navbar';
import Footer from '../components/layout/Footer';
import AmbientSoundboard from '../components/common/AmbientSoundboard';
import LiteraryLetterModal from '../components/common/LiteraryLetterModal';
import CommunityDiscussions from '../components/community/CommunityDiscussions';
import LiveReadingRoom from '../components/community/LiveReadingRoom';
import ChapterClub from '../components/community/ChapterClub';
import CommunityStudio from '../components/community/CommunityStudio';
import { CommunityAvatar, CommunityDialog, CommunityState } from '../components/community/CommunityUI';
import { errorMessage, includesReader, readerHandle, useCommunityResource } from '../components/community/communityData';
import { AuthContext } from '../context/AuthContext';
import { bookService, communityService } from '../services/api';
import { getBookCoverUrl } from '../utils/imageHelper';
import { useLiveStream } from '../utils/liveEvents';

const TABS = [
  ['discussion', 'Discussion', PiChatCircle],
  ['live', 'Live room', PiVideoCamera],
  ['chapters', 'Chapter club', PiBookOpen],
  ['schedule', 'Reading schedule', PiCalendar],
  ['studio', 'Studio', PiSparkle],
  ['members', 'Members', PiUsers],
  ['sprint', 'Reading sprint', PiHeadphones],
];

function RoomSchedule({ room, canAdd, updateSchedule }) {
  const { enqueueSnackbar } = useSnackbar();
  const [adding, setAdding] = useState(false);
  const [pending, setPending] = useState(false);
  const milestones = room.readingSchedule || [];

  return (
    <section>
      <div className="comm-section-heading"><h2>Reading schedule</h2>
        {canAdd && <button type="button" className="comm-primary" onClick={() => setAdding(true)}>Add milestone</button>}
      </div>
      {!milestones.length && <div className="comm-state">This room has no reading milestones yet.</div>}
      {milestones.map((milestone) => (
        <article className="comm-milestone" key={milestone._id || milestone.weekLabel}>
          <div><span className="comm-tag">{milestone.weekLabel}</span><h3>{milestone.chapterRange}</h3></div>
          {milestone.targetDate && <span className="comm-muted">{milestone.targetDate}</span>}
          {milestone.discussionPrompt && (milestone.spoilerGuarded ? (
            <details><summary>Show discussion prompt · may contain spoilers</summary><p>{milestone.discussionPrompt}</p></details>
          ) : <p>{milestone.discussionPrompt}</p>)}
        </article>
      ))}
      {adding && <CommunityDialog title="Add a reading milestone" onClose={() => setAdding(false)}>
        <form className="comm-form" onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setPending(true);
          try {
            const response = await communityService.addParlourMilestone(room.slug || room.id, {
              ...Object.fromEntries(data), spoilerGuarded: data.get('spoilerGuarded') === 'on',
            });
            updateSchedule(response.data);
            setAdding(false);
          } catch (error) {
            enqueueSnackbar(errorMessage(error, 'Could not add a reading milestone.'), { variant: 'error' });
          } finally {
            setPending(false);
          }
        }}>
          <label>Milestone title<input autoFocus name="weekLabel" placeholder={`Week ${milestones.length + 1}`} maxLength={80} /></label>
          <label>Chapters or pages<input required name="chapterRange" maxLength={100} /></label>
          <label>Target date<input type="date" name="targetDate" /></label>
          <label>Discussion prompt<textarea name="discussionPrompt" rows={3} maxLength={600} /></label>
          <label className="comm-checkbox"><input type="checkbox" name="spoilerGuarded" defaultChecked /> Hide the prompt behind a spoiler reveal</label>
          <div className="comm-dialog-actions"><button type="button" onClick={() => setAdding(false)}>Cancel</button><button type="submit" className="comm-primary" disabled={pending}>Save milestone</button></div>
        </form>
      </CommunityDialog>}
    </section>
  );
}

function RoomMembers({ room, user, onMessage }) {
  const state = useCommunityResource(communityService.getCommunityReaders, []);
  const members = state.data.filter((reader) => includesReader(room.membersList, reader));
  return (
    <section>
      <div className="comm-section-heading"><h2>Members</h2></div>
      <CommunityState status={state.status} retry={state.refresh} />
      {state.status === 'ready' && !members.length && <div className="comm-state">No member profiles are available yet.</div>}
      <div className="comm-reader-grid">
        {members.map((reader) => (
          <article className="comm-reader-card" key={reader.id}>
            <CommunityAvatar name={reader.username} image={reader.avatar} />
            <div><Link className="comm-author" to={`/reader/${encodeURIComponent(reader.handle)}`}>{reader.username}</Link>
              {reader.handle === room.curatorHandle && <p>Room host</p>}</div>
            {user && reader.handle && reader.username !== user.username && <button type="button" className="comm-icon" aria-label={`Message ${reader.username}`} onClick={() => onMessage(reader.handle)}><PiEnvelope /></button>}
          </article>
        ))}
      </div>
    </section>
  );
}

function RoomBook({ room }) {
  const [catalogBook, setCatalogBook] = useState(null);
  useEffect(() => {
    let current = true;
    if (room.currentBook) {
      bookService.getAll({ search: room.currentBook, limit: 10 }).then(({ data }) => {
        if (current) setCatalogBook(data.data?.find((book) => book.title.toLowerCase() === room.currentBook.toLowerCase()) || null);
      }).catch(() => {});
    }
    return () => { current = false; };
  }, [room.currentBook]);

  const cover = getBookCoverUrl(catalogBook?.image || room.currentBookCover, room.currentBook, catalogBook?.isbn);
  return (
    <aside className="comm-room-context">
      <section>
        <h2>Currently reading</h2>
        {room.currentBook ? (
          <div className="comm-current-book">
            {cover && <img src={cover} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
            <div>{catalogBook
              ? <Link className="comm-author" to={`/books/details/${catalogBook._id}`}>{room.currentBook}</Link>
              : <strong>{room.currentBook}</strong>}
              {(room.currentBookAuthor || catalogBook?.author) && <p>{room.currentBookAuthor || catalogBook.author}</p>}
              {room.currentChapter && <small>{room.currentChapter}</small>}
            </div>
          </div>
        ) : <p className="comm-muted">No book selected.</p>}
      </section>
      {room.prompt && <section><h2>Discussion prompt</h2><p>{room.prompt}</p></section>}
      {room.meetingTime && <section><h2>Meeting time</h2><p>{room.meetingTime}</p></section>}
      {room.pastBooks?.length > 0 && <section><h2>Past reads</h2><ul>{room.pastBooks.map((book) => <li key={`${book.title}-${book.year}`}>{book.title} · {book.author}</li>)}</ul></section>}
    </aside>
  );
}

export default function ParlourDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { enqueueSnackbar } = useSnackbar();
  const [pending, setPending] = useState(false);
  const [recipient, setRecipient] = useState('');
  const load = useCallback(() => communityService.getParlourBySlug(id), [id]);
  const state = useCommunityResource(load);
  const room = state.data;
  const focusedId = params.get('post') || '';
  const requestedTab = params.get('tab');
  const tab = !focusedId && TABS.some(([name]) => name === requestedTab) ? requestedTab : 'discussion';
  const joined = includesReader(room?.membersList, user);
  const canAdd = user && (user.role === 'admin' || room?.curator === user.username || room?.curatorHandle === readerHandle(user.username));

  useLiveStream({
    'chapter-club:changed': (payload) => { if (payload?.slug === id) state.refresh(true); },
    'parlour:updated': (payload) => { if (payload?.slug === id) state.refresh(); },
    'parlour:joined': (payload) => {
      if (payload?.slug === id) state.setData((current) => current && ({ ...current, ...payload }));
    },
  });

  const toggleJoin = async () => {
    if (!user) {
      navigate('/login', { state: { from: { pathname: location.pathname + location.search } } });
      return;
    }
    setPending(true);
    try {
      const { data } = await communityService.toggleJoinParlour(id);
      state.setData((current) => ({ ...current, ...data }));
    } catch (error) {
      enqueueSnackbar(errorMessage(error, 'Could not update room membership.'), { variant: 'error' });
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="library-route comm-page min-h-screen flex flex-col">
      <Navbar />
      <main className="comm-shell">
        <Link className="comm-back" to="/community?tab=rooms"><PiArrowLeft /> All reading rooms</Link>
        <CommunityState status={state.status} retry={state.refresh} error="This reading room could not be loaded." />
        {state.status === 'ready' && room && <>
          <header className="comm-hero comm-room-hero">
            <div><span className="comm-tag">{room.category || 'Reading room'}</span><h1>{room.title}</h1>
              {room.desc && <p>{room.desc}</p>}
              <div className="comm-room-meta"><PiUsers aria-hidden="true" /> {room.members ?? room.membersList?.length ?? 0} members
                {room.curator && <span>Hosted by {room.curator}</span>}</div></div>
            <div className="live-hero-actions">
              <Link className="comm-primary" to="?tab=live"><PiVideoCamera aria-hidden="true" /> Live room</Link>
              <button className="comm-primary live-membership" type="button" aria-pressed={joined} disabled={pending} onClick={toggleJoin}>{joined ? 'Leave room' : 'Join room'}</button>
            </div>
          </header>
          <nav className="comm-room-tabs" aria-label="Reading room navigation">
            {TABS.map(([name, label, Icon]) => <Link key={name} to={name === 'discussion' ? location.pathname : `?tab=${name}`} aria-current={tab === name ? 'page' : undefined}><Icon /> {label}</Link>)}
          </nav>
          <div className={tab === 'live' ? 'live-room-layout' : 'comm-room-layout'}>
            <div className="comm-content" key={tab}>
              {tab === 'live' && <LiveReadingRoom key={`${id}:${user?._id || 'guest'}`} room={room} user={user} joined={joined} pending={pending} onJoinRoom={toggleJoin} />}
              {tab === 'chapters' && <ChapterClub room={room} joined={joined} canHost={canAdd} refreshRoom={state.refresh} />}
              {tab === 'discussion' && <CommunityDiscussions room={id} focusedId={focusedId} />}
              {tab === 'schedule' && <RoomSchedule room={room} canAdd={canAdd} updateSchedule={(readingSchedule) => state.setData((current) => ({ ...current, readingSchedule }))} />}
              {tab === 'members' && <RoomMembers room={room} user={user} onMessage={setRecipient} />}
              {tab === 'studio' && <CommunityStudio room={id} />}
              {tab === 'sprint' && <AmbientSoundboard parlourSlug={id} parlourTitle={room.title} />}
            </div>
            {tab !== 'live' && <RoomBook room={room} />}
          </div>
        </>}
      </main>
      {recipient && <LiteraryLetterModal isOpen onClose={() => setRecipient('')} initialRecipient={recipient} />}
      <Footer />
    </div>
  );
}
