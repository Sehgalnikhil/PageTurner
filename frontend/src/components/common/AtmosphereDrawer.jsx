import React, { useState, useEffect, useContext } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  PiXBold,
  PiSparkleBold,
  PiBookmarkSimpleBold,
  PiCheckBold,
  PiPlusBold,
  PiPlayBold,
  PiPauseBold,
  PiSpeakerHighBold,
  PiBooksBold,
  PiArrowRightBold,
  PiFeatherBold,
  PiCompassBold,
  PiStarFill,
} from 'react-icons/pi';
import { ReadingListContext } from '../../context/ReadingListContext';
import { bookService } from '../../services/api';
import { getBookCoverUrl } from '../../utils/imageHelper';
import { playPaperUnwrap, playWaxSealCrack } from '../../utils/soundEffects';
import { ambientAudio } from '../../utils/ambientAudioEngine';
import { useSnackbar } from 'notistack';

// 6 Curated Atmospheric Anthologies with authentic literary themes, quotes, and soundscapes
export const ATMOSPHERES_DATA = [
  {
    id: 'dark-academia',
    title: 'Dark Academia',
    motif: '🏛️',
    romanNumeral: 'I',
    curatorSubtitle: 'Gothic Obsession & Intellectual Longing',
    tagline: 'Gothic obsession, classical libraries & intellectual longing.',
    quote: 'I want to live quietly, secluded from the turmoil of people, with good books.',
    quoteAuthor: 'Donna Tartt, The Secret History',
    soundName: 'Cathedral Rain & Grandfather Clock',
    soundPreset: { rain: 0.5, fireplace: 0.0, clock: 0.3 },
    bgImage: '/images/atmospheres/clean_dark_academia.jpg',
    color: '#8D263B',
    accent: '#C6A16B',
    keywords: ['secret history', 'dorian', 'villains', 'babel', 'crime and punishment', 'frankenstein'],
    canonicalWorks: [
      {
        _id: 'canonical-the-secret-history',
        title: 'The Secret History',
        author: 'Donna Tartt',
        publishYear: 1992,
        category: 'Fiction',
        image: '/images/covers/the-secret-history.jpg',
        excerpt: 'An elite Greek tragedy class entangled in an ancient ritual that unravels into murder.',
        curatorBadge: 'Academic Canon',
        readingTime: '9 hrs',
        averageRating: 4.9,
      },
      {
        _id: 'canonical-dorian-gray',
        title: 'The Picture of Dorian Gray',
        author: 'Oscar Wilde',
        publishYear: 1890,
        category: 'Fiction',
        image: '/images/covers/the-picture-of-dorian-gray.jpg',
        excerpt: 'A Faustian portrait of vanity, aesthetic obsession, and moral rot in Victorian London.',
        curatorBadge: 'Gothic Masterpiece',
        readingTime: '4.5 hrs',
        averageRating: 4.8,
      },
      {
        _id: 'canonical-if-we-were-villains',
        title: 'If We Were Villains',
        author: 'M.L. Rio',
        publishYear: 2017,
        category: 'Fiction',
        image: '/images/covers/if-we-were-villains.jpg',
        excerpt: 'Seven young Shakespearean actors at an elite conservatory play their roles too deeply.',
        curatorBadge: 'Tragic Theatre',
        readingTime: '7.5 hrs',
        averageRating: 4.8,
      },
      {
        _id: 'canonical-babel',
        title: 'Babel: An Arcane History',
        author: 'R.F. Kuang',
        publishYear: 2022,
        category: 'Fiction',
        image: '/images/covers/babel.jpg',
        excerpt: 'Oxford’s Royal Institute of Translation, magical silver-working, and the ethics of empire.',
        curatorBadge: 'Linguistic Arcana',
        readingTime: '12 hrs',
        averageRating: 4.9,
      },
      {
        _id: 'canonical-crime-punishment',
        title: 'Crime and Punishment',
        author: 'Fyodor Dostoevsky',
        publishYear: 1866,
        category: 'Classic',
        image: '/images/covers/crime-and-punishment.jpg',
        excerpt: 'The psychological anatomy of guilt, hubris, and redemption in Saint Petersburg.',
        curatorBadge: 'Psychological Core',
        readingTime: '14 hrs',
        averageRating: 4.9,
      },
      {
        _id: 'canonical-frankenstein',
        title: 'Frankenstein',
        author: 'Mary Shelley',
        publishYear: 1818,
        category: 'Gothic',
        image: '/images/covers/frankenstein.jpg',
        excerpt: 'A scientist dares to spark synthetic life, birthing a lonely creature consumed by vengeance.',
        curatorBadge: 'Gothic Origin',
        readingTime: '5 hrs',
        averageRating: 4.8,
      },
    ],
  },
  {
    id: 'mind-bending',
    title: 'Mind-Bending Fiction',
    motif: '🌌',
    romanNumeral: 'II',
    curatorSubtitle: 'Dystopias & Cosmic Frontiers',
    tagline: 'Dystopias, speculative frontiers & cosmic curiosity.',
    quote: 'The mystery of life isn’t a problem to solve, but a reality to experience.',
    quoteAuthor: 'Frank Herbert, Dune',
    soundName: 'Cosmic Rain & Monastic Tone',
    soundPreset: { rain: 0.55, fireplace: 0.0, clock: 0.15 },
    bgImage: '/images/atmospheres/clean_mind_bending.jpg',
    color: '#343A5E',
    accent: '#8AA0DC',
    keywords: ['dune', '1984', 'brave new world', 'fahrenheit', 'klara', 'solitude'],
    canonicalWorks: [
      {
        _id: 'canonical-dune',
        title: 'Dune',
        author: 'Frank Herbert',
        publishYear: 1965,
        category: 'Sci-Fi',
        image: '/images/covers/dune.jpg',
        excerpt: 'Politics, religion, and ecology collide on Arrakis in an unparalleled desert epic.',
        curatorBadge: 'Cosmic Monument',
        readingTime: '14 hrs',
        averageRating: 4.9,
      },
      {
        _id: 'canonical-1984',
        title: '1984',
        author: 'George Orwell',
        publishYear: 1949,
        category: 'Sci-Fi',
        image: '/images/covers/1984.jpg',
        excerpt: 'The chilling portrait of totalitarian surveillance, newspeak, and the loss of truth.',
        curatorBadge: 'Dystopian Benchmark',
        readingTime: '6 hrs',
        averageRating: 4.8,
      },
      {
        _id: 'canonical-brave-new-world',
        title: 'Brave New World',
        author: 'Aldous Huxley',
        publishYear: 1932,
        category: 'Sci-Fi',
        image: '/images/covers/brave-new-world.jpg',
        excerpt: 'A technocratic future that engineered tranquility at the price of human liberty.',
        curatorBadge: 'Prophetic Vision',
        readingTime: '5.5 hrs',
        averageRating: 4.7,
      },
      {
        _id: 'canonical-fahrenheit-451',
        title: 'Fahrenheit 451',
        author: 'Ray Bradbury',
        publishYear: 1953,
        category: 'Sci-Fi',
        image: '/images/covers/fahrenheit-451.jpg',
        excerpt: 'A fireman whose duty is to ignite printed books discovers the insurgent beauty of literature.',
        curatorBadge: 'Literary Rebirth',
        readingTime: '4 hrs',
        averageRating: 4.8,
      },
      {
        _id: 'canonical-klara-and-the-sun',
        title: 'Klara and the Sun',
        author: 'Kazuo Ishiguro',
        publishYear: 2021,
        category: 'Sci-Fi',
        image: '/images/covers/klara-and-the-sun.jpg',
        excerpt: 'An artificial friend with extraordinary observational power contemplates the human heart.',
        curatorBadge: 'Tender Speculation',
        readingTime: '6.5 hrs',
        averageRating: 4.7,
      },
      {
        _id: 'canonical-one-hundred-years',
        title: 'One Hundred Years of Solitude',
        author: 'Gabriel García Márquez',
        publishYear: 1967,
        category: 'Fiction',
        image: '/images/covers/one-hundred-years-of-solitude.jpg',
        excerpt: 'Seven generations of the Buendía family in the mythical town of Macondo.',
        curatorBadge: 'Magical Realism',
        readingTime: '11 hrs',
        averageRating: 4.9,
      },
    ],
  },
  {
    id: 'ideas-startups',
    title: 'Ideas & Startups',
    motif: '📚',
    romanNumeral: 'III',
    curatorSubtitle: 'Business, Creativity & World-Building Ideas',
    tagline: 'Business, creativity & world-building ideas.',
    quote: 'The most contrarian thing of all is not to oppose the crowd but to think for yourself.',
    quoteAuthor: 'Peter Thiel, Zero to One',
    soundName: 'Studio Focus & Mechanical Keyboard',
    soundPreset: { rain: 0.05, fireplace: 0.1, clock: 0.4 },
    bgImage: '/images/atmospheres/clean_ideas_startups.jpg',
    color: '#7A4A28',
    accent: '#D4A373',
    keywords: ['zero to one', 'hard thing', 'startup', 'atomic habits', 'steve jobs', 'thinking, fast', 'good to great'],
    canonicalWorks: [
      {
        _id: 'canonical-steve-jobs',
        title: 'Steve Jobs',
        author: 'Walter Isaacson',
        publishYear: 2011,
        category: 'Biography',
        image: '/images/covers/steve-jobs.jpg',
        excerpt: 'The riveting story of the creative entrepreneur whose passion for perfection revolutionized six industries.',
        curatorBadge: 'World-Builder',
        readingTime: '12 hrs',
        averageRating: 4.9,
      },
      {
        _id: 'canonical-atomic-habits-strat',
        title: 'Atomic Habits',
        author: 'James Clear',
        publishYear: 2018,
        category: 'Non-Fiction',
        image: '/images/covers/atomic-habits.jpg',
        excerpt: 'An evidence-based framework for tiny behavioral changes that compound into massive transformations.',
        curatorBadge: 'System Architecture',
        readingTime: '5 hrs',
        averageRating: 4.9,
      },
      {
        _id: 'canonical-thinking-fast-strat',
        title: 'Thinking, Fast and Slow',
        author: 'Daniel Kahneman',
        publishYear: 2011,
        category: 'Non-Fiction',
        image: '/images/covers/thinking-fast-and-slow.jpg',
        excerpt: 'Nobel laureate Kahneman reveals the dual cognitive systems shaping intuition, biases, and choice.',
        curatorBadge: 'Cognitive Strategy',
        readingTime: '9 hrs',
        averageRating: 4.8,
      },
    ],
  },
  {
    id: 'perspective-shifts',
    title: 'Perspective Shifts',
    motif: '🧭',
    romanNumeral: 'IV',
    curatorSubtitle: 'Philosophy & Radical Empathy',
    tagline: 'Philosophy, radical empathy & human experience.',
    quote: 'You have power over your mind - not outside events. Realize this, and you will find strength.',
    quoteAuthor: 'Marcus Aurelius, Meditations',
    soundName: 'Philosophy Hall & Monastic Tone',
    soundPreset: { rain: 0.25, fireplace: 0.1, clock: 0.35 },
    bgImage: '/images/atmospheres/clean_perspective_shifts.jpg',
    color: '#284E45',
    accent: '#83B59B',
    keywords: ['meditations', 'meaning', 'sapiens', 'mockingbird', 'metamorphosis', 'thinking'],
    canonicalWorks: [
      {
        _id: 'canonical-meditations',
        title: 'Meditations',
        author: 'Marcus Aurelius',
        publishYear: 180,
        category: 'Non-Fiction',
        image: '/images/covers/meditations.jpg',
        excerpt: 'Private journal entries of Rome’s Stoic philosopher-emperor on duty, death, and self-mastery.',
        curatorBadge: 'Stoic Keystone',
        readingTime: '4 hrs',
        averageRating: 4.9,
      },
      {
        _id: 'canonical-mans-search',
        title: "Man's Search for Meaning",
        author: 'Viktor E. Frankl',
        publishYear: 1946,
        category: 'Non-Fiction',
        image: '/images/covers/mans-search-for-meaning.jpg',
        excerpt: 'Psychiatrist Frankl outlines logotherapy and finding enduring purpose amidst adversity.',
        curatorBadge: 'Human Resilience',
        readingTime: '3.5 hrs',
        averageRating: 4.9,
      },
      {
        _id: 'canonical-sapiens',
        title: 'Sapiens: A Brief History of Humankind',
        author: 'Yuval Noah Harari',
        publishYear: 2011,
        category: 'Non-Fiction',
        image: '/images/covers/sapiens.jpg',
        excerpt: 'From cognitive revolution to AI, how an insignificant ape became the ruler of planet Earth.',
        curatorBadge: 'Cosmic Vantage',
        readingTime: '9.5 hrs',
        averageRating: 4.8,
      },
      {
        _id: 'canonical-mockingbird',
        title: 'To Kill a Mockingbird',
        author: 'Harper Lee',
        publishYear: 1960,
        category: 'Fiction',
        image: '/images/covers/to-kill-a-mockingbird.jpg',
        excerpt: 'Scout Finch witnesses conscience and moral courage in the Jim Crow American South.',
        curatorBadge: 'Moral Clarity',
        readingTime: '6 hrs',
        averageRating: 4.9,
      },
      {
        _id: 'canonical-metamorphosis',
        title: 'The Metamorphosis',
        author: 'Franz Kafka',
        publishYear: 1915,
        category: 'Fiction',
        image: '/images/covers/metamorphosis.jpg',
        excerpt: 'Gregor Samsa awakes to find himself transformed into a monstrous insect.',
        curatorBadge: 'Existential Icon',
        readingTime: '2 hrs',
        averageRating: 4.7,
      },
      {
        _id: 'canonical-thinking-fast-slow',
        title: 'Thinking, Fast and Slow',
        author: 'Daniel Kahneman',
        publishYear: 2011,
        category: 'Non-Fiction',
        image: '/images/covers/thinking-fast-and-slow.jpg',
        excerpt: 'Nobel laureate Kahneman reveals the dual cognitive systems shaping intuition and choice.',
        curatorBadge: 'Cognitive Depth',
        readingTime: '9 hrs',
        averageRating: 4.8,
      },
    ],
  },
  {
    id: 'late-night',
    title: 'Late-Night Reads',
    motif: '🕯️',
    romanNumeral: 'V',
    curatorSubtitle: 'Nocturnal Page-Turners & Shadows',
    tagline: 'Page-turners devoured while the world sleeps.',
    quote: 'I like large parties. They’re so intimate. At small parties there isn’t any privacy.',
    quoteAuthor: 'F. Scott Fitzgerald, The Great Gatsby',
    soundName: 'Midnight Hearth & Quiet Raindrop Tap',
    soundPreset: { rain: 0.45, fireplace: 0.4, clock: 0.15 },
    bgImage: '/images/atmospheres/clean_late_night.jpg',
    color: '#4B2544',
    accent: '#B884AA',
    keywords: ['great gatsby', 'shadow of the wind', 'norwegian wood', 'bell jar', 'stoner', 'kafka on the shore'],
    canonicalWorks: [
      {
        _id: 'canonical-great-gatsby',
        title: 'The Great Gatsby',
        author: 'F. Scott Fitzgerald',
        publishYear: 1925,
        category: 'Fiction',
        image: '/images/covers/the-great-gatsby.jpg',
        excerpt: 'The shimmering green light of Long Island Sound, roaring decadence, and doomed idealism.',
        curatorBadge: 'Jazz Age Nocturne',
        readingTime: '3.5 hrs',
        averageRating: 4.8,
      },
      {
        _id: 'canonical-shadow-of-wind',
        title: 'The Shadow of the Wind',
        author: 'Carlos Ruiz Zafón',
        publishYear: 2001,
        category: 'Fiction',
        image: '/images/covers/the-shadow-of-the-wind.jpg',
        excerpt: 'Barcelona, 1945. A boy is introduced to the secret Cemetery of Forgotten Books.',
        curatorBadge: 'Gothic Labyrinth',
        readingTime: '10 hrs',
        averageRating: 4.9,
      },
      {
        _id: 'canonical-norwegian-wood',
        title: 'Norwegian Wood',
        author: 'Haruki Murakami',
        publishYear: 1987,
        category: 'Fiction',
        image: '/images/covers/norwegian-wood.jpg',
        excerpt: 'A nostalgic, atmospheric story of loss, sexuality, and student unrest in 1960s Tokyo.',
        curatorBadge: 'Nocturnal Melancholy',
        readingTime: '7 hrs',
        averageRating: 4.8,
      },
      {
        _id: 'canonical-bell-jar',
        title: 'The Bell Jar',
        author: 'Sylvia Plath',
        publishYear: 1963,
        category: 'Fiction',
        image: '/images/covers/the-bell-jar.jpg',
        excerpt: 'Esther Greenwood navigates New York glamour and the suffocation of personal identity.',
        curatorBadge: 'Lyrical Rawness',
        readingTime: '5.5 hrs',
        averageRating: 4.8,
      },
      {
        _id: 'canonical-stoner',
        title: 'Stoner',
        author: 'John Williams',
        publishYear: 1965,
        category: 'Fiction',
        image: '/images/covers/stoner.jpg',
        excerpt: 'The quiet, deeply moving life of an unassuming academic who finds sanctuary in literature.',
        curatorBadge: 'Quiet Perfection',
        readingTime: '6 hrs',
        averageRating: 4.9,
      },
      {
        _id: 'canonical-kafka-shore',
        title: 'Kafka on the Shore',
        author: 'Haruki Murakami',
        publishYear: 2002,
        category: 'Fiction',
        image: '/images/covers/kafka-on-the-shore.jpg',
        excerpt: 'A teenage runaway and an elderly man who speaks to cats enter a metaphysical realm.',
        curatorBadge: 'Surreal Odyssey',
        readingTime: '11 hrs',
        averageRating: 4.8,
      },
    ],
  },
  {
    id: 'personal-growth',
    title: 'Personal Growth & Craft',
    motif: '🖋️',
    romanNumeral: 'VI',
    curatorSubtitle: 'Systems, Deep Work & Lifelong Mastery',
    tagline: 'Habits, deep focus & clearer thinking.',
    quote: 'You do not rise to the level of your goals. You fall to the level of your systems.',
    quoteAuthor: 'James Clear, Atomic Habits',
    soundName: 'Precision Clockwork & Fountain Pen Scratch',
    soundPreset: { rain: 0.05, fireplace: 0.0, clock: 0.5 },
    bgImage: '/images/atmospheres/clean_personal_growth.jpg',
    color: '#3B362F',
    accent: '#C59A44',
    keywords: ['atomic habits', 'steve jobs', 'educated', 'thinking', 'beyond good and evil', 'alchemist'],
    canonicalWorks: [
      {
        _id: 'canonical-atomic-habits',
        title: 'Atomic Habits',
        author: 'James Clear',
        publishYear: 2018,
        category: 'Non-Fiction',
        image: '/images/covers/atomic-habits.jpg',
        excerpt: 'An evidence-based framework for tiny behavioral changes that compound into massive transformations.',
        curatorBadge: 'System Architecture',
        readingTime: '5 hrs',
        averageRating: 4.9,
      },
      {
        _id: 'canonical-steve-jobs',
        title: 'Steve Jobs',
        author: 'Walter Isaacson',
        publishYear: 2011,
        category: 'Biography',
        image: '/images/covers/steve-jobs.jpg',
        excerpt: 'The unsparing biography of the visionary who revolutionized six technological industries.',
        curatorBadge: 'Creative Genius',
        readingTime: '13 hrs',
        averageRating: 4.8,
      },
      {
        _id: 'canonical-educated',
        title: 'Educated',
        author: 'Tara Westover',
        publishYear: 2018,
        category: 'Memoir',
        image: '/images/covers/educated.jpg',
        excerpt: 'Raised off-grid in rural Idaho, Westover teaches herself mathematics to enter university at 17.',
        curatorBadge: 'Transformational',
        readingTime: '7 hrs',
        averageRating: 4.9,
      },
      {
        _id: 'canonical-thinking-fast-slow-craft',
        title: 'Thinking, Fast and Slow',
        author: 'Daniel Kahneman',
        publishYear: 2011,
        category: 'Non-Fiction',
        image: '/images/covers/thinking-fast-and-slow.jpg',
        excerpt: 'How intuition, biases, and slow deliberative thinking shape every crucial decision.',
        curatorBadge: 'Mental Models',
        readingTime: '9 hrs',
        averageRating: 4.8,
      },
      {
        _id: 'canonical-beyond-good-evil',
        title: 'Beyond Good and Evil',
        author: 'Friedrich Nietzsche',
        publishYear: 1886,
        category: 'Philosophy',
        image: '/images/covers/beyond-good-and-evil.jpg',
        excerpt: 'A scathing philosophical critique of moral dogmatism and the celebration of independent thought.',
        curatorBadge: 'Philosophic Flame',
        readingTime: '6 hrs',
        averageRating: 4.7,
      },
      {
        _id: 'canonical-the-stranger',
        title: 'The Stranger',
        author: 'Albert Camus',
        publishYear: 1942,
        category: 'Philosophy',
        image: '/images/covers/the-stranger.jpg',
        excerpt: 'Through the absurd story of Meursault, Camus explores honesty, alienation, and existence.',
        curatorBadge: 'Absurdist Pillar',
        readingTime: '3 hrs',
        averageRating: 4.8,
      },
    ],
  },
];

