import { useCallback, useContext, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  PiArrowDown, PiArrowRight, PiBookOpen, PiCalendar, PiCheck, PiCompass, PiGridFour,
  PiLock, PiPaperPlaneTilt, PiPushPin, PiPushPinFill, PiSparkle, PiTimer, PiLockKey,
} from 'react-icons/pi';
import { useSnackbar } from 'notistack';
import { AuthContext } from '../../context/AuthContext';
import { useSiteSettings } from '../../context/useSiteSettings';
import { ReadingListContext } from '../../context/ReadingListContext';
import { studioService, bookService } from '../../services/api';
import { getBookCoverUrl } from '../../utils/imageHelper';
import { useLiveStream } from '../../utils/liveEvents';
import { CommunityDialog, CommunityState } from './CommunityUI';
import { errorMessage, useCommunityResource } from './communityData';

const TOOLS = [
  ['ballot', 'Book ballot', PiCalendar, 'Nominate the next read and vote with your room.'],
  ['bingo', 'Reading bingo', PiGridFour, 'Complete a line of weekly reading challenges.'],
  ['prediction', 'Prediction vault', PiLockKey, 'Seal a theory and reveal it together later.'],
  ['relay', 'Book relay', PiPaperPlaneTilt, 'Connect the last book to a new recommendation.'],
  ['capsule', 'Time capsule', PiTimer, 'Write a private note for your future self.'],
  ['kit', 'AI discussion kit', PiSparkle, 'Build discussion questions from what you’ve already read.'],
  ['route', 'AI reading route', PiCompass, 'Find a book and a reading schedule that fits your week.'],
];

const BINGO_TILES = [
  'Read 10 pages', 'Read a new author', 'Save a favorite quote',
  'Read before breakfast', 'Read for 20 minutes', 'Recommend a book',
  'Try another genre', 'Read somewhere new', 'Finish a chapter',
];
const BINGO_LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const asDateTime = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
const EMPTY_BOOKS = [];
const SHOWCASE_BOOKS = ['the-secret-history', 'babel', 'the-fellowship-of-the-ring'];

function StudioBook({ book, className = '' }) {
  const image = getBookCoverUrl(book?.image, book?.title, book?.isbn);
  return (
    <span className={`studio-book ${className}`} aria-hidden="true">
      <span className="studio-book-face">
        <span>{book?.title}</span>
        {image && <img src={image} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />}
      </span>
    </span>
  );
}

function BookPicker({ value, onChange }) {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const timeout = setTimeout(() => setQuery(search.trim()), 220);
    return () => clearTimeout(timeout);
  }, [search]);

  const load = useCallback(async () => {
    const { data } = await bookService.getAll({ search: query || undefined, limit: 60, sortBy: 'title-asc' });
    return { data: data.data || EMPTY_BOOKS };
  }, [query]);
  const state = useCommunityResource(load, EMPTY_BOOKS);
  const books = value && !state.data.some((book) => book._id === value._id) ? [value, ...state.data] : state.data;

  return (
    <div className="studio-book-picker">
      <label>Search the catalog<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Title or author" /></label>
      <label>Catalog book<select
        required value={value?._id || ''} onChange={(event) => onChange(books.find((book) => book._id === event.target.value) || null)}
      >
        <option value="">{state.status === 'loading' ? 'Loading books…' : 'Choose a book'}</option>
        {books.map((book) => <option value={book._id} key={book._id}>{book.title} · {book.author}</option>)}
      </select></label>
      {state.status === 'error' && <CommunityState status="error" retry={state.refresh} error="The catalog could not be loaded." />}
      {state.status === 'ready' && !books.length && <small>No books match this search.</small>}
    </div>
  );
}

function BookLabel({ book }) {
  if (!book?._id) return <strong>Unavailable book</strong>;
  return <><Link to={`/books/details/${book._id}`}>{book.title}</Link><span>{book.author}</span></>;
}

