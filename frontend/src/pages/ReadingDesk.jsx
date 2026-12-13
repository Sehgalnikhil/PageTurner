import { useCallback, useContext, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PiArrowRight, PiBookOpen, PiClock, PiLinkSimple, PiUsers } from 'react-icons/pi';
import Navbar from '../components/Navbar';
import Footer from '../components/layout/Footer';
import { BookChoice, PassageCard } from '../components/ReadingWorkbenchUI';
import { checkpointLink, passageUrl } from '../utils/readingWorkbench';
import { CommunityDialog, CommunityState } from '../components/community/CommunityUI';
import { errorMessage, useCommunityResource } from '../components/community/communityData';
import { AuthContext } from '../context/AuthContext';
import { workbenchService } from '../services/api';
import { getBookCoverUrl } from '../utils/imageHelper';
import { useLiveStream } from '../utils/liveEvents';

const tabs = [
  ['queue', 'Reading queue', PiClock],
  ['connections', 'Books in Conversation', PiLinkSimple],
  ['circles', 'Club matchmaker', PiUsers],
];

function Queue() {
  const [minutes, setMinutes] = useState(20);
  const [budget, setBudget] = useState(20);
  const fetchQueue = useCallback(() => workbenchService.getQueue(budget), [budget]);
  const state = useCommunityResource(fetchQueue);
  return <section className="edition-panel desk-panel">
    <h2>What fits your day?</h2>
    <p className="edition-note">Get a reading plan from your shelf and unfinished books.</p>
    <form className="desk-filter" onSubmit={(event) => {
      event.preventDefault();
      if (Number(minutes) === budget) state.refresh();
      setBudget(Number(minutes));
    }}>
      <label>Available minutes <input type="number" min="1" max="1440" required value={minutes} onChange={(event) => setMinutes(event.target.value)} /></label>
      <button type="submit" className="edition-button edition-primary">Build queue</button>
    </form>
    <div className="desk-row" aria-label="Reading windows">
      {[[20, '20 minutes'], [90, 'An evening'], [180, 'A weekend session']].map(([value, label]) =>
        <button key={value} type="button" className="edition-button" aria-pressed={budget === value} onClick={() => { setBudget(value); setMinutes(value); }}>{label}</button>)}
    </div>
    <CommunityState status={state.status} retry={state.refresh} error="Could not build your reading queue." />
    {state.status === 'ready' && <>
      <p className="edition-note">{budget} minutes · {state.data.pace} pages/minute ({state.data.personalized ? 'your finished books' : 'starting estimate'})</p>
      {!state.data.items.length && <div className="desk-empty"><p>Save a book or begin reading to build a queue.</p><Link to="/" className="edition-button">Browse the library</Link></div>}
      <ul className="desk-results">{state.data.items.map((item) => <li key={item.book._id} className="desk-queue-book">
        <img src={getBookCoverUrl(item.book.image, item.book.title, item.book.isbn)} alt="" loading="lazy" />
        <div><h3>{item.book.title}</h3><p>{item.book.author}</p>
          <p>{item.pages ? `Pages ${item.start}–${item.end}${item.chapters ? ` · about ${item.chapters} ${item.chapters === 1 ? 'chapter' : 'chapters'}` : ''}` : 'Page count unavailable'}
            {item.finishes && ' · enough time to finish'}</p>
          <div className="desk-row">
            <Link className="edition-button" to={passageUrl(item.book._id, item.book.ebookFormat === 'epub' ? null : item.start)}>{item.resumes ? 'Continue reading' : 'Start reading'} <PiArrowRight /></Link>
            {item.lastChapter > 0 && <Link to={checkpointLink(item.book._id)}>Open chapter recap</Link>}
          </div>
        </div>
      </li>)}</ul>
    </>}
  </section>;
}

