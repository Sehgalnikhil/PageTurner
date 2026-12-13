import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { PiArrowDown, PiArrowRight, PiBookmarkSimple, PiCheck, PiShareNetwork, PiShuffle } from 'react-icons/pi';
import Navbar from '../components/Navbar';
import Footer from '../components/layout/Footer';
import BookModal from '../components/home/BookModal';
import BookPinCard from '../components/home/BookPinCard';
import BookCoverStack from '../components/home/BookCoverStack';
import QuoteExportModal from '../components/common/QuoteExportModal';
import { AuthContext } from '../context/AuthContext';
import { ReadingListContext } from '../context/ReadingListContext';
import { bookService } from '../services/api';
import { describeShelf, drawWheel, findCandidates, genres, lengths, normalizeGenre, shelfStatus } from '../utils/bookDna';
import { getBookCoverUrl } from '../utils/imageHelper';
import { useLiveStream } from '../utils/liveEvents';
import { playRevealChime, playWaxSealCrack } from '../utils/soundEffects';

const defaultFilters = { genre: 'any', length: 'any', unsaved: true };
const sources = [
  ['all', 'Whole shelf'], ['finished', 'Finished'], ['currently-reading', 'Reading'],
];
const wheelColors = ['#2d6251', '#416b7b', '#9b5d47', '#6e547e', '#86612d', '#4f6943'];
const labelFor = (genre) => genres.find(({ key }) => key === genre)?.label || genre;
const listed = (items) => new Intl.ListFormat('en', { style: 'long' }).format(items.map(labelFor));

function useDnaCatalog() {
  const [catalog, setCatalog] = useState([]);
  const [status, setStatus] = useState('loading');
  const revision = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++revision.current;
    try {
      const first = await bookService.getAll({ view: 'discovery', limit: 100 }, { fresh: true });
      const books = new Map(first.data.data.map((book) => [book._id, book]));
      for (let page = 2; page <= first.data.totalPages; page += 1) {
        if (request !== revision.current) return;
        const more = await bookService.getAll({ view: 'discovery', limit: 100, page }, { fresh: true });
        more.data.data.forEach((book) => books.set(book._id, book));
      }
      if (request === revision.current) {
        setCatalog([...books.values()]);
        setStatus('ready');
      }
    } catch {
      if (request === revision.current) setStatus('error');
    }
  }, []);

  useEffect(() => {
    refresh();
    return () => { revision.current += 1; };
  }, [refresh]);
  useLiveStream({
    connected: refresh,
    'book:created': refresh, 'book:updated': refresh, 'book:deleted': refresh,
    'review:added': refresh, 'review:updated': refresh, 'review:deleted': refresh,
  });
  return { catalog, status, refresh };
}

function TasteProfile({ shelf, profile, source, setSource, onExplore, onShare }) {
  const { setIsDrawerOpen } = useContext(ReadingListContext);
  const finished = shelf.filter((book) => shelfStatus(book) === 'finished').length;
  const reading = shelf.filter((book) => shelfStatus(book) === 'currently-reading').length;
  return (
    <section className="edition-panel dna-profile" aria-labelledby="dna-profile-title">
      <div className="dna-section-head">
        <div><h2 id="dna-profile-title">Literary Taste Map</h2><p>See which genres show up most on your shelf.</p></div>
        {profile.size > 0 && <button type="button" className="edition-button" onClick={onShare}><PiShareNetwork /> Share profile</button>}
      </div>
      <dl className="dna-shelf-stats">
        <div><dt>Saved books</dt><dd>{shelf.length}</dd></div>
        <div><dt>Reading</dt><dd>{reading}</dd></div>
        <div><dt>Finished</dt><dd>{finished}</dd></div>
      </dl>
      <div className="edition-segments dna-source" role="group" aria-label="Taste profile source">
        {sources.map(([key, label]) => <button key={key} type="button" aria-pressed={source === key} onClick={() => setSource(key)}>{label}</button>)}
      </div>
      {profile.size ? (
        <>
          <p className="dna-profile-summary">{profile.leading.length
            ? <><strong>{listed(profile.leading)}</strong> {profile.leading.length === 1 ? 'leads' : 'tie for the lead'} in this view.</>
            : 'These books don’t have a catalog genre yet.'}</p>
          <ul className="dna-strands">
            {profile.sorted.map(([genre, count]) => {
              const color = genres.find(({ key }) => key === genre)?.color;
              return <li key={genre}>
                <button type="button" onClick={() => onExplore(genre)} aria-label={`Explore ${labelFor(genre)} recommendations`}>
                  <span>{labelFor(genre)}</span>
                  <meter min={0} max={profile.size} value={count} aria-label={`${labelFor(genre)} books`} style={{ '--strand-color': color }} />
                  <strong>{count}/{profile.size}</strong>
                </button>
              </li>;
            })}
          </ul>
        </>
      ) : <div className="dna-empty">
        <p>{source === 'all' ? 'Save a book to start building your taste map.' : 'There are no books with this reading status yet.'}</p>
        <button type="button" className="edition-button" onClick={() => setIsDrawerOpen(true)}>Open My Shelf</button>
      </div>}
    </section>
  );
}