function BookActionDialog({ action, last, onCancel, onSubmit, pending, error }) {
  const [book, setBook] = useState(null);
  const [text, setText] = useState('');
  const relay = action === 'relay';
  const [anchor, setAnchor] = useState(last);
  const moved = relay && anchor?.id !== last?.id;

  return (
    <CommunityDialog title={relay ? 'Pass the book relay' : 'Nominate a book'} onClose={onCancel}>
      <form className="comm-form" onSubmit={(event) => {
        event.preventDefault();
        if (book && !moved && (!relay || text.trim())) onSubmit({ bookId: book._id, ...(relay ? { previousId: anchor?.id || null, text } : {}) });
      }}>
        {relay && anchor?.book && <p>Connect your pick to <strong>{anchor.book.title}</strong>.</p>}
        {moved && <div className="studio-relay-update"><p role="status">The latest pick is now <strong>{last?.book?.title || 'the start of the relay'}</strong>.</p><button type="button" onClick={() => setAnchor(last)}>Use the latest pick</button></div>}
        <BookPicker value={book} onChange={setBook} />
        {relay && <label>{anchor ? 'How do the books connect?' : 'Why start here?'}<textarea required value={text} rows={3} maxLength={300} onChange={(event) => setText(event.target.value)} /></label>}
        {error && <p role="alert">{error}</p>}
        <div className="comm-dialog-actions">
          <button type="button" onClick={onCancel}>Cancel</button>
          <button type="submit" disabled={!book || pending || moved || (relay && !text.trim())} className="comm-primary">{pending ? 'Saving…' : relay ? 'Add to relay' : 'Nominate book'}</button>
        </div>
      </form>
    </CommunityDialog>
  );
}

function SealedDialog({ kind, onCancel, onSubmit, pending, error }) {
  const [book, setBook] = useState(null);
  const shared = kind === 'prediction';
  return (
    <CommunityDialog title={shared ? 'Seal a prediction' : 'Create a time capsule'} onClose={onCancel}>
      <form className="comm-form" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const unlockAt = new Date(form.get('unlockAt'));
        if (!Number.isNaN(unlockAt.getTime())) onSubmit({
          title: form.get('title'), text: form.get('text'), unlockAt: unlockAt.toISOString(),
          ...(shared ? { bookId: book?._id } : {}),
        });
      }}>
        <p className="comm-muted">{shared ? 'Everyone in this Studio can see the title and reveal date. The theory stays hidden until then.' : 'Only you can see this capsule. Its contents stay sealed until the date you choose.'}</p>
        {shared && <BookPicker value={book} onChange={setBook} />}
        <label>Title<input required maxLength={75} name="title" placeholder={shared ? 'Give your theory a spoiler-free title' : 'Give your future self a clue'} /></label>
        <label>{shared ? 'Prediction' : 'Note to your future self'}<textarea required rows={4} maxLength={2000} name="text" /></label>
        <label>Reveal date and time<input required type="datetime-local" name="unlockAt" /></label>
        {error && <p role="alert">{error}</p>}
        <div className="comm-dialog-actions"><button type="button" onClick={onCancel}>Cancel</button><button type="submit" className="comm-primary" disabled={pending || (shared && !book)}>{pending ? 'Sealing…' : 'Seal it'}</button></div>
      </form>
    </CommunityDialog>
  );
}

function SealedCards({ items, kind, remove }) {
  if (!items.length) return <div className="comm-state">{kind === 'capsule' ? 'You haven’t sealed a time capsule yet.' : 'No predictions yet. Start with a theory about your current read.'}</div>;

  return (
    <div className="studio-sealed-grid">
      {items.map((item) => (
        <article className="studio-sealed-card" key={item.id}>
          <span className="studio-seal" aria-hidden="true">{item.locked ? <PiLock /> : <PiBookOpen />}</span>
          <div>
            <h3>{item.title}</h3>
            {item.book && <div className="studio-book-label"><BookLabel book={item.book} /></div>}
            <p className="studio-small">{item.author && `By ${item.author} · `}{item.locked ? 'Opens' : 'Opened'} {asDateTime(item.unlockAt)}</p>
            {item.locked ? <p>The contents are sealed.</p> : <p className="studio-unsealed">{item.text}</p>}
            {item.canDelete && <button type="button" className="studio-subtle-button" onClick={() => remove(item)}>Delete {kind}</button>}
          </div>
        </article>
      ))}
    </div>
  );
}

function providerName(provider) {
  if (provider === 'gemini') return 'Gemini';
  if (provider === 'openai') return 'OpenAI';
  return 'Local engine';
}

