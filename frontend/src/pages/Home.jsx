import React, { useEffect, useState, useContext, useMemo, useRef, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/layout/Footer';
import BooksTable from '../components/home/BooksTable';
import BooksMasonry from '../components/home/BooksMasonry';
import BookSpineShelf from '../components/home/BookSpineShelf';
import CuratedCollectionTiles, { COLLECTIONS_DATA } from '../components/home/CuratedCollectionTiles';
import BlindDateBanner from '../components/home/BlindDateBanner';
import BlindDateModal from '../components/home/BlindDateModal';
import { Link, useLocation } from 'react-router-dom';
import {
  PiMagnifyingGlassBold,
  PiListBulletsBold,
  PiSquaresFourBold,
  PiBooksBold,
  PiFunnelBold,
  PiSortAscendingBold,
  PiBookmarkSimpleFill,
  PiXBold,
  PiArrowRightBold,
  PiCheckBold,
  PiCaretDownBold,
  PiFeatherBold,
  PiSparkleBold,
  PiPauseBold,
  PiPlayBold,
} from 'react-icons/pi';
import { AuthContext } from '../context/AuthContext';
import { ReadingListContext } from '../context/ReadingListContext';
import { bookService } from '../services/api';
import { useLiveStream, runViewTransition } from '../utils/liveEvents';

const EDITORIAL_ISSUES = [
  {
    issue: 'Issue No. 24',
    titlePrefix: 'Fall into',
    titleAccent: 'another world.',
    subtitle: 'Stories to cherish. Ideas to collect. Worlds to get lost in.',
    image: '/images/clean_hero_window.jpg',
    tagline: 'A curated universe of books, ideas & quieter days.',
  },
  {
    issue: 'Issue No. 23',
    titlePrefix: 'In the quiet of',
    titleAccent: 'the midnight hour.',
    subtitle: 'Gothic obsession, celestial wonders, and pages read past 2 AM.',
    image: '/images/hero_issue_23_midnight.jpg',
    tagline: 'Intellectual passion, mystery & candlelit soliloquies.',
  },
  {
    issue: 'Issue No. 22',
    titlePrefix: 'Ideas that shift',
    titleAccent: 'your perspective.',
    subtitle: 'Timeless philosophy, human experience, and mountain horizons.',
    image: '/images/hero_issue_22_philosophy.jpg',
    tagline: 'Clearer thinking, deep clarity & expansive views.',
  },
  {
    issue: 'Issue No. 21',
    titlePrefix: 'Quiet rituals &',
    titleAccent: 'the craftsman’s desk.',
    subtitle: 'Habits, deliberate focus, and timeless volumes bound in cloth.',
    image: '/images/hero_issue_21_craft.jpg',
    tagline: 'Refinement, tactile craft & intentional days.',
  },
];

const GENRE_OPTIONS = [
  'All',
  'Fiction',
  'Non-Fiction',
  'Sci-Fi',
  'Biography',
  'Technology',
  'Philosophy',
  'Classic',
];

const SORT_OPTIONS = [
  { value: 'createdAt', label: 'Recently Added' },
  { value: 'rating-desc', label: 'Highest Rated' },
  { value: 'title-asc', label: 'Title (A–Z)' },
  { value: 'title-desc', label: 'Title (Z–A)' },
  { value: 'year-newest', label: 'Year (Newest)' },
  { value: 'year-oldest', label: 'Year (Oldest)' },
];

const Home = () => {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showType, setShowType] = useState('masonry'); // 'masonry' | 'shelf' | 'table'
  const [mainTab, setMainTab] = useState('discover'); // 'discover' | 'shelf'
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedMood, setSelectedMood] = useState(null);
  const [sortBy, setSortBy] = useState('createdAt');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalBooks, setTotalBooks] = useState(0);
  const [issueIndex, setIssueIndex] = useState(0);
  const [isHeroHoverPaused, setIsHeroHoverPaused] = useState(false);
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);
  const [genreOpen, setGenreOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [aiSearchMode, setAiSearchMode] = useState(false);
  const [aiResults, setAiResults] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [showBlindDate, setShowBlindDate] = useState(false);

  const location = useLocation();
  const isInitialMount = useRef(true);

  const { readingList, count: savedCount } = useContext(ReadingListContext);

  const limit = 24;

  // Live debounced search when typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      if (!isInitialMount.current) {
        setPage(1);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = () => {
      setGenreOpen(false);
      setSortOpen(false);
    };
    if (genreOpen || sortOpen) {
      window.addEventListener('click', handleClickOutside);
    }
    return () => window.removeEventListener('click', handleClickOutside);
  }, [genreOpen, sortOpen]);

  // Scroll listener for floating back-to-top button
  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 350);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Automatically advance hero editorial issue every 5 seconds unless paused
  useEffect(() => {
    if (isHeroHoverPaused || isCarouselPaused) return;
    const interval = setInterval(() => {
      setIssueIndex((prev) => (prev + 1) % EDITORIAL_ISSUES.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [isHeroHoverPaused, isCarouselPaused]);

  // Handle URL hash (#curated-collections) & ?mood= query parameter
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const moodParam = params.get('mood');
    if (moodParam) {
      const matched = COLLECTIONS_DATA.find((c) => c.id === moodParam);
      if (matched) {
        setSelectedMood(matched);
        setCategory(matched.fallbackCategory);
        setMainTab('discover');
        setPage(1);
        setTimeout(() => {
          document.getElementById('discovery-catalog')?.scrollIntoView({ behavior: 'smooth' });
        }, 180);
      }
    } else if (
      location.hash === '#curated-collections' ||
      location.search.includes('curated-collections')
    ) {
      setTimeout(() => {
        document.getElementById('curated-collections')?.scrollIntoView({ behavior: 'smooth' });
      }, 200);
    }
  }, [location]);

  const fetchBooks = useCallback(
    (silent = false) => {
      if (!silent) setLoading(true);
      const params = {
        page,
        limit,
        sortBy,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (category && category !== 'All') params.category = category;

      bookService
        .getAll(params)
        .then((response) => {
          setBooks(response.data.data || []);
          setTotalPages(response.data.totalPages || 1);
          setTotalBooks(response.data.count || 0);
          setLoading(false);
          isInitialMount.current = false;
        })
        .catch((error) => {
          console.error('Error fetching books:', error);
          setLoading(false);
        });
    },
    [page, limit, sortBy, debouncedSearch, category]
  );

  useEffect(() => {
    fetchBooks(false);
  }, [fetchBooks]);

  // Real-time SSE updates: catalog additions, edits, deletions & new reviews refresh live
  useLiveStream({
    'book:created': () => fetchBooks(true),
    'book:updated': () => fetchBooks(true),
    'book:deleted': () => fetchBooks(true),
    'review:added': () => fetchBooks(true),
    'review:updated': () => fetchBooks(true),
    'review:deleted': () => fetchBooks(true),
  });

  const runAiSearch = async (queryText) => {
    const q = (queryText ?? searchQuery).trim();
    if (!q) return;
    setAiLoading(true);
    setSelectedMood(null);
    try {
      const res = await bookService.aiSearch(q, 8);
      runViewTransition(() => {
        setAiResults(res.data);
      });
    } catch (err) {
      console.error('AI search error:', err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleSearch = (e) => {
    if (e.key === 'Enter') {
      if (aiSearchMode || searchQuery.trim().split(/\s+/).length >= 3) {
        runAiSearch(searchQuery);
        return;
      }
      setAiResults(null);
      setPage(1);
      setSelectedMood(null);
      setDebouncedSearch(searchQuery.trim());
    }
  };

  const handleClearSearch = () => {
    runViewTransition(() => {
      setSearchQuery('');
      setDebouncedSearch('');
      setAiResults(null);
      setPage(1);
      setSelectedMood(null);
    });
  };

  const handleMoodSelect = (mood) => {
    runViewTransition(() => {
      setAiResults(null);
      setMainTab('discover');
      if (selectedMood?.id === mood.id) {
        setSelectedMood(null);
        setCategory('All');
      } else {
        setSelectedMood(mood);
        setCategory(mood.fallbackCategory);
        setPage(1);
      }
    });
  };

  const clearAllFilters = () => {
    runViewTransition(() => {
      setSearchQuery('');
      setDebouncedSearch('');
      setAiResults(null);
      setAiSearchMode(false);
      setCategory('All');
      setSelectedMood(null);
      setMainTab('discover');
      setPage(1);
    });
  };

  const aiMatchMap = useMemo(() => {
    if (!aiResults?.results?.length) return null;
    const map = new Map();
    aiResults.results.forEach((r) => {
      if (r.book?._id) {
        map.set(r.book._id, { aiReason: r.aiReason, matchScore: r.matchScore });
      }
    });
    return map;
  }, [aiResults]);

  const displayedBooks = useMemo(() => {
    if (mainTab === 'shelf') {
      return readingList;
    }

    if (aiResults?.results?.length > 0) {
      return aiResults.results.map((r) => r.book);
    }

    if (!selectedMood) {
      return books;
    }

    const keywords = selectedMood.keywords;
    const moodMatches = books.filter((b) => {
      const text = `${b.title} ${b.description || ''}`.toLowerCase();
      return keywords.some((kw) => text.includes(kw));
    });

    return moodMatches.length > 0 ? moodMatches : books;
  }, [books, selectedMood, mainTab, readingList, aiResults]);

  return (
    <div className="min-h-screen flex flex-col bg-transparent transition-colors duration-300 relative overflow-x-hidden">
      <Navbar totalBooks={totalBooks} />

      <main className="flex-1 max-w-[1480px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 relative z-10">
        {/* Seamlessly Integrated Editorial Masthead Banner */}
        <header
          onMouseEnter={() => setIsHeroHoverPaused(true)}
          onMouseLeave={() => setIsHeroHoverPaused(false)}
          className="mb-4 rounded-2xl sm:rounded-3xl border border-[#DFCBB5] overflow-hidden shadow-[0_12px_36px_rgba(40,25,15,0.08)] relative group bg-[#FAF5EE]"
        >
          {/* Right Window Scene */}
          <div className="absolute inset-y-0 right-0 w-full sm:w-[50%] md:w-[48%] lg:w-[46%] overflow-hidden pointer-events-none select-none">
            <img
              key={EDITORIAL_ISSUES[issueIndex].image}
              src={EDITORIAL_ISSUES[issueIndex].image}
              alt={EDITORIAL_ISSUES[issueIndex].titlePrefix}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/images/clean_hero_window.jpg';
              }}
              className="hero-parallax-img w-full h-full object-cover object-left-top opacity-95 group-hover:scale-102 transition-all duration-700 animate-fade-in"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#FAF5EE] via-[#FAF5EE]/30 to-transparent pointer-events-none" />

            <svg
              className="absolute inset-y-0 left-0 h-full w-6 text-[#FAF5EE] fill-current pointer-events-none hidden sm:block"
              preserveAspectRatio="none"
              viewBox="0 0 20 100"
              aria-hidden="true"
            >
              <path d="M0 0 C 7 12, 3 24, 8 36 C 14 48, 4 60, 9 72 C 15 84, 6 92, 10 100 L 0 100 Z" />
            </svg>
          </div>

          {/* Left Content Column */}
          <div className="relative z-10 p-6 sm:p-8 lg:py-7 lg:px-10 max-w-xl xl:max-w-2xl min-h-[220px] sm:min-h-[235px] lg:min-h-[245px] flex flex-col justify-center">
            <div className="flex items-center gap-2 mb-2 sm:mb-2.5">
              <span className="h-[1px] w-6 bg-[#C6A16B]" />
              <span className="text-[9px] sm:text-[10px] font-mono font-semibold uppercase tracking-[0.24em] text-[#8D263B]">
                Digital Reading Journal &bull; {EDITORIAL_ISSUES[issueIndex].issue}
              </span>
            </div>

            <h1
              key={`title-${issueIndex}`}
              className="font-serif text-2xl sm:text-3xl lg:text-[34px] xl:text-[38px] font-bold text-[#2A1E17] tracking-tight leading-[1.15] mb-2 animate-fade-in"
            >
              {EDITORIAL_ISSUES[issueIndex].titlePrefix}{' '}
              <span className="italic font-normal text-[#8D263B]">
                {EDITORIAL_ISSUES[issueIndex].titleAccent}
              </span>
            </h1>

            <p
              key={`sub-${issueIndex}`}
              className="text-xs sm:text-[12.5px] text-[#7A6C60] font-serif italic mt-0 mb-4 sm:mb-5 leading-relaxed max-w-lg animate-fade-in line-clamp-2"
            >
              {EDITORIAL_ISSUES[issueIndex].subtitle}
            </p>

            <div className="flex items-center gap-4 sm:gap-5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('discovery-catalog');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="foil-sheen anim-spring-press group relative inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-2.5 rounded-full bg-gradient-to-r from-[#7D1D2D] to-[#6B1829] hover:from-[#8D263B] hover:to-[#7B1D30] text-[#FFFDF9] font-serif text-xs sm:text-[13px] font-medium tracking-wide shadow-[0_4px_12px_rgba(125,29,45,0.3)] hover:shadow-[0_6px_16px_rgba(125,29,45,0.4)] transition-all duration-200 cursor-pointer"
              >
                <span>Start Exploring</span>
                <PiArrowRightBold className="text-xs transition-transform duration-200 group-hover:translate-x-1" />
              </button>

              <div className="hidden sm:flex items-center gap-3 pl-1">
                <span className="h-5 w-[1px] bg-[#DFCBB5]" aria-hidden="true" />
                <span className="text-[9.5px] sm:text-[10px] font-mono text-[#7A6C60] uppercase tracking-wider max-w-[240px] leading-relaxed truncate">
                  {EDITORIAL_ISSUES[issueIndex].tagline}
                </span>
              </div>
            </div>
          </div>

          {/* Crimson Wax Seal */}
          <button
            type="button"
            onClick={() => setShowBlindDate(true)}
            className="hidden md:block absolute bottom-5 sm:bottom-7 left-[50%] lg:left-[52%] -translate-x-1/2 z-20 pointer-events-auto select-none group/seal cursor-pointer"
            title="Open Blind Date Mystery Volume"
            aria-label="Open Blind Date Mystery Volume"
          >
            <img
              src="/images/clean_wax_seal.png"
              alt="PageTurner Crimson Wax Seal"
              className="w-11 h-11 sm:w-12 sm:h-12 object-contain drop-shadow-[0_4px_12px_rgba(40,10,15,0.4)] transition-all duration-300 group-hover/seal:scale-110 group-hover/seal:rotate-6 group-hover/seal:drop-shadow-[0_8px_20px_rgba(141,38,59,0.5)]"
            />
          </button>
        </header>

        {/* Interactive Carousel Pagination Dots + Accessible Pause/Play Control (WCAG 2.2.2) */}
        <div
          onMouseEnter={() => setIsHeroHoverPaused(true)}
          onMouseLeave={() => setIsHeroHoverPaused(false)}
          className="flex items-center justify-center gap-2.5 mt-2 mb-8"
          aria-label="Select Editorial Issue"
        >
          {EDITORIAL_ISSUES.map((iss, idx) => (
            <button
              key={iss.issue}
              type="button"
              onClick={() => setIssueIndex(idx)}
              title={`Switch to ${iss.issue}: ${iss.titlePrefix} ${iss.titleAccent}`}
              className={`transition-all duration-500 ease-out cursor-pointer ${
                issueIndex === idx
                  ? 'w-7 h-2.5 rounded-full bg-[#3B2219] shadow-xs ring-2 ring-[#C6A16B]/30'
                  : 'w-2.5 h-2.5 rounded-full border border-[#8C7667] bg-transparent hover:bg-[#8C7667]/40'
              }`}
              aria-label={iss.issue}
            />
          ))}

          <button
            type="button"
            onClick={() => setIsCarouselPaused((p) => !p)}
            aria-label={isCarouselPaused ? 'Play editorial issue rotation' : 'Pause editorial issue rotation'}
            title={isCarouselPaused ? 'Resume rotation' : 'Pause rotation'}
            className="ml-2 w-6 h-6 rounded-full border border-[#DFCBB5] bg-[#FFFDFA] hover:border-[#8D263B] text-[#5C4F46] hover:text-[#8D263B] flex items-center justify-center text-[10px] transition-colors cursor-pointer"
          >
            {isCarouselPaused ? <PiPlayBold /> : <PiPauseBold />}
          </button>
        </div>

        {/* Curated Atmospheric Collections */}
        <CuratedCollectionTiles
          selectedMood={selectedMood}
          onSelectMood={handleMoodSelect}
          onClearMood={() => {
            runViewTransition(() => {
              setSelectedMood(null);
              setCategory('All');
            });
          }}
          totalBooks={totalBooks}
        />

        {/* Blind Date with a Book Spotlight Invitation Banner */}
        <BlindDateBanner books={books} />

        {/* Pinterest-Style Sticky Discovery Filter & Search Ribbon */}
        <section
          id="discovery-catalog"
          className="mb-6 scroll-mt-24 scroll-reveal-section sticky top-[76px] z-30 bg-[#F7F3EC]/94 backdrop-blur-md py-3 px-3 sm:px-4 rounded-2xl border border-[#E8DED1]/80 shadow-[0_6px_24px_rgba(48,42,39,0.05)] transition-all space-y-3"
        >
          {/* Row 1: Primary Tabs + Spacious Search + Sort + Layout Switcher */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Left Cluster: All Stories / My Shelf */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => runViewTransition(() => setMainTab('discover'))}
                className={`h-9 px-4 rounded-full text-xs sm:text-[13px] font-medium transition-all duration-150 cute-pill-hover cursor-pointer flex-shrink-0 ${
                  mainTab === 'discover'
                    ? 'bg-[#302A27] text-[#FFFDFA] shadow-subtle'
                    : 'bg-[#FFFDFA] text-[#302A27] hover:text-[#8D263B] border border-[#E8DED1]'
                }`}
              >
                All Stories
              </button>

              <button
                type="button"
                onClick={() => runViewTransition(() => setMainTab('shelf'))}
                className={`group h-9 px-4 rounded-full text-xs sm:text-[13px] font-medium transition-all duration-150 flex items-center gap-1.5 cute-pill-hover cursor-pointer flex-shrink-0 ${
                  mainTab === 'shelf'
                    ? 'bg-[#8D263B] text-[#FFFDFA] shadow-subtle'
                    : 'bg-[#FFFDFA] text-[#302A27] hover:text-[#8D263B] border border-[#E8DED1]'
                }`}
              >
                <PiBookmarkSimpleFill
                  className={`${
                    mainTab === 'shelf' ? 'text-[#C6A16B]' : 'text-[#8D263B]'
                  } text-xs`}
                />
                <span>My Shelf</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-semibold leading-none ${
                    mainTab === 'shelf'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#F0E9DE] text-[#8D263B]'
                  }`}
                >
                  {savedCount}
                </span>
              </button>
            </div>

            {/* Right Cluster: Spacious Search + Genre Menu + Sort + View Switcher */}
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <div className="relative flex-1 min-w-[210px] sm:w-72 lg:w-80 sm:flex-none group/search">
                <PiMagnifyingGlassBold className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#81766D] group-focus-within/search:text-[#8D263B] text-xs pointer-events-none transition-colors" />
                <input
                  type="text"
                  placeholder={
                    aiSearchMode
                      ? 'Describe a mood, theme, or vibe...'
                      : 'Search title, author, or vibe...'
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearch}
                  className="w-full h-9 pl-9 pr-16 rounded-full text-xs text-[#302A27] placeholder-[#81766D]/75 bg-[#FFFDFA] border border-[#DFCBB5] hover:border-[#C6A16B] focus:outline-none focus:border-[#8D263B] shadow-2xs transition-colors"
                />
                <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      aria-label="Clear search"
                      className="text-[#81766D] hover:text-[#302A27] transition-colors p-0.5 rounded-full cursor-pointer"
                    >
                      <PiXBold className="text-xs" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (searchQuery.trim()) {
                        setAiSearchMode(true);
                        runAiSearch(searchQuery);
                      } else {
                        setAiSearchMode((prev) => !prev);
                      }
                    }}
                    title="AI Natural-Language Literary Search"
                    className={`px-2.5 py-1 rounded-full text-[10px] font-semibold flex items-center gap-0.5 transition-all cursor-pointer ${
                      aiSearchMode || aiResults
                        ? 'bg-[#8D263B] text-white shadow-2xs'
                        : 'bg-[#F3ECE1] text-[#8D263B] hover:bg-[#E7D8C3]'
                    }`}
                  >
                    <PiSparkleBold className="text-[10px]" />
                    <span>{aiLoading ? '...' : 'AI'}</span>
                  </button>
                </div>
              </div>

              {/* Genre Dropdown (mobile / full list) */}
              <div className="relative flex-shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setGenreOpen((prev) => !prev);
                    setSortOpen(false);
                  }}
                  className={`h-9 px-3.5 rounded-full text-xs font-sans font-medium flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs border ${
                    genreOpen || (category && category !== 'All')
                      ? 'border-[#8D263B] bg-[#8D263B]/5 text-[#8D263B]'
                      : 'border-[#DFCBB5] bg-[#FFFDFA] hover:border-[#C6A16B] text-[#5C4F46] hover:text-[#2C1E18]'
                  }`}
                >
                  <PiFunnelBold className="text-xs" />
                  <span>{category === 'All' ? 'Genres' : category}</span>
                  <PiCaretDownBold
                    className={`text-[10px] transition-transform ${genreOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {genreOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-0 top-full mt-1.5 w-48 rounded-2xl bg-[#FFFDF9] border border-[#DECDBA] shadow-card py-2 z-50 animate-modal-in"
                  >
                    <div className="px-3 py-1 text-[10px] font-mono text-[#8C7E72] uppercase tracking-wider font-semibold border-b border-[#EFE8DC] mb-1">
                      Literary Genres
                    </div>
                    {GENRE_OPTIONS.map((g) => {
                      const isSelected = category === g;
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => {
                            runViewTransition(() => {
                              setMainTab('discover');
                              setCategory(g);
                              setSelectedMood(null);
                              setAiResults(null);
                              setPage(1);
                            });
                            setGenreOpen(false);
                          }}
                          className={`w-full text-left px-3.5 py-1.5 text-xs font-sans flex items-center justify-between hover:bg-[#FAF4EA] transition-colors cursor-pointer ${
                            isSelected ? 'font-semibold text-[#8D263B]' : 'text-[#3D322A]'
                          }`}
                        >
                          <span>{g === 'All' ? 'All Genres' : g}</span>
                          {isSelected && <PiCheckBold className="text-xs text-[#8D263B]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Sort Dropdown */}
              <div className="relative flex-shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSortOpen((prev) => !prev);
                    setGenreOpen(false);
                  }}
                  className={`h-9 px-3.5 rounded-full text-xs font-sans font-medium flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs border ${
                    sortOpen || sortBy !== 'createdAt'
                      ? 'border-[#8D263B] bg-[#8D263B]/5 text-[#8D263B]'
                      : 'border-[#DFCBB5] bg-[#FFFDFA] hover:border-[#C6A16B] text-[#5C4F46] hover:text-[#2C1E18]'
                  }`}
                >
                  <PiSortAscendingBold className="text-xs" />
                  <span>{SORT_OPTIONS.find((s) => s.value === sortBy)?.label || 'Sort'}</span>
                  <PiCaretDownBold
                    className={`text-[10px] transition-transform ${sortOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {sortOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-0 top-full mt-1.5 w-48 rounded-2xl bg-[#FFFDF9] border border-[#DECDBA] shadow-card py-2 z-50 animate-modal-in"
                  >
                    <div className="px-3 py-1 text-[10px] font-mono text-[#8C7E72] uppercase tracking-wider font-semibold border-b border-[#EFE8DC] mb-1">
                      Order Stories By
                    </div>
                    {SORT_OPTIONS.map((s) => {
                      const isSelected = sortBy === s.value;
                      return (
                        <button
                          key={s.value}
                          type="button"
                          onClick={() => {
                            runViewTransition(() => {
                              setSortBy(s.value);
                              setPage(1);
                            });
                            setSortOpen(false);
                          }}
                          className={`w-full text-left px-3.5 py-1.5 text-xs font-sans flex items-center justify-between hover:bg-[#FAF4EA] transition-colors cursor-pointer ${
                            isSelected ? 'font-semibold text-[#8D263B]' : 'text-[#3D322A]'
                          }`}
                        >
                          <span>{s.label}</span>
                          {isSelected && <PiCheckBold className="text-xs text-[#8D263B]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* View Mode Switcher */}
              <div className="inline-flex rounded-full bg-[#FFFDFA] p-1 border border-[#DFCBB5] shadow-2xs flex-shrink-0">
                <button
                  type="button"
                  onClick={() => runViewTransition(() => setShowType('masonry'))}
                  title="Pinterest Masonry Gallery"
                  className={`flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-sans font-medium transition-all cursor-pointer ${
                    showType === 'masonry'
                      ? 'bg-[#292522] text-[#FFFDF9] shadow-2xs'
                      : 'text-[#81766D] hover:text-[#292522]'
                  }`}
                >
                  <PiSquaresFourBold className="text-sm" />
                  <span className="hidden lg:inline">Gallery</span>
                </button>
                <button
                  type="button"
                  onClick={() => runViewTransition(() => setShowType('shelf'))}
                  title="Oak Hardwood Bookshelf"
                  className={`flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-sans font-medium transition-all cursor-pointer ${
                    showType === 'shelf'
                      ? 'bg-[#292522] text-[#FFFDF9] shadow-2xs'
                      : 'text-[#81766D] hover:text-[#292522]'
                  }`}
                >
                  <PiBooksBold className="text-sm text-[#C6A16B]" />
                  <span className="hidden lg:inline">Oak Shelf</span>
                </button>
                <button
                  type="button"
                  onClick={() => runViewTransition(() => setShowType('table'))}
                  title="Bibliographic Table View"
                  className={`flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-sans font-medium transition-all cursor-pointer ${
                    showType === 'table'
                      ? 'bg-[#292522] text-[#FFFDF9] shadow-2xs'
                      : 'text-[#81766D] hover:text-[#292522]'
                  }`}
                >
                  <PiListBulletsBold className="text-sm" />
                  <span className="hidden lg:inline">Table</span>
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Unclipped Pinterest Category Pills Strip */}
          <div className="pt-2.5 border-t border-[#E8DED1]/70 flex items-center gap-2 overflow-x-auto scrollbar-none">
            {GENRE_OPTIONS.map((g) => {
              const active = mainTab === 'discover' && category === g && !selectedMood;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    runViewTransition(() => {
                      setMainTab('discover');
                      setAiResults(null);
                      setSelectedMood(null);
                      setCategory(g);
                      setPage(1);
                    });
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer flex-shrink-0 ${
                    active
                      ? 'bg-[#8D263B] text-[#FFFDFA] shadow-2xs font-semibold'
                      : 'bg-[#FFFDFA] text-[#5C4F46] hover:text-[#8D263B] border border-[#E8DED1] hover:border-[#C6A16B]'
                  }`}
                >
                  {g === 'All' ? 'For You' : g}
                </button>
              );
            })}
          </div>

          {/* Active Filter State Notice */}
          {(selectedMood ||
            (category && category !== 'All') ||
            debouncedSearch ||
            aiResults ||
            mainTab === 'shelf') && (
            <div className="mt-2.5 flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F6F1E8] border border-stone-200 text-xs">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-stone-600 text-[11px]">Filtered view:</span>

                {mainTab === 'shelf' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-burgundy text-white text-[10px] font-semibold">
                    <span>Personal Saved Shelf</span>
                  </span>
                )}

                {selectedMood && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white text-stone-800 border border-stone-300 text-[10px] font-semibold">
                    <span>Atmosphere: {selectedMood.title}</span>
                  </span>
                )}

                {category && category !== 'All' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white text-stone-800 border border-stone-300 text-[10px] font-semibold">
                    <span>Genre: {category}</span>
                  </span>
                )}

                {debouncedSearch && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white text-stone-800 border border-stone-300 text-[10px] font-semibold">
                    <span>&ldquo;{debouncedSearch}&rdquo;</span>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-semibold text-burgundy hover:underline flex-shrink-0 cursor-pointer"
              >
                Clear all filters
              </button>
            </div>
          )}

          {aiResults?.results?.length > 0 && (
            <div className="mt-2.5 p-3.5 rounded-2xl bg-[#FFFCF6] border border-[#E9DDCC] shadow-2xs text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#812638]">
                  <PiSparkleBold className="text-xs" />
                  <span>AI Literary Curator &bull; {aiResults.results.length} Semantic Matches</span>
                </span>
                <span className="text-[10px] font-mono text-[#827363] px-2 py-0.5 rounded-full bg-[#F7F2E9] border border-[#E9DDCC]">
                  Engine: {aiResults.provider}
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Pinterest-Inspired Organic Gallery */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5 py-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl border border-[#E8DED1] bg-[#FFFDFA] p-3 space-y-3 shadow-subtle animate-pulse"
              >
                <div
                  className={`w-full bg-[#EAE2D5] rounded-xl ${
                    i % 3 === 0 ? 'h-64' : i % 3 === 1 ? 'h-52' : 'h-72'
                  }`}
                />
                <div className="space-y-2 pt-1">
                  <div className="h-4 bg-[#EAE2D5] rounded w-4/5" />
                  <div className="h-3 bg-[#EFE8DD] rounded w-3/5" />
                  <div className="h-3 bg-[#EFE8DD] rounded w-2/5 pt-1" />
                </div>
              </div>
            ))}
          </div>
        ) : displayedBooks.length > 0 ? (
          <div>
            {showType === 'table' ? (
              <BooksTable books={displayedBooks} />
            ) : showType === 'shelf' ? (
              <BookSpineShelf books={displayedBooks} />
            ) : (
              <BooksMasonry
                books={displayedBooks}
                aiMatchMap={aiMatchMap}
                isCollectionActive={Boolean(
                  selectedMood ||
                    (category && category !== 'All') ||
                    debouncedSearch ||
                    aiResults ||
                    mainTab === 'shelf'
                )}
              />
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && mainTab === 'discover' && !aiResults && (
              <div className="mt-10 flex justify-center items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    runViewTransition(() => setPage((p) => Math.max(1, p - 1)));
                    document.getElementById('discovery-catalog')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  disabled={page === 1}
                  className="px-4 py-1.5 text-xs font-semibold rounded-full btn-paper disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  &larr; Previous
                </button>
                <span className="text-xs font-mono font-medium text-stone-600 px-3 py-1 rounded-full bg-white border border-stone-200">
                  Page <strong className="text-burgundy font-bold">{page}</strong> of {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    runViewTransition(() => setPage((p) => Math.min(totalPages, p + 1)));
                    document.getElementById('discovery-catalog')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  disabled={page === totalPages}
                  className="px-4 py-1.5 text-xs font-semibold rounded-full btn-paper disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next &rarr;
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="py-20 px-6 text-center editorial-sheet max-w-md mx-auto my-6">
            <div className="w-14 h-14 rounded-full bg-stone-100 border border-stone-200 text-stone-500 flex items-center justify-center mx-auto mb-3">
              <PiBooksBold className="text-2xl text-burgundy" />
            </div>
            <h3 className="font-serif text-lg font-bold text-stone-900 mb-1">
              {mainTab === 'shelf' ? 'Your reading shelf is empty' : 'No matching stories found'}
            </h3>
            <p className="text-xs text-stone-600 mb-5 max-w-xs mx-auto leading-relaxed">
              {mainTab === 'shelf'
                ? 'Click Save on any book pin in the gallery to pin it to your personal reading shelf.'
                : 'We could not find any books matching your active filters. Try adjusting your search query or selecting another atmosphere.'}
            </p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-4 py-2 rounded-full btn-burgundy text-xs cursor-pointer"
            >
              {mainTab === 'shelf' ? 'Explore All Stories' : 'Reset All Filters'}
            </button>
          </div>
        )}

        {/* Blind Date with a Book Interactive Modal */}
        <BlindDateModal
          isOpen={showBlindDate}
          onClose={() => setShowBlindDate(false)}
          books={books}
        />

        {/* Floating Return to Sanctuary Button */}
        <div
          className={`fixed bottom-6 right-6 z-40 transition-all duration-300 pointer-events-auto ${
            showScrollTop
              ? 'opacity-100 translate-y-0 scale-100'
              : 'opacity-0 translate-y-6 scale-90 pointer-events-none'
          }`}
        >
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="scroll-top-btn group flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-[#FAF5EE]/95 backdrop-blur-md text-[#302A27] border border-[#DFCBB5] hover:border-[#8D263B] shadow-[0_8px_24px_rgba(40,25,15,0.18)] cursor-pointer"
            title="Return to the top of the sanctuary"
          >
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#8D263B] to-[#67202F] text-amber-200 flex items-center justify-center text-xs shadow-xs transition-transform duration-300 group-hover:-translate-y-0.5">
              <PiFeatherBold />
            </div>
            <span className="font-serif text-xs font-semibold text-[#302A27] group-hover:text-[#8D263B] transition-colors pr-1">
              Top
            </span>
          </button>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Home;