function Wheel({ slots, angle, winningSlot }) {
  const colors = slots.map((_, index) => wheelColors[index]);
  const fill = colors.length ? `conic-gradient(${colors.map((color, index) => `${color} ${index * 100 / colors.length}% ${(index + 1) * 100 / colors.length}%`).join(', ')})` : undefined;
  return <div className="dna-wheel-wrap">
    <div className="dna-wheel-pointer" aria-hidden="true" />
    <div className="dna-wheel" aria-hidden="true" style={{ background: fill, transform: `rotate(${angle}deg)` }}>
      {slots.map((book, index) => {
        const point = (index + 0.5) * 2 * Math.PI / slots.length;
        return <span key={book._id} data-winner={winningSlot === index} style={{
          left: `${50 + 34 * Math.sin(point)}%`, top: `${50 - 34 * Math.cos(point)}%`, rotate: `${-angle}deg`,
        }}>{index + 1}</span>;
      })}
    </div>
    <div className="dna-wheel-hub" aria-hidden="true"><PiShuffle /></div>
  </div>;
}

function Pick({ book, saved, onSave }) {
  const cover = getBookCoverUrl(book.image, book.title, book.isbn);
  return <article className="dna-pick" aria-label="Roulette result">
    {cover && <Link to={`/books/details/${book._id}`} tabIndex={-1} aria-hidden="true"><img src={cover} alt="" /></Link>}
    <div>
      <p className="dna-pick-info">{[book.category, book.pageCount > 0 ? `${book.pageCount} pages` : null].filter(Boolean).join(' · ')}</p>
      <h3><Link to={`/books/details/${book._id}`}>{book.title}</Link></h3>
      <p>{book.author}</p>
      <div className="dna-pick-actions">
        <Link className="edition-button edition-primary" to={`/books/details/${book._id}`}>Book details <PiArrowRight /></Link>
        {book.ebookUrl && <Link className="edition-button" to={`/read/${book._id}`}>Read ebook</Link>}
        <button type="button" className="edition-button" aria-pressed={saved} onClick={() => onSave(book)}>
          {saved ? <PiCheck /> : <PiBookmarkSimple />}{saved ? 'On My Shelf' : 'Save to shelf'}
        </button>
      </div>
    </div>
  </article>;
}

