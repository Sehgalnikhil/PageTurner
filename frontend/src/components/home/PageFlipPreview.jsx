import { useContext, useEffect, useRef, useState } from 'react';
import { PiArrowLeft, PiArrowRight, PiArrowsIn, PiArrowsOut, PiBookmarkSimple, PiBookOpen, PiCheck } from 'react-icons/pi';
import { ReadingListContext } from '../../context/ReadingListContext';
import { playPageFlipSound } from '../../utils/soundEffects';

const sections = ['Title page', 'Synopsis', 'Edition details', 'My Shelf'];
const papers = [['ivory', 'Ivory'], ['sepia', 'Sepia'], ['night', 'Night']];

function PreviewPage({ book, index }) {
  const { isBookSaved, toggleBook } = useContext(ReadingListContext);
  const saved = isBookSaved(book._id);
  const details = [
    ['Genre', book.category], ['Published', book.publishYear],
    ['Length', book.pageCount > 0 ? `${book.pageCount} pages` : null],
    ['Language', book.language], ['ISBN', book.isbn],
    ['Digital format', book.ebookUrl && ['epub', 'pdf'].includes(book.ebookFormat) ? book.ebookFormat.toUpperCase() : null],
  ].filter(([, value]) => value);
  return (
    <article className="folio-sheet" data-title-page={index === 0}>
      <header>{sections[index]}</header>
      {index === 0 && <div className="folio-title-page">
        <PiBookOpen aria-hidden="true" /><h3>{book.title}</h3><p>{book.author}</p>
        {book.publishYear && <small>{book.publishYear}</small>}
      </div>}
      {index === 1 && <p className="folio-synopsis">{book.description || 'No synopsis available.'}</p>}
      {index === 2 && (details.length
        ? <dl className="folio-details">{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        : <p className="folio-synopsis">Edition details are unavailable.</p>)}
      {index === 3 && <div className="folio-shelf">
        <p>Save this book to track your reading and keep notes.</p>
        <button type="button" className="edition-button" onClick={() => toggleBook(book)} aria-pressed={saved}>
          {saved ? <PiCheck /> : <PiBookmarkSimple />}{saved ? 'On My Shelf' : 'Save to shelf'}
        </button>
      </div>}
      <footer>{index + 1}</footer>
    </article>
  );
}

export default function PageFlipPreview({ book, compact = false }) {
  const [page, setPage] = useState(0);
  const [spread, setSpread] = useState(!compact);
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 720px)').matches);
  const [paper, setPaper] = useState('ivory');
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenIssue, setFullscreenIssue] = useState('');
  const stage = useRef(null);
  const touch = useRef(null);
  const duplex = spread && (wide || fullscreen);
  const start = duplex ? Math.floor(page / 2) * 2 : page;
  const end = duplex ? start + 1 : start;

  useEffect(() => {
    const size = window.matchMedia('(min-width: 720px)');
    const updateLayout = (event) => setWide(event.matches);
    const updateFullscreen = () => setFullscreen(document.fullscreenElement === stage.current);
    size.addEventListener('change', updateLayout);
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => {
      size.removeEventListener('change', updateLayout);
      document.removeEventListener('fullscreenchange', updateFullscreen);
    };
  }, []);

  const turnTo = (next) => {
    if (next < 0 || next >= sections.length || next === page) return;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) playPageFlipSound();
    setPage(next);
  };

  const go = (direction) => turnTo(start + (duplex ? 2 : 1) * direction);
  return <section ref={stage} className="folio-stage" data-paper={paper} aria-label="Interactive book preview"
    onKeyDown={(event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input, select, textarea, [contenteditable]')) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        go(event.key === 'ArrowRight' ? 1 : -1);
      }
    }}>
    <div className="folio-toolbar">
      <label>Paper <select aria-label="Paper theme" value={paper} onChange={(event) => setPaper(event.target.value)}>
        {papers.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select></label>
      <div className="folio-toolbar-actions">
        {(wide || fullscreen) && <button type="button" className="edition-button" aria-pressed={duplex} onClick={() => setSpread((value) => !value)}>
          {duplex ? 'Single page' : 'Two-page spread'}
        </button>}
        {document.fullscreenEnabled && <button type="button" className="edition-button" onClick={async () => {
          setFullscreenIssue('');
          try {
            if (fullscreen) await document.exitFullscreen();
            else await stage.current.requestFullscreen();
          } catch { setFullscreenIssue('Fullscreen is unavailable in this browser.'); }
        }}>{fullscreen ? <PiArrowsIn /> : <PiArrowsOut />}{fullscreen ? 'Exit fullscreen' : 'Fullscreen'}</button>}
      </div>
    </div>
    {fullscreenIssue && <p className="edition-note" role="alert">{fullscreenIssue}</p>}
    <div className="folio-spread" data-spread={duplex}
      onTouchStart={(event) => { touch.current = [event.touches[0].clientX, event.touches[0].clientY]; }}
      onTouchEnd={(event) => {
        if (!touch.current) return;
        const delta = touch.current[0] - event.changedTouches[0].clientX;
        const vertical = touch.current[1] - event.changedTouches[0].clientY;
        if (Math.abs(delta) > 45 && Math.abs(delta) > Math.abs(vertical) * 1.25) go(delta > 0 ? 1 : -1);
        touch.current = null;
      }}>
      {Array.from({ length: end - start + 1 }, (_, offset) => <PreviewPage key={start + offset} book={book} index={start + offset} />)}
    </div>
    <div className="folio-controls">
      <button className="edition-button" type="button" disabled={start === 0} onClick={() => go(-1)}><PiArrowLeft /> Previous</button>
      <span role="status">{duplex ? `Pages ${start + 1}–${end + 1}` : `Page ${page + 1}`} of {sections.length}</span>
      <button className="edition-button" type="button" disabled={end === sections.length - 1} onClick={() => go(1)}>Next <PiArrowRight /></button>
    </div>
  </section>;
}