function Connections() {
  const state = useCommunityResource(workbenchService.getConnections);
  const passages = useCommunityResource(workbenchService.getPassages);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [theme, setTheme] = useState('');
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [remove, setRemove] = useState(null);
  const left = passages.data?.find((item) => item._id === first);
  const choices = passages.data?.filter((item) => item.bookId._id !== left?.bookId._id) || [];
  const items = (state.data || []).filter((item) => item.theme.toLowerCase().includes(filter.trim().toLowerCase()));
  const option = (item) => <option key={item._id} value={item._id}>{item.bookId.title} · {item.selectedText.slice(0, 95)}</option>;
  return <div className="desk-two">
    <section className="edition-panel desk-panel">
      <h2>Connect two passages</h2><p className="edition-note">Pick highlights from different books and write what connects them. Connections are private.</p>
      <CommunityState status={passages.status} retry={passages.refresh} error="Could not load your highlights." />
      {passages.status === 'ready' && new Set(passages.data.map((item) => item.bookId._id)).size < 2 && <p className="desk-empty">Save a highlight in the reader from each of two books to make your first connection.</p>}
      {passages.status === 'ready' && <form className="desk-form" onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = Object.fromEntries(new FormData(form));
        setBusy(true); setError('');
        try {
          await workbenchService.connectPassages({ first, second, theme, note: fields.note });
          form.reset(); setTheme(''); setFirst(''); setSecond('');
          await state.refresh(true);
        } catch (failure) { setError(errorMessage(failure, 'Could not save this connection.')); }
        finally { setBusy(false); }
      }}>
        <label htmlFor="desk-first-passage">First highlight</label>
        <select id="desk-first-passage" required value={first} onChange={(event) => { setFirst(event.target.value); setSecond(''); }}>
          <option value="">Choose a highlight</option>{passages.data.map(option)}
        </select>
        <label htmlFor="desk-second-passage">Second highlight</label>
        <select id="desk-second-passage" required value={second} disabled={!left} onChange={(event) => setSecond(event.target.value)}>
          <option value="">Choose a highlight from another book</option>{choices.map(option)}
        </select>
        {left && <PassageCard passage={left} />}
        {second && <PassageCard passage={choices.find((item) => item._id === second)} />}
        <label>Theme<input required maxLength={80} value={theme} onChange={(event) => setTheme(event.target.value)} placeholder="For example, belonging" /></label>
        <label>Connection<textarea name="note" rows={3} required maxLength={1200} placeholder="How do these passages agree or differ?" /></label>
        {error && !remove && <p role="alert">{error}</p>}
        <button type="submit" className="edition-button edition-primary" disabled={busy || !first || !second}>Save connection</button>
      </form>}
    </section>
    <section className="edition-panel desk-panel">
      <h2>Your connections</h2>
      <label className="desk-form">Filter by theme<input type="search" value={filter} onChange={(event) => setFilter(event.target.value)} /></label>
      <CommunityState status={state.status} retry={state.refresh} error="Could not load your connections." />
      {state.status === 'ready' && !items.length && <p className="desk-empty">{filter ? 'No connections match that theme.' : 'Your saved connections will appear here.'}</p>}
      {items.map((item) => <article className="desk-connection" key={item._id}>
        <header><h3>{item.theme}</h3><button type="button" className="edition-button" onClick={() => { setError(''); setRemove(item); }}>Remove</button></header>
        <p>{item.note}</p><PassageCard passage={item.first} /><PassageCard passage={item.second} />
      </article>)}
    </section>
    {remove && <CommunityDialog title="Remove this connection?" onClose={() => { if (!busy) setRemove(null); }}>
      <p>Both highlights will stay in your books.</p>
      {error && <p role="alert">{error}</p>}
      <div className="comm-dialog-actions"><button type="button" disabled={busy} onClick={() => setRemove(null)}>Keep connection</button>
        <button type="button" className="comm-danger" disabled={busy} onClick={async () => {
          setBusy(true);
          try { await workbenchService.removeConnection(remove._id); setRemove(null); await state.refresh(true); }
          catch (failure) { setError(errorMessage(failure, 'Could not remove this connection.')); }
          finally { setBusy(false); }
        }}>Remove connection</button></div>
    </CommunityDialog>}
  </div>;
}

