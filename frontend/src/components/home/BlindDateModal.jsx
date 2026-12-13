import { useState, useEffect, useContext, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PiXBold,
  PiSparkleBold,
  PiBookmarkSimpleBold,
  PiBookmarkSimpleFill,
  PiArrowRightBold,
  PiArrowsClockwiseBold,
  PiStarFill,
  PiBookOpenBold,
} from 'react-icons/pi';
import { ReadingListContext } from '../../context/ReadingListContext';
import { bookService } from '../../services/api';
import { getBookCoverUrl } from '../../utils/imageHelper';
import { playWaxSealCrack, playRevealChime } from '../../utils/soundEffects';

// Curated poetic clue profiles for famous books in the catalog
const CURATED_MYSTERY_CLUES = {
  'The Picture of Dorian Gray': {
    vibe: 'Decadent, Gothic & Intoxicating',
    clues: [
      'A fateful deal struck before a painted canvas in an artist’s studio.',
      'A life of hedonism and eternal youth while a hidden portrait rots.',
      'Aristocratic London salons, opium dens, and moral peril.',
      'Victorian aestheticism with deadly consequences.',
    ],
    tagline: '“The only way to get rid of a temptation is to yield to it.”',
    accentColor: '#4A1521',
  },
  '1984': {
    vibe: 'Chilling, Dystopian & Paranoiac',
    clues: [
      'Telescreens that never sleep and a diary that could cost your life.',
      'A forbidden love affair in the shadows of the Ministry of Truth.',
      'The past is erased, memory is treason, and two plus two equals five.',
      'The definitive prophecy of totalitarian control.',
    ],
    tagline: '“Big Brother is Watching You.”',
    accentColor: '#1E242B',
  },
  'Dune': {
    vibe: 'Cosmic, Mythic & Revolutionary',
    clues: [
      'A hostile desert planet where water is currency and sand holds gods.',
      'Interstellar houses clash for control of the universe’s rarest substance.',
      'Giant sandworms, ancient prophecies, and a boy destined to shake empires.',
      'The greatest science fiction epic ever penned.',
    ],
    tagline: '“Fear is the mind-killer.”',
    accentColor: '#3B291A',
  },
  'Crime and Punishment': {
    vibe: 'Psychological, Tormented & Redemptive',
    clues: [
      'A destitute student, an old pawnbroker, and a terrifying theory.',
      'A murder committed to test whether great men are above the law.',
      'A fever dream of guilt, conscience, and detective mind games in Saint Petersburg.',
      'The deepest psychological exploration in world literature.',
    ],
    tagline: '“Pain and suffering are always inevitable for a large intelligence.”',
    accentColor: '#2D1F1C',
  },
  'Pride and Prejudice': {
    vibe: 'Witty, Romantic & Solace',
    clues: [
      'Spirited banter, countryside ballrooms, and disastrous first impressions.',
      'A proud aristocrat with ten thousand a year and a fiercely independent heroine.',
      'Overcoming societal snobbery and stubborn judgments for true connection.',
      'The most charming romantic comedy in English history.',
    ],
    tagline: '“My good opinion once lost, is lost forever.”',
    accentColor: '#302621',
  },
  "Man's Search for Meaning": {
    vibe: 'Transcendent, Profound & Fortifying',
    clues: [
      'Memoirs from the depths of human darkness where survival was an act of purpose.',
      'The birth of a therapeutic philosophy centered on finding meaning.',
      'Even in extreme suffering, man retains the freedom to choose his attitude.',
      'A book that permanently alters how you view adversity.',
    ],
    tagline: '“He who has a why to live can bear almost any how.”',
    accentColor: '#252922',
  },
  'Fahrenheit 451': {
    vibe: 'Fiery, Poetic & Urgent',
    clues: [
      'A society where firemen do not extinguish blazes—they ignite books.',
      'Kerosene on pages, mechanical hounds, and parlor walls of shallow noise.',
      'A rebel fireman memorizes forbidden literature to keep human memory alive.',
      'A poetic tribute to the sacred power of the printed page.',
    ],
    tagline: '“It was a pleasure to burn.”',
    accentColor: '#3D1C16',
  },
  'The Hobbit': {
    vibe: 'Whimsical, Comforting & Heroic',
    clues: [
      'An unexpected party of thirteen dwarves and a cozy hole in the ground.',
      'Riddles in the dark with a creature in subterranean depths.',
      'A journey to the Lonely Mountain to reclaim lost treasure from a dragon.',
      'The legendary preamble to high fantasy lore.',
    ],
    tagline: '“In a hole in the ground there lived a hobbit.”',
    accentColor: '#1D2E24',
  },
  'The Great Gatsby': {
    vibe: 'Luminous, Melancholic & Jazz Age',
    clues: [
      'Silk shirts, champagne fountains, and jazz drifting across Long Island Sound.',
      'A green light at the end of a dock symbolizing an unreachable dream.',
      'A mysterious millionaire holding lavish parties hoping for one person to arrive.',
      'The quintessential American tragedy of love, illusion, and longing.',
    ],
    tagline: '“So we beat on, boats against the current...”',
    accentColor: '#242033',
  },
  'The Alchemist': {
    vibe: 'Philosophical, Mystical & Warm',
    clues: [
      'An Andalusian shepherd dreams of hidden treasure beneath the Egyptian pyramids.',
      'Learning to read omens and speak the universal language of the heart.',
      'A desert odyssey guided by kings, desert warriors, and wise alchemists.',
      'A fable on pursuing your personal legend without hesitation.',
    ],
    tagline: '“When you want something, all the universe conspires in helping you.”',
    accentColor: '#382B1B',
  },
};