function AiTool({ kind, room }) {
  const { user } = useContext(AuthContext);
  const { readingList = [] } = useContext(ReadingListContext);
  const genres = [...new Set([...(user?.favoriteGenres || []), ...readingList.map((item) => item.category)].filter(Boolean))].slice(0, 4);
  const [book, setBook] = useState(null);
  const [mood, setMood] = useState('');
  const [result, setResult] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const kit = kind === 'kit';

  return (
    <div className="studio-ai">
      <form className="comm-form studio-ai-form" onSubmit={async (event) => {
        event.preventDefault();
        const fields = Object.fromEntries(new FormData(event.currentTarget));
        setPending(true);
        setError('');
        setResult(null);
        try {
          const { data } = await studioService.action(room, kit ? 'ai/discussion-kit' : 'ai/reading-route', kit
            ? { ...fields, bookId: book?._id }
            : { ...fields, minutes: Number(fields.minutes) });
          setResult(data);
        } catch (failure) {
          setError(errorMessage(failure, 'Could not generate a result. Try again.'));
        } finally {
          setPending(false);
        }
      }}>
        {kit ? <>
          <BookPicker value={book} onChange={setBook} />
          <label>Read through<input name="through" required maxLength={100} placeholder="e.g. Chapter 4, page 70" /></label>
          <label>What has your group read so far?<textarea name="notes" required maxLength={1000} rows={4} placeholder="Add a few details or themes already covered." /></label>
        </> : <>
          <label>What kind of book are you in the mood for?<textarea name="mood" maxLength={180} rows={3} required placeholder="e.g. A slow-burn mystery with an unreliable narrator"
            value={mood} onChange={(event) => setMood(event.target.value)} /></label>
          {genres.length > 0 && <div className="studio-taste">
            <span>From your reading tastes</span>
            <div>{genres.map((genre) => <button key={genre} type="button"
              onClick={() => setMood((current) => current.toLowerCase().split(',').some((item) => item.trim() === genre.toLowerCase())
                ? current : [current.trim(), genre].filter(Boolean).join(', ').slice(0, 180))}>{genre}</button>)}</div>
          </div>}
          <label>Reading time this week<select name="minutes" defaultValue="60">
            {[15, 30, 45, 60, 90, 120, 180, 240, 300].map((value) => <option value={value} key={value}>{value} minutes</option>)}
          </select></label>
        </>}
        <button type="submit" className="comm-primary" disabled={pending || (kit && !book)}><PiSparkle aria-hidden="true" />{pending ? 'Working…' : kit ? 'Generate questions' : 'Build my reading route'}</button>
        {error && <p role="alert">{error}</p>}
      </form>
      {pending && <p className="studio-ai-output" role="status">{kit ? 'Building your discussion questions…' : 'Matching your mood to books…'}</p>}
      {result && <section className="studio-ai-output" aria-live="polite">
        <header><h4>{kit ? 'Discussion questions' : 'Your reading route'}</h4><span className="comm-tag">{providerName(result.provider)}</span></header>
        {kit ? <>
          <p className="studio-small">{result.book.title} · Through {result.through}</p>
          <ol className="studio-questions">{result.questions.map((question, index) => <li key={index}>{question}</li>)}</ol>
          {result.provider === 'local' && <p className="studio-small">These prompts are ready to adapt to your notes.</p>}
        </> : <>
          <ol className="studio-sessions">{result.sessions.map((minutes, index) => <li key={index}><span>Session {index + 1}</span><strong>{minutes} min</strong></li>)}</ol>
          {result.recommendations.length === 0 ? <p>No catalog recommendations were found.</p> : <ul className="studio-entries">{result.recommendations.map(({ book: pick, reason }) => (
            <li key={pick._id}><StudioBook book={pick} /><div className="studio-book-label"><BookLabel book={pick} /><p>{reason}</p></div></li>
          ))}</ul>}
        </>}
      </section>}
    </div>
  );
}