export function ClubMatchmaker() {
  const { user } = useContext(AuthContext);
  const [book, setBook] = useState('');
  const [label, setLabel] = useState('');
  const [pace, setPace] = useState('');
  const [until, setUntil] = useState('');
  const [from, setFrom] = useState('');
  const [filters, setFilters] = useState({});
  const load = useCallback(() => user ? workbenchService.getCircles(filters) : Promise.resolve({ data: [] }), [filters, user]);
  const state = useCommunityResource(load);
  useLiveStream({ 'chapter-club:changed': () => state.refresh(true), 'parlour:joined': () => state.refresh(true), 'parlour:updated': () => state.refresh(true) });
  return <section className="edition-panel desk-panel">
    <h2>Book Club Matchmaker</h2><p className="edition-note">Find an existing reading circle by book, pace, and when you can meet.</p>
    {!user ? <Link className="edition-button edition-primary" to="/login" state={{ from: { pathname: '/reading-desk', search: '?tab=circles' } }}>Sign in to find a club</Link> : <>
      <form className="desk-form" onSubmit={(event) => {
        event.preventDefault();
        setFilters({ book: book || undefined, pace: pace || undefined, from: from ? new Date(from).toISOString() : undefined, until: until ? new Date(until).toISOString() : undefined });
      }}>
        <BookChoice value={book} initialLabel={label} onChange={(key, name) => { setBook(key); setLabel(name); }} />
        <div className="desk-fields">
          <label>Chapters per week<input type="number" min="1" max="14" value={pace} placeholder="Any pace" onChange={(event) => setPace(event.target.value)} /></label>
          <label>Available from<input type="datetime-local" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label>Available until<input type="datetime-local" min={from || undefined} value={until} onChange={(event) => setUntil(event.target.value)} /></label>
        </div>
        <button className="edition-button edition-primary" type="submit">Find circles</button>
      </form>
      <CommunityState status={state.status} retry={state.refresh} error="Could not load reading circles." />
      {state.status === 'ready' && !state.data.length && <div className="desk-empty"><p>No upcoming clubs match this search.</p><Link to="/community?tab=rooms">Browse reading rooms</Link></div>}
      {state.status === 'ready' && <ul className="desk-results">{state.data.map((room) => <li className="desk-club" key={room._id}>
        <h3>{room.title}</h3><p>{room.readingCircle.book.title} · {room.readingCircle.chaptersPerWeek} chapters/week · {room.members}{room.readingCircle.capacity ? `/${room.readingCircle.capacity}` : ''} members</p>
        <p>Next meeting <time dateTime={room.readingCircle.nextMeeting}>{new Date(room.readingCircle.nextMeeting).toLocaleString()}</time></p>
        {!!room.readingSchedule.length && <details><summary>Preview reading schedule</summary>
          <ul>{room.readingSchedule.map((item, index) => <li key={index}>{[item.weekLabel, item.chapterRange, item.targetDate].filter(Boolean).join(' · ')}</li>)}</ul>
        </details>}
        <Link className="edition-button" to={`/community/parlour/${room.slug}?tab=chapters`}>Open reading circle <PiArrowRight /></Link>
      </li>)}</ul>}
    </>}
  </section>;
}

export default function ReadingDesk() {
  const [params] = useSearchParams();
  const requested = params.get('tab');
  const active = tabs.some(([key]) => key === requested) ? requested : 'queue';
  return <div className="library-route">
    <Navbar />
    <main className="edition-container reading-desk">
      <header className="desk-hero"><PiBookOpen aria-hidden="true" /><h1>Reading Desk</h1><p>Plan your next session, connect passages, and find a circle reading at your pace.</p></header>
      <nav className="desk-tabs" aria-label="Reading Desk sections">
        {tabs.map(([key, title, Icon]) => <Link to={key === 'queue' ? '/reading-desk' : `?tab=${key}`} className="edition-button"
          aria-current={key === active ? 'page' : undefined} key={key}><Icon aria-hidden="true" />{title}</Link>)}
      </nav>
      {active === 'queue' && <Queue />}{active === 'connections' && <Connections />}{active === 'circles' && <ClubMatchmaker />}
    </main>
    <Footer />
  </div>;
}