function Roulette({ catalog, status, profile, options, saved, onSave }) {
  const [filters, setFilters] = useState(defaultFilters);
  const [spin, setSpin] = useState(null);
  const [pickedId, setPickedId] = useState('');
  const [history, setHistory] = useState([]);
  const [used, setUsed] = useState(new Set());
  const timer = useRef(null);
  const byId = useMemo(() => new Map(catalog.map((book) => [book._id, book])), [catalog]);
  const picked = byId.get(pickedId);
  const recent = history.map((id) => byId.get(id)).filter(Boolean);
  const eligible = findCandidates(catalog, filters, saved, profile.leading);
  const slots = spin?.slots || eligible.slice(0, 6);
  const spinning = spin?.running;

  useEffect(() => () => clearTimeout(timer.current), []);

  const changeFilter = (field, value) => {
    setFilters((previous) => ({ ...previous, [field]: value }));
    setSpin(null);
    setPickedId('');
  };

  const handleSpin = () => {
    if (!eligible.length || spinning) return;
    const draw = drawWheel(eligible, used, pickedId || history[0]);
    const target = (360 - (draw.slot + 0.5) * 360 / draw.slots.length) % 360;
    const previous = spin?.angle || 0;
    const nextAngle = previous + 1440 + (target - previous % 360 + 360) % 360;
    const next = { slots: draw.slots, angle: nextAngle, slot: draw.slot, running: true };
    const reveal = () => {
      setSpin({ ...next, running: false });
      setPickedId(draw.winner._id);
      setHistory((previousHistory) => [draw.winner._id, ...previousHistory.filter((id) => id !== draw.winner._id)].slice(0, 6));
      setUsed((previousUsed) => new Set([...(draw.startsCycle ? [] : previousUsed), draw.winner._id]));
      playRevealChime();
    };
    playWaxSealCrack();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      reveal();
    } else {
      setPickedId('');
      setSpin(next);
      timer.current = setTimeout(reveal, 1050);
    }
  };

  return (
    <section id="dna-roulette" className="edition-panel dna-roulette" aria-labelledby="dna-roulette-title">
      <div className="dna-section-head"><div><h2 id="dna-roulette-title">Reading Roulette</h2><p>Set your filters, then let the wheel pick from the eligible books.</p></div></div>
      <fieldset className="dna-filters" disabled={Boolean(spinning)}>
        <div className="dna-select"><label htmlFor="dna-genre">Genre</label><select id="dna-genre" value={filters.genre} onChange={(event) => changeFilter('genre', event.target.value)}>
          <option value="any">Any genre</option>
          <option value="taste" disabled={!profile.leading.length}>My top genres</option>
          {options.map((genre) => <option key={genre} value={genre}>{labelFor(genre)}</option>)}
        </select></div>
        <div className="dna-select"><label htmlFor="dna-length">Length</label><select id="dna-length" value={filters.length} onChange={(event) => changeFilter('length', event.target.value)}>
          {lengths.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select></div>
        <label className="dna-checkbox"><input type="checkbox" checked={filters.unsaved}
          onChange={(event) => changeFilter('unsaved', event.target.checked)} /> Exclude saved books</label>
      </fieldset>
      <div className="dna-wheel-layout">
        <div>
          <Wheel slots={slots} angle={spin?.angle || 0} winningSlot={!spinning ? spin?.slot : undefined} />
          <button type="button" className="edition-button edition-primary dna-spin-button" onClick={handleSpin}
            disabled={status !== 'ready' || !eligible.length || Boolean(spinning)}><PiShuffle /> {spinning ? 'Spinning…' : 'Spin for a book'}</button>
          <p className="dna-wheel-caption" role="status">{status === 'ready' ? `${eligible.length} eligible ${eligible.length === 1 ? 'book' : 'books'}` : status === 'loading' ? 'Loading catalog…' : 'Catalog unavailable'}</p>
        </div>
        <div className="dna-wheel-side">
          {slots.length > 0 && <>
            <h3>On the wheel</h3>
            <ol>{slots.map((book, index) => <li key={book._id} data-selected={!spinning && spin?.slot === index}><span style={{ backgroundColor: wheelColors[index] }}>{index + 1}</span>{book.title}</li>)}</ol>
          </>}
          {status === 'ready' && !eligible.length && <div className="dna-empty"><p>No books match these filters.</p>
            <button type="button" className="edition-button" onClick={() => { setFilters({ ...defaultFilters, unsaved: false }); setSpin(null); setPickedId(''); }}>Clear filters</button>
          </div>}
          {status === 'loading' && <p role="status">Loading the catalog…</p>}
        </div>
      </div>
      <div aria-live="polite">{!spinning && picked && <Pick key={picked._id} book={picked} saved={saved.has(picked._id)} onSave={onSave} />}</div>
      {recent.length > 0 && <div className="dna-history">
        <h3>Recent picks</h3>
        <ol>{recent.map((book) => <li key={book._id}><button type="button" className="edition-button"
          disabled={Boolean(spinning)} aria-pressed={pickedId === book._id} onClick={() => { setSpin(null); setPickedId(book._id); }}>{book.title}</button></li>)}</ol>
      </div>}
    </section>
  );
}