function StudioTools({ room, feature, state }) {
  const { enqueueSnackbar } = useSnackbar();
  const [dialog, setDialog] = useState(null);
  const [pending, setPending] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [dialogError, setDialogError] = useState('');
  const { data } = state;

  const submit = async (action, payload, method = 'post') => {
    setPending(action);
    setDialogError('');
    try {
      if (method === 'put') await studioService.update(room, action, payload);
      else if (method === 'delete') await studioService.deleteSealed(room, payload.id);
      else await studioService.action(room, action, payload);
      setDialog(null);
      setConfirm(null);
      await state.refresh(true);
    } catch (error) {
      const message = errorMessage(error, 'Could not save this change. Try again.');
      if (dialog || confirm) setDialogError(message);
      else enqueueSnackbar(message, { variant: 'error' });
      if (error.response?.status === 409) await state.refresh(true);
    } finally {
      setPending('');
    }
  };

  if (feature === 'kit' || feature === 'route') return <AiTool key={feature} kind={feature} room={room} />;
  if (!data) return <CommunityState status={state.status} retry={state.refresh} />;

  if (feature === 'bingo') {
    const checked = new Set(data.tiles);
    const completed = BINGO_LINES.filter((line) => line.every((tile) => checked.has(tile)));
    const winning = new Set(completed.flat());
    return (
      <div className="studio-bingo">
        <div className="studio-panel-top"><p>Resets {asDateTime(data.closesAt)}</p><strong role="status">{completed.length ? `${completed.length} completed ${completed.length === 1 ? 'line' : 'lines'}` : `${checked.size} of 9 squares`}</strong></div>
        <div className="studio-bingo-grid">
          {BINGO_TILES.map((label, index) => (
            <button type="button" key={label} disabled={Boolean(pending)} aria-pressed={checked.has(index)} data-complete={winning.has(index)}
              onClick={() => submit('bingo', { tile: index, checked: !checked.has(index) }, 'put')}>
              <span>{checked.has(index) ? <PiCheck /> : <PiBookOpen />}</span>{label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (feature === 'ballot' || feature === 'relay') {
    const ballot = feature === 'ballot';
    const entries = ballot ? [...data.ballot].sort((a, b) => b.votes - a.votes) : data.relay;
    return (
      <>
        <div className="studio-panel-top"><p>{ballot ? `Voting closes ${asDateTime(data.closesAt)}` : 'The latest recommendation is shown first.'}</p>
          <button type="button" className="comm-primary" onClick={() => { setDialogError(''); setDialog(ballot ? 'nominate' : 'relay'); }}>{ballot ? 'Nominate a book' : 'Pass the relay'}</button>
        </div>
        {entries.length === 0 && <div className="comm-state">{ballot ? 'No books are nominated this week yet.' : 'The relay is open. Pick the first book.'}</div>}
        <ol className="studio-entries studio-records">
          {entries.map((item, index) => (
            <li key={item.id}>
              <StudioBook book={item.book} />
              <div className="studio-book-label"><BookLabel book={item.book} />
                <p>{ballot ? `Nominated by ${item.author}` : `${item.author} · ${item.text}`}</p>
              </div>
              {ballot ? (
                <button type="button" className="studio-vote" disabled={Boolean(pending)} aria-label={`${data.vote === item.id ? 'Remove vote for' : 'Vote for'} ${item.book?.title || 'unavailable book'}`}
                  aria-pressed={data.vote === item.id} onClick={() => submit('vote', { nominationId: data.vote === item.id ? null : item.id }, 'put')}>
                  {data.vote === item.id ? <PiCheck /> : <PiArrowRight />}
                  <span>{data.vote === item.id ? 'Voted' : 'Vote'}</span>
                  <small>{item.votes} {item.votes === 1 ? 'vote' : 'votes'}</small>
                </button>
              ) : index < entries.length - 1 && <PiArrowDown className="studio-relay-link" aria-hidden="true" />}
            </li>
          ))}
        </ol>
        {dialog && <BookActionDialog action={dialog} last={!ballot ? data.relay[0] : undefined}
          pending={Boolean(pending)} error={dialogError} onCancel={() => setDialog(null)} onSubmit={(payload) => submit(dialog, payload)} />}
      </>
    );
  }

  const capsule = feature === 'capsule';
  return (
    <>
      <div className="studio-panel-top"><p>{capsule ? 'Your capsules are private.' : 'Theories stay hidden until the selected reveal time.'}</p>
        <button type="button" className="comm-primary" onClick={() => { setDialogError(''); setDialog(feature); }}>{capsule ? 'Create a capsule' : 'Seal a prediction'}</button>
      </div>
      <SealedCards kind={feature} items={capsule ? data.capsules : data.predictions} remove={(item) => { setDialogError(''); setConfirm(item); }} />
      {dialog && <SealedDialog kind={dialog} pending={Boolean(pending)} error={dialogError} onCancel={() => setDialog(null)} onSubmit={(payload) => submit(dialog, payload)} />}
      {confirm && <CommunityDialog title={`Delete this ${feature}?`} onClose={() => setConfirm(null)}>
        <p>This permanently removes the note.</p>
        <div className="comm-dialog-actions"><button type="button" onClick={() => setConfirm(null)}>Cancel</button>
          <button type="button" className="comm-danger" disabled={Boolean(pending)} onClick={() => submit(feature, { id: confirm.id }, 'delete')}>Delete {feature}</button></div>
        {dialogError && <p role="alert">{dialogError}</p>}
      </CommunityDialog>}
    </>
  );
}

function StudioPersonalPanel({ user, data, onSelect }) {
  const voted = data.ballot.find((item) => item.id === data.vote);
  const capsules = data.capsules;
  const available = capsules.find((item) => !item.locked);
  const upcoming = capsules.reduce((earliest, item) => {
    if (!item.locked) return earliest;
    return !earliest || new Date(item.unlockAt) < new Date(earliest.unlockAt) ? item : earliest;
  }, null);
  const pin = TOOLS.find(([id]) => id === data.pinnedTool);

  return (
    <aside className="studio-personal" aria-label="Your Studio">
      <div className="studio-personal-header">
        <h3>{user.username ? `Your Studio, ${user.username}` : 'Your Studio'}</h3>
        {pin && <button type="button" onClick={() => onSelect(pin[0])}><PiPushPinFill aria-hidden="true" /> Open {pin[1]}</button>}
      </div>
      <div className="studio-personal-grid">
        <button type="button" onClick={() => onSelect('bingo')}>
          <span><PiGridFour aria-hidden="true" /> Weekly bingo</span>
          <strong>{data.tiles.length} of {BINGO_TILES.length} squares</strong>
          <progress max={BINGO_TILES.length} value={data.tiles.length} aria-label="Weekly bingo progress" />
        </button>
        <button type="button" onClick={() => onSelect('ballot')}>
          <span><PiCalendar aria-hidden="true" /> Your ballot</span>
          <strong>{voted?.book?.title || 'No vote yet'}</strong>
          <small>{voted ? 'Change your vote' : 'See current nominations'}</small>
        </button>
        <button type="button" onClick={() => onSelect('capsule')}>
          <span><PiTimer aria-hidden="true" /> {available ? 'Capsule ready' : 'Next reveal'}</span>
          <strong>{available?.title || upcoming?.title || 'No capsules yet'}</strong>
          <small>{available ? 'Open your time capsules' : upcoming ? asDateTime(upcoming.unlockAt) : 'Write a note to your future self'}</small>
        </button>
      </div>
    </aside>
  );
}

function moveStudioSpotlight(event) {
  if (event.pointerType !== 'mouse' || !window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
  const panel = event.currentTarget;
  const rect = panel.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  panel.style.setProperty('--studio-tilt-y', `${(x - 0.5) * 16}deg`);
  panel.style.setProperty('--studio-tilt-x', `${(0.5 - y) * 12}deg`);
  panel.style.setProperty('--studio-light-x', `${x * 100}%`);
  panel.style.setProperty('--studio-light-y', `${y * 100}%`);
}

function resetStudioSpotlight(event) {
  for (const property of ['--studio-tilt-x', '--studio-tilt-y', '--studio-light-x', '--studio-light-y']) {
    event.currentTarget.style.removeProperty(property);
  }
}

export default function CommunityStudio({ room = 'common-room' }) {
  const { studioReadOnly } = useSiteSettings();
  const [params, setParams] = useSearchParams();
  const { user, loading } = useContext(AuthContext);
  const { enqueueSnackbar } = useSnackbar();
  const location = useLocation();
  const navigate = useNavigate();
  const [pinPending, setPinPending] = useState(false);
  const signedIn = Boolean(user);
  const load = useCallback(() => signedIn ? studioService.getState(room) : Promise.resolve({ data: null }), [signedIn, room]);
  const state = useCommunityResource(load);
  const { data, refresh, setData } = state;
  const current = TOOLS.find(([key]) => key === params.get('feature'))
    || TOOLS.find(([key]) => key === data?.pinnedTool) || TOOLS[0];
  const [feature, label, , description] = current;
  const isPinned = data?.pinnedTool === feature;

  useLiveStream({
    'studio:changed': (payload) => { if (signedIn && payload?.room === room) refresh(true); },
  });

  useEffect(() => {
    if (!data) return;
    const next = [...data.predictions, ...data.capsules].filter((item) => item.locked)
      .reduce((earliest, item) => Math.min(earliest, new Date(item.unlockAt).getTime()), new Date(data.closesAt).getTime());
    if (!Number.isFinite(next)) return;
    const delay = Math.max(1000, Math.min(2_000_000_000, next - new Date(data.now).getTime() + 300));
    const timer = setTimeout(() => refresh(true), delay);
    return () => clearTimeout(timer);
  }, [data, refresh]);

  const selectFeature = (key) => {
    if (key === feature && params.get('feature')) return;
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('feature', key);
      return next;
    }, { preventScrollReset: true });
  };

  const togglePin = async () => {
    const pinnedTool = isPinned ? null : feature;
    setPinPending(true);
    try {
      const { data: preferences } = await studioService.update(room, 'preferences', { pinnedTool });
      setData((previous) => previous ? { ...previous, pinnedTool: preferences.pinnedTool } : previous);
      if (pinnedTool === null && !params.has('feature')) selectFeature(feature);
      await refresh(true);
    } catch (error) {
      enqueueSnackbar(errorMessage(error, 'Could not update your pinned tool.'), { variant: 'error' });
    } finally {
      setPinPending(false);
    }
  };

  const navigateTools = (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const buttons = [...event.currentTarget.querySelectorAll('button')];
    const currentIndex = buttons.indexOf(event.target);
    if (currentIndex < 0) return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : (currentIndex + step + buttons.length) % buttons.length;
    buttons[index]?.focus();
  };

  return (
    <section className="studio">
      <div className="studio-heading" onPointerMove={moveStudioSpotlight} onPointerLeave={resetStudioSpotlight}>
        <div><h2>Community Studio</h2><p>Pick a shared read, pass a recommendation forward, or save a note for later.</p></div>
        <div className="studio-showcase" aria-hidden="true">
          <div className="studio-showcase-books">
            {SHOWCASE_BOOKS.map((slug) => <StudioBook key={slug} book={{ image: `/images/covers/${slug}.jpg` }} />)}
          </div>
        </div>
      </div>
      {signedIn && data && <StudioPersonalPanel user={user} data={data} onSelect={selectFeature} />}
      <nav className="studio-tools" aria-label="Studio tools" onKeyDown={navigateTools}>
        {TOOLS.map(([key, title, Icon]) => (
          <button key={key} type="button" aria-pressed={key === feature} onClick={() => selectFeature(key)}>
            <Icon aria-hidden="true" />{title}
          </button>
        ))}
      </nav>
      <section className="studio-workspace" aria-label={label}>
        {studioReadOnly && user?.role !== 'admin' && <p className="comm-state" role="status">Community Studio is temporarily read-only.</p>}
        <header className="studio-workspace-heading">
          <div><h3>{label}</h3><p>{description}</p></div>
          {signedIn && data && <button type="button" className="studio-pin" aria-pressed={isPinned}
            aria-label={isPinned ? `Unpin ${label}` : `Pin ${label}`} disabled={pinPending} onClick={togglePin}>
            {isPinned ? <PiPushPinFill /> : <PiPushPin />} {isPinned ? 'Pinned' : 'Pin tool'}
          </button>}
        </header>
        {signedIn ? <StudioTools key={`${room}:${feature}`} room={room} feature={feature} state={state} /> : !loading && (
          <div className="studio-signin"><p>Sign in to join the Studio and save your activity.</p>
            <button type="button" className="comm-primary" onClick={() => navigate('/login', {
              state: { from: { pathname: location.pathname + location.search } },
            })}>Sign in</button>
          </div>
        )}
      </section>
    </section>
  );
}
