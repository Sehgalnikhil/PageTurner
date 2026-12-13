import { useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { PiArrowRight, PiBookmarkSimple, PiCheck, PiPause, PiPlay, PiX } from 'react-icons/pi';
import { ReadingListContext } from '../../context/ReadingListContext';
import { collections } from '../../data/collections';
import { bookService } from '../../services/api';
import { getBookCoverUrl } from '../../utils/imageHelper';
import { ambientAudio } from '../../utils/ambientAudioEngine';
import { useLiveStream } from '../../utils/liveEvents';

function setMix(preset) {
  Object.entries(preset).forEach(([sound, volume]) => ambientAudio.setVolume(sound, volume));
}

const normalizeTitle = (value) => value.toLowerCase().trim();

function CollectionsDialog({ onClose }) {
  const dialog = useRef(null);
  const audioOn = useRef(false);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);
  const collection = collections[index];
  const shelf = useContext(ReadingListContext);

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => {
      node.close();
      if (audioOn.current) ambientAudio.stop();
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.allSettled(collection.titles.map((title) => {
      const query = title.split(':')[0];
      return bookService.getAll({ search: query, limit: 12 }, { fresh: Boolean(revision) }).then(({ data }) => {
        const expected = normalizeTitle(query);
        return data.data.find((book) => normalizeTitle(book.title) === expected)
          || data.data.find((book) => normalizeTitle(book.title).startsWith(expected + ':'));
      });
    })).then((responses) => {
      if (!active) return;
      const books = responses.flatMap((response) => response.status === 'fulfilled' && response.value ? [response.value] : []);
      setResult({ index, revision, books, incomplete: responses.some((response) => response.status === 'rejected') });
    });
    return () => { active = false; };
  }, [collection, index, revision]);

  const refresh = () => setRevision((value) => value + 1);
  useLiveStream({ 'book:created': refresh, 'book:updated': refresh, 'book:deleted': refresh });
  const current = result?.index === index && result.revision === revision ? result : null;

  const toggleSound = () => {
    audioOn.current = !audioOn.current;
    if (audioOn.current) {
      setMix(collection.soundPreset);
      ambientAudio.start();
    } else {
      ambientAudio.stop();
    }
    setPlaying(audioOn.current);
  };

  return (
    <dialog ref={dialog} className="collections-dialog" aria-labelledby="collections-title" onCancel={(event) => {
      event.preventDefault();
      onClose();
    }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="collections-shell">
        <header className="collections-header">
          <h2 id="collections-title">Collections</h2>
          <button type="button" className="edition-button" aria-label="Close collections" onClick={onClose}><PiX /></button>
        </header>
        <div className="collections-layout">
          <nav className="collections-nav" aria-label="Choose a collection">
            {collections.map((item, itemIndex) => (
              <button key={item.id} type="button" aria-pressed={index === itemIndex} onClick={() => {
                setIndex(itemIndex);
                if (audioOn.current) setMix(item.soundPreset);
              }}>
                <img src={item.image} alt="" />
                <span>{item.title}</span>
              </button>
            ))}
          </nav>
          <section className="collections-content" aria-labelledby="collection-name">
            <div className="collections-hero" style={{ backgroundImage: `linear-gradient(90deg, #14241ef2, #14241e66), url("${collection.image}")` }}>
              <h3 id="collection-name">{collection.title}</h3>
              <p>{collection.tagline}</p>
              <button type="button" className="collections-audio" aria-pressed={playing} onClick={toggleSound}>
                {playing ? <PiPause /> : <PiPlay />}{playing ? 'Pause' : 'Play'} {collection.soundName}
              </button>
            </div>
            <div className="collections-label"><h4>On the shelf</h4>{current && <span>{current.books.length} available</span>}</div>
            {!current && <p role="status" className="edition-note">Loading books…</p>}
            {current?.incomplete && <p role="status" className="edition-note">Some books could not load. <button className="edition-button" onClick={refresh}>Retry</button></p>}
            {current && !current.books.length && !current.incomplete && <p className="edition-note">This collection has no available editions right now.</p>}
            <div className="collections-books">
              {current?.books.map((book) => {
                const saved = shelf.isBookSaved(book._id);
                return <article key={book._id} className="collections-book">
                  <Link to={`/books/details/${book._id}`} onClick={onClose}>
                    <img src={getBookCoverUrl(book.image, book.title, book.isbn)} alt="" loading="lazy" />
                    <div><h5>{book.title}</h5><p>{book.author}</p></div>
                    <PiArrowRight aria-hidden="true" />
                  </Link>
                  <button className="edition-button" type="button" aria-pressed={saved}
                    aria-label={`${saved ? 'Remove' : 'Save'} ${book.title}${saved ? ' from My Shelf' : ' to My Shelf'}`}
                    onClick={() => shelf.toggleBook(book)}>{saved ? <PiCheck /> : <PiBookmarkSimple />}</button>
                </article>;
              })}
            </div>
          </section>
        </div>
        <footer className="collections-footer">
          <Link to="/?scrollTo=curated-collections" onClick={onClose}>Browse the library <PiArrowRight /></Link>
          <button className="edition-button" type="button" onClick={() => { onClose(); shelf.setIsDrawerOpen(true); }}>
            <PiBookmarkSimple /> My Shelf ({shelf.count})
          </button>
        </footer>
      </div>
    </dialog>
  );
}

export default function AtmosphereDrawer({ isOpen, onClose }) {
  return isOpen ? <CollectionsDialog onClose={onClose} /> : null;
}