function Recommendations({ catalog, profile, options, genre, setGenre, saved, status }) {
  const [limit, setLimit] = useState(8);
  const [hideSaved, setHideSaved] = useState(true);
  const [previewBook, setPreviewBook] = useState(null);
  const matches = useMemo(() => catalog
    .filter((book) => (!genre || normalizeGenre(book.category) === genre) && (!hideSaved || !saved.has(book._id)))
    .map((book) => ({ book, count: profile.counts.get(normalizeGenre(book.category)) || 0 }))
    .sort((a, b) => b.count - a.count || (b.book.averageRating || 0) - (a.book.averageRating || 0) || a.book.title.localeCompare(b.book.title)),
  [catalog, genre, hideSaved, profile.counts, saved]);
  return (
    <section id="dna-recommendations" aria-labelledby="dna-recommendations-title">
      <div className="dna-section-head"><div><h2 id="dna-recommendations-title">Find your next read</h2>
        <p>{profile.size ? 'Recommendations start with the genres you read or save most.' : 'Explore the catalog while you build your taste map.'}</p></div>
        <label className="dna-checkbox"><input type="checkbox" checked={hideSaved} onChange={(event) => setHideSaved(event.target.checked)} /> Hide saved books</label>
      </div>
      <div className="dna-genre-picker" role="group" aria-label="Recommendation genre">
        <button type="button" className="edition-button" aria-pressed={!genre} onClick={() => { setGenre(''); setLimit(8); }}>All genres</button>
        {options.map((option) => <button key={option} type="button" className="edition-button" aria-pressed={genre === option}
          onClick={() => { setGenre(option); setLimit(8); }}>{labelFor(option)}</button>)}
      </div>
      {status === 'ready' && !matches.length && <p className="edition-panel dna-empty">There are no books in this view. Try another genre or include saved books.</p>}
      <div className="dna-book-grid">{matches.slice(0, limit).map(({ book, count }, index) => (
        <BookPinCard book={book} key={book._id} index={index} onPreview={setPreviewBook}
          aiReason={count ? `${count} ${count === 1 ? 'book' : 'books'} in ${labelFor(normalizeGenre(book.category))} on this taste map` : undefined} />
      ))}</div>
      {previewBook && <BookModal book={previewBook} onClose={() => setPreviewBook(null)} />}
      {matches.length > limit && <button type="button" className="edition-button dna-load-more" onClick={() => setLimit((value) => value + 8)}>Show more books</button>}
    </section>
  );
}

function DnaStudio({ username }) {
  const { readingList, toggleBook } = useContext(ReadingListContext);
  const { catalog, status, refresh } = useDnaCatalog();
  const [source, setSource] = useState('all');
  const [genre, setGenre] = useState('');
  const [share, setShare] = useState(false);
  const profile = useMemo(() => describeShelf(readingList, source), [readingList, source]);
  const saved = useMemo(() => new Set(readingList.map((book) => book._id)), [readingList]);
  const options = useMemo(() => [...new Set([...catalog, ...readingList].map((book) => normalizeGenre(book.category)))].sort(), [catalog, readingList]);

  const explore = (option) => {
    setGenre(option);
    document.getElementById('dna-recommendations')?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  };
  return (
    <div className="library-route dna-page">
      <Navbar />
      <main className="edition-container">
        <header className="dna-hero">
          <div><h1>Book DNA</h1><p>See what your shelf says about your reading taste, then find a book for your next chapter.</p>
            <div className="dna-hero-actions">
              <a className="edition-button" href="#dna-recommendations">Explore recommendations <PiArrowDown /></a>
              <a className="dna-hero-link" href="#dna-roulette">Try Reading Roulette <PiArrowRight /></a>
              <Link className="dna-hero-link" to="/reading-desk">Reading Desk <PiArrowRight /></Link>
            </div>
          </div>
          <div className="dna-hero-books"><BookCoverStack books={['dune', 'circe', 'pachinko']} /></div>
        </header>
        {status === 'error' && <p role="alert" className="edition-panel dna-empty">Could not refresh the catalog. <button type="button" className="edition-button" onClick={refresh}>Retry</button></p>}
        <div className="dna-workspace">
          <TasteProfile shelf={readingList} profile={profile} source={source} setSource={setSource} onExplore={explore} onShare={() => setShare(true)} />
          <Roulette catalog={catalog} status={status} profile={profile} options={options} saved={saved} onSave={toggleBook} />
        </div>
        <Recommendations catalog={catalog} profile={profile} options={options} genre={genre} setGenre={setGenre} saved={saved} status={status} />
      </main>
      {share && <QuoteExportModal isOpen onClose={() => setShare(false)}
        quote={`${profile.size} ${profile.size === 1 ? 'book' : 'books'} in this taste map. ${profile.sorted.slice(0, 4).map(([key, count]) => `${labelFor(key)}: ${count}`).join(' · ')}`}
        bookTitle={username ? `${username}’s Book DNA` : 'My Book DNA'} author="PageTurner" subtitle="Reading taste map" />}
      <Footer />
    </div>
  );
}

export default function BookDna() {
  const { user } = useContext(AuthContext);
  return <DnaStudio key={user?._id || 'guest'} username={user?.username} />;
}