// Fallback clues generator for any book
const generateGenericClues = (book) => {
  return {
    vibe: book.category ? `${book.category} Discovery` : 'Literary Treasure',
    clues: [
      `A celebrated title in the ${book.category || 'classic'} genre.`,
      `Authored by ${book.author}, first published in ${book.publishYear || 'classic era'}.`,
      book.pageCount ? `A compelling read spanning approximately ${book.pageCount} pages.` : 'An essential volume cataloged in our digital library.',
      book.description ? book.description.slice(0, 95) + '...' : 'Filled with human insight, timeless prose, and memorable characters.',
    ],
    tagline: 'A hand-selected story waiting to be discovered without preconceptions.',
    accentColor: '#332720',
  };
};

const EMPTY_BOOKS = [];

const BlindDateModal = ({ isOpen, onClose, books = EMPTY_BOOKS }) => {
  const [catalog, setCatalog] = useState([]);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [unwrappingState, setUnwrappingState] = useState('sealed'); // 'sealed' | 'breaking' | 'unwrapped'
  const [parcelIndex, setParcelIndex] = useState(() => Math.floor(Math.random() * 100_000));
  const revealTimer = useRef(null);

  const navigate = useNavigate();
  const { isBookSaved, toggleBook, readingList } = useContext(ReadingListContext);
  const [personalizedClues, setPersonalizedClues] = useState(null);

  const candidateBooks = books.length ? books : catalog;
  const selectedBook = candidateBooks.length ? candidateBooks[parcelIndex % candidateBooks.length] : null;

  useEffect(() => {
    if (!isOpen || books.length) return;
    let current = true;
    setLoadStatus('loading');
    bookService.getAll({ limit: 60 })
      .then(({ data }) => {
        if (!current) return;
        setCatalog(data.data || []);
        setLoadStatus('loaded');
      })
      .catch(() => {
        if (current) setLoadStatus('error');
      });
    return () => { current = false; };
  }, [isOpen, books]);

  useEffect(() => {
    if (!isOpen || !selectedBook) return;
    let current = true;
    setPersonalizedClues(null);
    const favoriteGenres = [...new Set((readingList || []).map((item) => item.category).filter(Boolean))];
    bookService.getPersonalizedBlindDate({ bookId: selectedBook._id, favoriteGenres })
      .then(({ data }) => {
        if (current && data.clues?.length) setPersonalizedClues({ clues: data.clues, whisperNote: data.whisperNote });
      })
      .catch(() => {});
    return () => { current = false; };
  }, [isOpen, selectedBook, readingList]);

  useEffect(() => {
    if (isOpen) setUnwrappingState('sealed');
    return () => clearTimeout(revealTimer.current);
  }, [isOpen, selectedBook]);

  // Escape key listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  if (!selectedBook) {
    const messages = {
      loading: 'Looking for a book…',
      loaded: 'There are no books to discover yet.',
      error: 'The catalog could not be loaded.',
    };
    return (
      <div className="library-cover-dialog fixed inset-0 z-50 grid place-items-center p-4" onClick={onClose}>
        <div className="library-dialog-panel p-6" role="dialog" aria-modal="true" aria-label="Surprise me"
          onClick={(event) => event.stopPropagation()}>
          <p role="status">{messages[loadStatus]}</p>
          <button className="mt-4 underline" type="button" onClick={onClose}>Close</button>
        </div>
      </div>
    );
  }

  const baseProfile = CURATED_MYSTERY_CLUES[selectedBook.title] || generateGenericClues(selectedBook);
  const cluesProfile = personalizedClues
    ? { ...baseProfile, clues: personalizedClues.clues, whisperNote: personalizedClues.whisperNote }
    : baseProfile;
  const isSaved = isBookSaved(selectedBook._id);

  const handleReveal = () => {
    if (unwrappingState !== 'sealed') return;
    playWaxSealCrack();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setUnwrappingState('unwrapped');
      return;
    }
    setUnwrappingState('breaking');
    revealTimer.current = setTimeout(() => {
      playRevealChime();
      setUnwrappingState('unwrapped');
    }, 260);
  };

  const handleShuffle = () => {
    clearTimeout(revealTimer.current);
    setUnwrappingState('sealed');
    setParcelIndex((prev) => (prev + 1) % candidateBooks.length);
  };

  const handleNavigateDetails = () => {
    onClose();
    navigate(`/books/details/${selectedBook._id}`);
  };

  const imageUrl = getBookCoverUrl(selectedBook.image, selectedBook.title, selectedBook.isbn);

  return (
    <div className="library-cover-dialog fixed inset-0 z-50 grid place-items-center p-4" onClick={onClose}
      role="dialog" aria-modal="true" aria-labelledby="blind-date-title">
      <div className="library-dialog-panel library-mystery w-full max-w-xl" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2 id="blind-date-title">Blind Date with a Book</h2>
          <button type="button" aria-label="Close dialog" onClick={onClose}><PiXBold /></button>
        </header>

        {unwrappingState === 'unwrapped' ? (
          <div className="library-mystery-reveal" key={selectedBook._id}>
            {imageUrl && <img src={imageUrl} alt={`Cover of ${selectedBook.title}`} />}
            <div>
              <h3>{selectedBook.title}</h3>
              <p>{selectedBook.author}</p>
              {selectedBook.averageRating > 0 && <p><PiStarFill aria-hidden="true" /> {selectedBook.averageRating.toFixed(1)} / 5</p>}
              {selectedBook.description && <p>{selectedBook.description}</p>}
            </div>
          </div>
        ) : (
          <div className="library-mystery-clues">
            <div className="library-mystery-icon" aria-hidden="true"><PiBookOpenBold /></div>
            <div>
              <h3>{cluesProfile.vibe}</h3>
              <ul>{cluesProfile.clues.map((clue, index) => <li key={index}>{clue}</li>)}</ul>
            </div>
          </div>
        )}

        <div className="library-hero-actions library-mystery-actions">
          {unwrappingState === 'unwrapped' ? (
            <>
              <button type="button" className="library-primary" onClick={handleNavigateDetails}>Book details <PiArrowRightBold /></button>
              <button type="button" aria-pressed={isSaved} onClick={() => toggleBook(selectedBook)}>
                {isSaved ? <PiBookmarkSimpleFill /> : <PiBookmarkSimpleBold />} {isSaved ? 'Saved' : 'Save to shelf'}
              </button>
            </>
          ) : (
            <button type="button" className="library-primary" disabled={unwrappingState === 'breaking'} onClick={handleReveal}>
              Reveal book <PiSparkleBold />
            </button>
          )}
          {candidateBooks.length > 1 && <button type="button" onClick={handleShuffle}><PiArrowsClockwiseBold /> Draw another</button>}
        </div>
      </div>
    </div>
  );
};

export default BlindDateModal;