const AtmosphereDrawer = ({ isOpen, onClose }) => {
  const [selectedAtmosphereId, setSelectedAtmosphereId] = useState('dark-academia');
  const [liveBooks, setLiveBooks] = useState([]);
  const [loadingBooks, setLoadingBooks] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);

  const { toggleBook, isBookSaved, count: shelfCount, setIsDrawerOpen: openShelfDrawer } = useContext(ReadingListContext);
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const location = useLocation();

  // Load books once when drawer is opened
  useEffect(() => {
    if (isOpen && liveBooks.length === 0) {
      setLoadingBooks(true);
      bookService
        .getAll({ limit: 100 })
        .then((res) => {
          setLiveBooks(res.data?.data || []);
        })
        .catch((err) => {
          console.warn('[AtmosphereDrawer] Could not fetch live books:', err);
        })
        .finally(() => {
          setLoadingBooks(false);
        });
    }
  }, [isOpen, liveBooks.length]);

  // Handle ESC key listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Stop ambient sound if drawer closes
  const handleClose = () => {
    if (isAudioPlaying) {
      ambientAudio.stop();
      setIsAudioPlaying(false);
    }
    onClose();
  };

  const currentAtmosphere =
    ATMOSPHERES_DATA.find((a) => a.id === selectedAtmosphereId) || ATMOSPHERES_DATA[0];

  // Toggle procedural soundscape for current atmosphere
  const toggleAtmosphereAudio = () => {
    playWaxSealCrack();
    if (isAudioPlaying) {
      ambientAudio.stop();
      setIsAudioPlaying(false);
      enqueueSnackbar('Soundscape paused', { variant: 'default', autoHideDuration: 1800 });
    } else {
      const preset = currentAtmosphere.soundPreset;
      ambientAudio.setVolume('rain', preset.rain);
      ambientAudio.setVolume('fireplace', preset.fireplace);
      ambientAudio.setVolume('clock', preset.clock);
      ambientAudio.start();
      setIsAudioPlaying(true);
      enqueueSnackbar(`🎧 Playing ${currentAtmosphere.soundName}`, {
        variant: 'info',
        autoHideDuration: 2500,
      });
    }
  };

  // Switch active atmosphere tab
  const handleSelectAtmosphere = (id) => {
    playPaperUnwrap();
    setSelectedAtmosphereId(id);

    // If audio is already active, seamlessly retune the mix to the new atmosphere
    if (isAudioPlaying) {
      const targetAtmosphere = ATMOSPHERES_DATA.find((a) => a.id === id);
      if (targetAtmosphere) {
        const preset = targetAtmosphere.soundPreset;
        ambientAudio.setVolume('rain', preset.rain);
        ambientAudio.setVolume('fireplace', preset.fireplace);
        ambientAudio.setVolume('clock', preset.clock);
        enqueueSnackbar(`🎧 Retuned to ${targetAtmosphere.soundName}`, {
          variant: 'info',
          autoHideDuration: 2200,
        });
      }
    }
  };

  // Compile books for the active atmosphere, prioritizing canonical classics with 100% verified local covers
  const getAtmosphereBooks = () => {
    const canonical = currentAtmosphere.canonicalWorks || [];
    const keywords = currentAtmosphere.keywords || [];

    // Filter matching books from DB by keyword
    const matchedFromDb = liveBooks.filter((book) => {
      const text = `${book.title || ''} ${book.description || ''}`.toLowerCase();
      return keywords.some((kw) => text.includes(kw));
    });

    // Start with the curated canonical list, then attach any unique database matches
    const combined = [...canonical];
    for (const dbBook of matchedFromDb) {
      const titleLower = dbBook.title?.toLowerCase().trim();
      const alreadyPresent = combined.some((b) => b.title?.toLowerCase().trim() === titleLower);
      if (!alreadyPresent) {
        const resolvedCover = getBookCoverUrl(dbBook.image, dbBook.title, dbBook.isbn);
        combined.push({
          ...dbBook,
          image: resolvedCover || dbBook.image,
          excerpt: dbBook.description ? `${dbBook.description.slice(0, 100)}...` : 'Curated sanctuary edition.',
          curatorBadge: dbBook.category || 'Curated Work',
          averageRating: dbBook.rating || 4.8,
        });
      }
    }
    return combined.slice(0, 6);
  };

  const booksToDisplay = getAtmosphereBooks();

  // Handle Add to Shelf action
  const handleToggleShelf = (book) => {
    playPaperUnwrap();
    const coverToSave = getBookCoverUrl(book.image, book.title, book.isbn) || book.image;

    toggleBook({
      _id: book._id,
      title: book.title,
      author: book.author,
      publishYear: book.publishYear,
      category: book.category,
      image: coverToSave,
      averageRating: book.averageRating || 5,
    });

    const isNowSaved = !isBookSaved(book._id);
    if (isNowSaved) {
      playWaxSealCrack();
      enqueueSnackbar(`📖 Added "${book.title}" to your sanctuary shelf!`, {
        variant: 'success',
        autoHideDuration: 2500,
      });
    } else {
      enqueueSnackbar(`Removed "${book.title}" from your shelf`, {
        variant: 'default',
        autoHideDuration: 2000,
      });
    }
  };

  // Navigate to Discover filtered by this atmosphere
  const handleFilterDiscover = () => {
    handleClose();
    if (location.pathname === '/') {
      const el = document.getElementById('curated-collections');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      navigate('/?scrollTo=curated-collections');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="atmosphere-drawer-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[#140E0A]/55 backdrop-blur-sm transition-opacity duration-300"
        onClick={handleClose}
      />

      {/* Drawer Shell */}
      <div className="fixed inset-y-0 right-0 max-w-full flex">
        <div className="w-screen max-w-[600px] sm:max-w-[660px] bg-[#FAF6EE] border-l border-[#E2D4C0] shadow-[-24px_0_64px_rgba(20,14,10,0.28)] flex flex-col relative overflow-hidden text-[#2A1E17] animate-drawer-in">
          {/* Sleek Top Masthead */}
          <header className="px-6 pt-5 pb-3.5 bg-[#FFFDF9]/90 backdrop-blur-md border-b border-[#E8DEC8] flex-shrink-0">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#8D263B] font-bold block mb-1">
                  ✦ Curated Moodboards
                </span>
                <h2
                  id="atmosphere-drawer-title"
                  className="font-serif text-2xl font-bold text-[#2A1E17] tracking-tight leading-none"
                >
                  Curated Atmospheres
                </h2>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close collections drawer"
                className="w-8 h-8 rounded-full bg-[#F5EDE1] hover:bg-[#8D263B] text-[#6E5F53] hover:text-white border border-[#E2D4C0] flex items-center justify-center transition-all duration-200 cursor-pointer flex-shrink-0"
              >
                <PiXBold className="text-xs" />
              </button>
            </div>

            {/* Single-Row Scrollable Atmosphere Pills */}
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pt-3.5 pb-0.5">
              {ATMOSPHERES_DATA.map((atm) => {
                const isActive = atm.id === selectedAtmosphereId;
                return (
                  <button
                    key={atm.id}
                    type="button"
                    onClick={() => handleSelectAtmosphere(atm.id)}
                    className={`h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap flex items-center gap-1.5 flex-shrink-0 transition-all duration-200 cursor-pointer border ${
                      isActive
                        ? 'bg-[#8D263B] text-[#FFFDF9] border-[#8D263B] shadow-xs'
                        : 'bg-[#FAF6EE] text-[#5C4A42] border-[#E2D4C0] hover:border-[#8D263B]/40 hover:text-[#8D263B]'
                    }`}
                  >
                    <span className="text-xs leading-none">{atm.motif}</span>
                    <span>{atm.title}</span>
                  </button>
                );
              })}
            </div>
          </header>

          {/* Scrollable Editorial Body */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {/* 1. Clean Photo Banner (No clutter inside photo) */}
            <div className="relative rounded-3xl overflow-hidden h-[196px] border border-[#E2D4C0] shadow-sm group">
              <img
                src={currentAtmosphere.bgImage}
                alt={currentAtmosphere.title}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#140D09]/92 via-[#140D09]/40 to-black/15 pointer-events-none" />

              {/* Top Pills */}
              <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/15 text-[10px] font-mono uppercase tracking-[0.18em] text-[#F5DEC0] font-semibold">
                  {currentAtmosphere.motif} Vol. {currentAtmosphere.romanNumeral}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/15 text-[10px] font-mono text-white/90">
                  {booksToDisplay.length} curated works
                </span>
              </div>

              {/* Bottom Title & Tagline */}
              <div className="absolute bottom-4 left-5 right-5">
                <h3 className="font-serif text-2xl sm:text-[28px] font-bold text-white leading-tight drop-shadow-sm">
                  {currentAtmosphere.title}
                </h3>
                <p className="text-xs text-stone-200/95 font-serif italic mt-0.5 line-clamp-1">
                  {currentAtmosphere.tagline}
                </p>
              </div>
            </div>

            {/* 2. Warm Editorial Quote + Soundscape Bar */}
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5D7C2] p-4 space-y-3 shadow-2xs">
              <div className="flex items-start gap-2.5">
                <span className="font-serif text-2xl text-[#8D263B]/60 leading-none select-none mt-0.5">
                  &ldquo;
                </span>
                <div className="flex-1">
                  <p className="font-serif italic text-[13px] text-[#30231F] leading-relaxed">
                    {currentAtmosphere.quote}
                  </p>
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#8C7A6B] mt-1.5">
                    &mdash; {currentAtmosphere.quoteAuthor}
                  </p>
                </div>
              </div>

              {/* Ambient Soundscape Bar */}
              <div className="pt-3 border-t border-[#EFE5D6] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${
                      isAudioPlaying
                        ? 'bg-[#8D263B] text-white'
                        : 'bg-[#F3EBDD] text-[#8D263B]'
                    }`}
                  >
                    <PiSpeakerHighBold className="text-sm" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-serif font-semibold text-[#2A1E17] truncate">
                        {currentAtmosphere.soundName}
                      </span>
                      {isAudioPlaying && (
                        <span className="flex items-center gap-0.5" aria-hidden="true">
                          <span className="w-1 h-2.5 bg-[#8D263B] rounded-full animate-pulse" />
                          <span className="w-1 h-3.5 bg-[#8D263B] rounded-full animate-pulse [animation-delay:150ms]" />
                          <span className="w-1 h-2 bg-[#8D263B] rounded-full animate-pulse [animation-delay:300ms]" />
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-[#7A6C60] block">
                      {isAudioPlaying ? 'Ambient soundscape playing' : 'Ambient reading soundscape'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={toggleAtmosphereAudio}
                  className={`h-8 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer flex-shrink-0 ${
                    isAudioPlaying
                      ? 'bg-[#8D263B] text-white shadow-xs'
                      : 'bg-[#F3EBDD] hover:bg-[#EAE0D2] text-[#2A1E17] border border-[#DFCBB5]'
                  }`}
                >
                  {isAudioPlaying ? (
                    <>
                      <PiPauseBold className="text-[11px]" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <PiPlayBold className="text-[11px] text-[#8D263B]" />
                      <span>Play Vibe</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* 3. Anthology Selections Grid */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <PiBooksBold className="text-sm text-[#8D263B]" />
                  <h4 className="font-serif text-base font-bold text-[#2A1E17]">
                    Anthology Selections
                  </h4>
                  <span className="text-[11px] font-mono text-[#8C7A6B]">
                    ({booksToDisplay.length})
                  </span>
                </div>
                <span className="text-[10.5px] text-[#8C7A6B] font-mono">
                  Save directly to shelf
                </span>
              </div>

              {loadingBooks ? (
                <div className="py-10 text-center text-xs text-[#7A6C60] font-serif italic">
                  Fetching atmospheric volumes...
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {booksToDisplay.map((book) => {
                    const isSaved = isBookSaved(book._id);
                    const coverUrl =
                      getBookCoverUrl(book.image, book.title, book.isbn) ||
                      '/images/covers/the-picture-of-dorian-gray.jpg';

                    return (
                      <div
                        key={book._id || book.title}
                        className="p-3.5 rounded-2xl bg-[#FFFDF9] border border-[#E5D7C2] hover:border-[#C6A16B] hover:shadow-[0_10px_24px_rgba(48,35,31,0.09)] transition-all duration-200 flex flex-col justify-between group/book"
                      >
                        <div className="flex gap-3">
                          <div className="w-14 h-20 rounded-xl overflow-hidden flex-shrink-0 bg-[#E8DDD0] shadow-xs">
                            <img
                              src={coverUrl}
                              alt={book.title}
                              className="w-full h-full object-cover transition-transform duration-300 group-hover/book:scale-105"
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = '/images/covers/the-picture-of-dorian-gray.jpg';
                              }}
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            {book.curatorBadge && (
                              <span className="text-[9px] uppercase font-mono px-2 py-0.5 rounded-full bg-[#F8E2DF] text-[#8D263B] font-semibold inline-block mb-1">
                                {book.curatorBadge}
                              </span>
                            )}
                            <h5
                              className="font-serif text-[14.5px] font-bold text-[#2A1E17] group-hover/book:text-[#8D263B] transition-colors leading-snug line-clamp-2"
                              title={book.title}
                            >
                              {book.title}
                            </h5>
                            <p className="text-[11.5px] text-[#6E5F53] truncate mt-0.5">
                              {book.author}
                            </p>
                            <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#9B8C7E] mt-1">
                              <span>{book.publishYear || 'Classic'}</span>
                              <span>&bull;</span>
                              <span>{book.readingTime || book.category || 'Literary'}</span>
                            </div>
                          </div>
                        </div>

                        {book.excerpt && (
                          <p className="text-[11px] font-serif italic text-[#5C4A42] leading-relaxed line-clamp-2 mt-2.5 pl-2.5 border-l-2 border-[#E2D4C0]">
                            &ldquo;{book.excerpt}&rdquo;
                          </p>
                        )}

                        <div className="pt-2.5 mt-3 border-t border-[#F0E6D8] flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-mono text-[#6E5F53] flex items-center gap-1 font-semibold">
                            <PiStarFill className="text-[#C6A16B] text-[11px]" />
                            <span>{book.averageRating || '4.8'}</span>
                          </span>

                          <button
                            type="button"
                            onClick={() => handleToggleShelf(book)}
                            className={`h-7 px-3 rounded-full text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                              isSaved
                                ? 'bg-[#F3EBDD] text-[#8D263B] border border-[#C6A16B]'
                                : 'bg-[#8D263B] hover:bg-[#6E1929] text-white shadow-2xs'
                            }`}
                          >
                            {isSaved ? (
                              <>
                                <PiCheckBold className="text-[10px]" />
                                <span>Saved</span>
                              </>
                            ) : (
                              <>
                                <PiPlusBold className="text-[10px]" />
                                <span>Add to Shelf</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Subtle Curator Note */}
            <div className="p-3.5 rounded-2xl bg-[#F3EBDD]/70 border border-[#E5D7C2] flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-[#FFFDF9] text-[#8D263B] flex items-center justify-center flex-shrink-0 border border-[#E5D7C2]">
                <PiFeatherBold className="text-sm" />
              </div>
              <p className="text-[11.5px] text-[#5C4A42] font-serif leading-snug">
                Pair the ambient soundscape with 2–3 saved volumes from this anthology for an uninterrupted evening read.
              </p>
            </div>
          </div>

          {/* Sticky Editorial Footer */}
          <footer className="px-6 py-3.5 bg-[#FFFDF9] border-t border-[#E8DEC8] flex items-center justify-between gap-3 flex-shrink-0">
            <button
              type="button"
              onClick={handleFilterDiscover}
              className="text-xs font-semibold text-[#8D263B] hover:text-[#6E1929] flex items-center gap-1.5 cursor-pointer py-1 group/btn"
            >
              <PiCompassBold className="text-sm text-[#C6A16B] group-hover/btn:rotate-45 transition-transform duration-300" />
              <span>Filter Discover by Mood</span>
              <PiArrowRightBold className="text-[10px] group-hover/btn:translate-x-1 transition-transform" />
            </button>

            <button
              type="button"
              onClick={() => {
                handleClose();
                openShelfDrawer(true);
              }}
              className="h-9 px-4 rounded-full bg-[#8D263B] hover:bg-[#6E1929] text-[#FFFDF9] text-xs font-semibold flex items-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <PiBookmarkSimpleBold className="text-xs text-[#E8C28A]" />
              <span>View My Shelf ({shelfCount})</span>
            </button>
          </footer>
        </div>
      </div>
    </div>
  );
};

export default AtmosphereDrawer;
