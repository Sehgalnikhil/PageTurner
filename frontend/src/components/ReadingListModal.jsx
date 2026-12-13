import { useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PiXBold,
  PiBookmarkSimpleFill,
  PiTrashBold,
  PiDotsThreeVerticalBold,
  PiStarFill,
  PiStampBold,
  PiBookOpenBold,
  PiBookOpenTextBold,
  PiMagnifyingGlassBold,
  PiSlidersHorizontalBold,
  PiCaretDownBold,
  PiCheckBold,
  PiWarningBold,
  PiSquaresFourBold,
  PiBooksBold,
} from 'react-icons/pi';
import { ReadingListContext } from '../context/ReadingListContext';
import BookplateModal from './home/BookplateModal';
import BookSpineShelf from './home/BookSpineShelf';
import { getBookCoverUrl } from '../utils/imageHelper';

const getStatusBadgeStyle = (status = 'want-to-read') => {
  switch (status) {
    case 'currently-reading':
      return 'bg-[#F4E8E6] text-[#8D263B] border-[#8D263B]/20';
    case 'finished':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'want-to-read':
    default:
      return 'bg-[var(--library-mat)] text-[var(--library-muted)] border-[var(--library-line)]';
  }
};

const getStatusLabel = (status = 'want-to-read') => {
  switch (status) {
    case 'currently-reading':
      return 'Reading Now';
    case 'finished':
      return 'Finished';
    case 'want-to-read':
    default:
      return 'Want to Read';
  }
};

const getBookQuote = (book) => {
  if (book.notes && book.notes.trim().length > 0) return book.notes.trim();
  if (book.description && book.description.trim().length > 0) {
    const trimmed = book.description.trim();
    return trimmed.length > 95 ? `${trimmed.slice(0, 92)}...` : trimmed;
  }
  const t = book.title?.toLowerCase() || '';
  if (t.includes('educated')) {
    return 'A breathtaking memoir about family, freedom, and the power of education.';
  }
  if (t.includes('thinking, fast')) {
    return "A masterclass in how we think, and why we so often don't think clearly.";
  }
  if (t.includes('dune')) {
    return 'A sprawling epic of destiny, power, and ecological reverence.';
  }
  if (t.includes('1984')) {
    return 'A hauntingly prophetic vision of truth, surveillance, and memory.';
  }
  if (t.includes('meditations')) {
    return 'Timeless Stoic reflections on endurance, humility, and human reason.';
  }
  if (t.includes('great gatsby')) {
    return 'A lyrical portrait of gilded ambition, longing, and American dreams.';
  }
  return 'A thoughtful volume chosen for quiet contemplation and lifelong discovery.';
};

const ReadingListModal = () => {
  const {
    readingList,
    count,
    isDrawerOpen,
    setIsDrawerOpen,
    removeFromList,
    updateBookStatus,
    clearList,
  } = useContext(ReadingListContext);

  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent'); // 'recent' | 'title' | 'author' | 'rating'
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showBookplate, setShowBookplate] = useState(false);
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'boards' | 'spines'
  const [boards, setBoards] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('pt_shelf_boards') || 'null');
      return Array.isArray(saved) && saved.length > 0
        ? saved
        : ['To Read Next', 'Rainy Evenings', 'All-Time Favorites'];
    } catch {
      return ['To Read Next', 'Rainy Evenings', 'All-Time Favorites'];
    }
  });
  const [bookBoardMap, setBookBoardMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pt_shelf_board_map') || '{}') || {};
    } catch {
      return {};
    }
  });
  const [selectedBoard, setSelectedBoard] = useState(null);
  const [newBoardName, setNewBoardName] = useState('');

  const handleAssignBoard = (bookId, boardName) => {
    setBookBoardMap((prev) => {
      const next = { ...prev, [bookId]: boardName };
      try {
        localStorage.setItem('pt_shelf_board_map', JSON.stringify(next));
      } catch { /* ignore storage errors */ }
      return next;
    });
  };

  const handleCreateBoard = (e) => {
    e.preventDefault();
    const trimmed = newBoardName.trim();
    if (!trimmed || boards.includes(trimmed)) return;
    const next = [...boards, trimmed];
    setBoards(next);
    setNewBoardName('');
    try {
      localStorage.setItem('pt_shelf_boards', JSON.stringify(next));
    } catch { /* ignore storage errors */ }
  };

  const navigate = useNavigate();

  // Escape key listener to close drawer
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showClearConfirm) {
          setShowClearConfirm(false);
        } else if (showSortMenu || showFilterMenu) {
          setShowSortMenu(false);
          setShowFilterMenu(false);
        } else {
          setIsDrawerOpen(false);
        }
      }
    };
    if (isDrawerOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDrawerOpen, showClearConfirm, showSortMenu, showFilterMenu, setIsDrawerOpen]);

  // Close menus on click outside
  useEffect(() => {
    const handleClickOutside = () => {
      setActiveMenuId(null);
      setShowSortMenu(false);
      setShowFilterMenu(false);
    };
    if (activeMenuId || showSortMenu || showFilterMenu) {
      window.addEventListener('click', handleClickOutside);
    }
    return () => window.removeEventListener('click', handleClickOutside);
  }, [activeMenuId, showSortMenu, showFilterMenu]);

  if (!isDrawerOpen) return null;

  // Accurate status-specific counts
  const countAll = readingList.length;
  const countWant = readingList.filter(
    (b) => (b.readingStatus || 'want-to-read') === 'want-to-read'
  ).length;
  const countReading = readingList.filter(
    (b) => b.readingStatus === 'currently-reading'
  ).length;
  const countFinished = readingList.filter(
    (b) => b.readingStatus === 'finished'
  ).length;

  // Unique categories for filter
  const availableCategories = [
    'all',
    ...Array.from(new Set(readingList.map((b) => b.category).filter(Boolean))),
  ];

  // Filtered & sorted book list
  const processedList = readingList.filter((item) => {
    // 1. Reading status filter
    if (activeFilter !== 'all') {
      const status = item.readingStatus || 'want-to-read';
      if (status !== activeFilter) return false;
    }
    // 2. Category filter
    if (selectedCategory !== 'all' && item.category !== selectedCategory) {
      return false;
    }
    // 3. Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = item.title?.toLowerCase().includes(q);
      const matchAuthor = item.author?.toLowerCase().includes(q);
      const matchCategory = item.category?.toLowerCase().includes(q);
      const matchNotes = item.notes?.toLowerCase().includes(q);
      if (!matchTitle && !matchAuthor && !matchCategory && !matchNotes) return false;
    }
    return true;
  });

  // Sorting
  const sortedList = [...processedList].sort((a, b) => {
    if (sortBy === 'title') {
      return (a.title || '').localeCompare(b.title || '');
    }
    if (sortBy === 'author') {
      return (a.author || '').localeCompare(b.author || '');
    }
    if (sortBy === 'rating') {
      return (b.averageRating || 0) - (a.averageRating || 0);
    }
    // 'recent' by default (savedAt or original list order)
    if (a.savedAt && b.savedAt) {
      return new Date(b.savedAt) - new Date(a.savedAt);
    }
    return 0;
  });

  const handleBookNavigate = (bookId) => {
    setIsDrawerOpen(false);
    navigate(`/books/details/${bookId}`);
  };

  const handleConfirmClear = () => {
    clearList();
    setShowClearConfirm(false);
  };

  const getSortLabel = (key) => {
    switch (key) {
      case 'title':
        return 'Title (A–Z)';
      case 'author':
        return 'Author';
      case 'rating':
        return 'Highest Rated';
      case 'recent':
      default:
        return 'Recently Added';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shelf-drawer-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-stone-950/40 backdrop-blur-xs transition-opacity duration-300"
        onClick={() => {
          if (showClearConfirm) setShowClearConfirm(false);
          else setIsDrawerOpen(false);
        }}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex">
        <div className="library-drawer-panel w-screen max-w-[520px] bg-[var(--library-mat)] border-l border-[var(--library-line)] shadow-2xl flex flex-col relative overflow-hidden text-[var(--library-ink)] animate-drawer-in">
          
          {/* 1. EDITORIAL HEADER WITH MOODBOARD COLLAGE */}
          <header className="library-drawer-header px-6 pt-7 pb-4 bg-[var(--library-mat)] relative overflow-hidden border-b border-[#E8DED1]/80">
            {/* Discreet Circular Close Button */}
            <button
              type="button"
              onClick={() => setIsDrawerOpen(false)}
              aria-label="Close shelf drawer"
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-stone-700 hover:text-stone-900 border border-[var(--library-line)] shadow-2xs flex items-center justify-center transition-all hover:scale-105 active:scale-95 z-10"
            >
              <PiXBold className="text-sm" />
            </button>

            {/* Header Content */}
            <div className="relative z-10 pr-10">
              <h2
                id="shelf-drawer-title"
                className="font-serif text-[34px] sm:text-[38px] font-bold text-[var(--library-ink)] tracking-tight leading-none"
              >
                My Shelf
              </h2>
            </div>

            {/* 2. REFINED READING STATUS NAVIGATION */}
            <nav className="mt-5 grid grid-cols-4 gap-2 text-xs" aria-label="Reading shelf status filters">
              {[
                { id: 'all', label: 'All Saved', count: countAll },
                { id: 'want-to-read', label: 'Want to Read', count: countWant },
                { id: 'currently-reading', label: 'Reading', count: countReading },
                { id: 'finished', label: 'Finished', count: countFinished },
              ].map((tab) => {
                const isActive = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    aria-pressed={isActive}
                    type="button"
                    onClick={() => setActiveFilter(tab.id)}
                    className={`h-9 px-2.5 rounded-lg transition-all duration-180 flex items-center justify-between text-xs font-medium border ${
                      isActive
                        ? 'bg-[#8D263B] text-white border-[#8D263B] shadow-2xs'
                        : 'bg-[var(--library-white)] hover:bg-white text-[var(--library-ink)] border-[var(--library-line)]'
                    }`}
                  >
                    <span className="truncate text-[11px] font-semibold">{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ml-1 flex-shrink-0 ${
                        isActive
                          ? 'bg-white text-[#8D263B]'
                          : 'bg-[var(--library-mat)] text-[var(--library-muted)]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* 3. REFINED CONTROL ROW: SEARCH, FILTER, SORT */}
            <div className="mt-3.5 flex items-center gap-2">
              {/* Search Field */}
              <div className="relative flex-1">
                <PiMagnifyingGlassBold className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Search your shelf"
                  placeholder="Search your shelf…"
                  className="w-full h-10 pl-9 pr-7 text-xs bg-white border border-[var(--library-line)] rounded-lg text-[var(--library-ink)] placeholder-[#81766D]/70 focus:outline-none focus:border-[#8D263B] transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-0.5"
                    aria-label="Clear search"
                  >
                    <PiXBold className="text-xs" />
                  </button>
                )}
              </div>

              {/* Genre Filter Button */}
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowFilterMenu((prev) => !prev);
                    setShowSortMenu(false);
                  }}
                  title="Filter by genre or view mode"
                  className={`w-10 h-10 rounded-lg border flex items-center justify-center transition-colors ${
                    selectedCategory !== 'all' || viewMode === 'spines'
                      ? 'bg-[#F4E8E6] text-[#8D263B] border-[#8D263B]/40'
                      : 'bg-white text-stone-600 border-[var(--library-line)] hover:bg-[var(--library-mat)]'
                  }`}
                >
                  <PiSlidersHorizontalBold className="text-base" />
                </button>

                {/* Filter Popover Menu */}
                {showFilterMenu && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-0 top-full mt-1.5 w-52 bg-white rounded-xl shadow-xl border border-[var(--library-line)] py-2 z-30 text-xs text-[var(--library-ink)] animate-in fade-in zoom-in-95"
                  >
                    <div className="px-3 py-1 text-[10px] font-mono text-[var(--library-muted)] uppercase tracking-wider border-b border-[#F7F3EC]">
                      Display Mode
                    </div>
                    <div className="p-1.5 flex gap-1">
                      <button
                        type="button"
                        onClick={() => setViewMode('cards')}
                        className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          viewMode === 'cards'
                            ? 'bg-[#8D263B] text-white'
                            : 'bg-stone-50 hover:bg-stone-100 text-stone-600'
                        }`}
                      >
                        <PiSquaresFourBold className="text-xs" />
                        <span>Journal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('spines')}
                        className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          viewMode === 'spines'
                            ? 'bg-[#8D263B] text-white'
                            : 'bg-stone-50 hover:bg-stone-100 text-stone-600'
                        }`}
                      >
                        <PiBooksBold className="text-xs" />
                        <span>Spines</span>
                      </button>
                    </div>

                    <div className="px-3 pt-2 pb-1 text-[10px] font-mono text-[var(--library-muted)] uppercase tracking-wider border-t border-[#F7F3EC]">
                      Filter by Genre
                    </div>
                    <div className="max-h-40 overflow-y-auto py-1">
                      {availableCategories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setSelectedCategory(cat);
                            setShowFilterMenu(false);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[var(--library-mat)] flex items-center justify-between text-xs"
                        >
                          <span className="capitalize">{cat === 'all' ? 'All Genres' : cat}</span>
                          {selectedCategory === cat && (
                            <PiCheckBold className="text-[#8D263B] text-xs" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Sort Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowSortMenu((prev) => !prev);
                    setShowFilterMenu(false);
                  }}
                  className="h-10 px-3 bg-white border border-[var(--library-line)] rounded-lg text-xs font-medium text-[var(--library-ink)] flex items-center gap-1.5 hover:bg-[var(--library-mat)] transition-colors whitespace-nowrap"
                >
                  <span>{getSortLabel(sortBy)}</span>
                  <PiCaretDownBold className="text-stone-400 text-xs" />
                </button>

                {/* Sort Popover Menu */}
                {showSortMenu && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-0 top-full mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-[var(--library-line)] py-1.5 z-30 text-xs text-[var(--library-ink)] animate-in fade-in zoom-in-95"
                  >
                    {[
                      { key: 'recent', label: 'Recently Added' },
                      { key: 'title', label: 'Title (A–Z)' },
                      { key: 'author', label: 'Author' },
                      { key: 'rating', label: 'Highest Rated' },
                    ].map((option) => (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() => {
                          setSortBy(option.key);
                          setShowSortMenu(false);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-[var(--library-mat)] flex items-center justify-between"
                      >
                        <span>{option.label}</span>
                        {sortBy === option.key && (
                          <PiCheckBold className="text-[#8D263B] text-xs" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* View Mode Pill: Cards | Boards | Spines */}
              <div className="hidden sm:inline-flex rounded-lg bg-white border border-[var(--library-line)] p-0.5 text-[11px] flex-shrink-0">
                {[
                  { id: 'cards', label: 'Cards' },
                  { id: 'boards', label: 'Boards' },
                  { id: 'spines', label: 'Spines' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setViewMode(m.id);
                      if (m.id !== 'boards') setSelectedBoard(null);
                    }}
                    className={`px-2 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                      viewMode === m.id
                        ? 'bg-[#8D263B] text-white'
                        : 'text-[var(--library-muted)] hover:text-[var(--library-ink)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </header>

          {/* 4. SCROLLABLE SHELF CONTENT */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 relative z-10">
            {viewMode === 'spines' ? (
              <BookSpineShelf books={sortedList} onSelectBook={handleBookNavigate} />
            ) : viewMode === 'boards' ? (
              <div className="space-y-4">
                <form onSubmit={handleCreateBoard} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newBoardName}
                    onChange={(e) => setNewBoardName(e.target.value)}
                    placeholder="Create a new shelf board (e.g. Cozy Winter)..."
                    className="flex-1 h-9 px-3 rounded-lg bg-white border border-[var(--library-line)] text-xs text-[var(--library-ink)] focus:outline-none focus:border-[#8D263B]"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3.5 rounded-lg bg-[#8D263B] text-white text-xs font-semibold cursor-pointer"
                  >
                    + Board
                  </button>
                </form>

                {selectedBoard ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif font-bold text-base text-[var(--library-ink)]">{selectedBoard}</h3>
                      <button
                        type="button"
                        onClick={() => setSelectedBoard(null)}
                        className="text-xs text-[#8D263B] font-semibold cursor-pointer hover:underline"
                      >
                        &larr; All Boards
                      </button>
                    </div>
                    {readingList.filter((b) => bookBoardMap[b._id] === selectedBoard).length === 0 ? (
                      <p className="text-xs font-serif italic text-[var(--library-muted)] py-6 text-center">
                        No books pinned to &ldquo;{selectedBoard}&rdquo; yet. Use the board dropdown on any saved card to pin books here.
                      </p>
                    ) : (
                      readingList
                        .filter((b) => bookBoardMap[b._id] === selectedBoard)
                        .map((b) => (
                          <div
                            key={b._id}
                            onClick={() => handleBookNavigate(b._id)}
                            className="p-3 rounded-xl bg-white border border-[var(--library-line)] flex items-center gap-3 cursor-pointer hover:border-[#8D263B]"
                          >
                            <img
                              src={getBookCoverUrl(b.image, b.title, b.isbn)}
                              alt={b.title}
                              className="w-10 h-14 rounded object-cover flex-shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <h4 className="font-serif font-bold text-sm text-[var(--library-ink)] truncate">{b.title}</h4>
                              <p className="text-xs text-[var(--library-muted)] truncate">{b.author}</p>
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {boards.map((board) => {
                      const pinned = readingList.filter((b) => bookBoardMap[b._id] === board);
                      return (
                        <button
                          key={board}
                          type="button"
                          onClick={() => setSelectedBoard(board)}
                          className="rounded-2xl bg-[var(--library-white)] border border-[var(--library-line)] hover:border-[#8D263B] p-3 text-left transition-all cursor-pointer shadow-2xs group"
                        >
                          <div className="grid grid-cols-3 gap-1.5 h-20 mb-2.5 rounded-xl overflow-hidden bg-[#EFE7DB] p-1">
                            {[0, 1, 2].map((slot) => {
                              const item = pinned[slot];
                              return item ? (
                                <img
                                  key={item._id}
                                  src={getBookCoverUrl(item.image, item.title, item.isbn)}
                                  alt={item.title}
                                  className="w-full h-full object-cover rounded-lg"
                                />
                              ) : (
                                <div key={slot} className="w-full h-full rounded-lg bg-[#E5DAC8]/60" />
                              );
                            })}
                          </div>
                          <h4 className="font-serif font-bold text-sm text-[var(--library-ink)] group-hover:text-[#8D263B] truncate">
                            {board}
                          </h4>
                          <span className="text-[11px] font-mono text-[var(--library-muted)]">
                            {pinned.length} {pinned.length === 1 ? 'book' : 'books'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <>
                {sortedList.length === 0 ? (
                  /* Refined Literary Empty State */
                  <div className="py-16 text-center">
                    <div className="w-14 h-14 rounded-full bg-[#F4E8E6] border border-[#8D263B]/20 text-[#8D263B] flex items-center justify-center mx-auto mb-3 shadow-2xs">
                      <PiBookOpenTextBold className="text-2xl" />
                    </div>
                    <h3 className="font-serif text-lg font-bold text-[var(--library-ink)]">
                      A little room for your next favorite.
                    </h3>
                    <p className="text-xs text-[var(--library-muted)] mt-1.5 max-w-xs mx-auto leading-relaxed">
                      {readingList.length === 0
                        ? 'Click the bookmark ribbon on any book in the literary discovery catalog to curate your private reading sanctuary.'
                        : 'No saved volumes matched your current status or filter criteria.'}
                    </p>
                    {readingList.length === 0 && (
                      <button
                        type="button"
                        onClick={() => setIsDrawerOpen(false)}
                        className="mt-4 px-5 py-2 rounded-lg bg-[#8D263B] hover:bg-[#67202F] text-white text-xs font-semibold shadow-2xs transition-all active:scale-95"
                      >
                        Explore Discovery Catalog
                      </button>
                    )}
                  </div>
                ) : (
                  sortedList.map((book) => {
                    const imageUrl = getBookCoverUrl(book.image, book.title, book.isbn);

                    const isMenuOpen = activeMenuId === book._id;
                    const progressValue =
                      book.progress ||
                      (book.readingStatus === 'currently-reading' ? 68 : null);

                    return (
                      <article
                        key={book._id}
                        className="rounded-xl border border-[var(--library-line)] bg-[var(--library-white)] p-4 transition-all hover:border-[#8D263B]/35 hover:shadow-2xs relative group/card"
                      >
                        <div className="flex items-start gap-4">
                          {/* Book Cover Thumbnail */}
                          <div
                            onClick={() => handleBookNavigate(book._id)}
                            className="w-20 sm:w-24 aspect-[2/3] rounded-md overflow-hidden flex-shrink-0 bg-[var(--library-mat)] border border-[var(--library-line)] shadow-2xs cursor-pointer group"
                          >
                            {imageUrl ? (
                              <img
                                src={imageUrl}
                                alt={book.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                loading="lazy"
                              />
                            ) : (
                              <div className="w-full h-full p-2 flex flex-col justify-between text-center bg-[#302A27] text-[#F7F3EC]">
                                <span className="text-[7px] font-mono text-amber-200/60 uppercase truncate">
                                  {book.category}
                                </span>
                                <p className="font-serif text-[10px] font-bold leading-tight line-clamp-2">
                                  {book.title}
                                </p>
                                <span className="text-[8px] text-stone-400 italic truncate">
                                  {book.author}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Book Details */}
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div>
                              {/* Title + Bookmark + 3-Dots Menu */}
                              <div className="flex items-start justify-between gap-2">
                                <h3
                                  onClick={() => handleBookNavigate(book._id)}
                                  className="font-serif text-[16px] sm:text-[17px] font-bold text-[var(--library-ink)] leading-snug cursor-pointer hover:text-[#8D263B] transition-colors line-clamp-1"
                                >
                                  {book.title}
                                </h3>

                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      removeFromList(book._id);
                                    }}
                                    title="Saved to shelf — click to remove"
                                    aria-label={`Remove ${book.title} from reading shelf`}
                                    className="p-1 text-[#8D263B] hover:opacity-75 transition-opacity"
                                  >
                                    <PiBookmarkSimpleFill className="text-base" />
                                  </button>

                                  <div className="relative">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveMenuId(isMenuOpen ? null : book._id);
                                      }}
                                      aria-label="Reading options"
                                      className="p-1 text-stone-400 hover:text-stone-700 transition-colors"
                                    >
                                      <PiDotsThreeVerticalBold className="text-base" />
                                    </button>

                                    {/* Context Popover Menu */}
                                    {isMenuOpen && (
                                      <div
                                        onClick={(e) => e.stopPropagation()}
                                        className="absolute right-0 top-full mt-1 w-44 bg-white rounded-xl shadow-xl border border-[var(--library-line)] py-1.5 z-30 text-xs text-[var(--library-ink)] animate-in fade-in zoom-in-95"
                                      >
                                        <div className="px-3 py-1 text-[10px] font-mono text-[var(--library-muted)] uppercase tracking-wider border-b border-[#F7F3EC]">
                                          Reading Stage
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            updateBookStatus(book._id, 'want-to-read');
                                            setActiveMenuId(null);
                                          }}
                                          className="w-full text-left px-3 py-1.5 hover:bg-[var(--library-mat)] flex items-center justify-between"
                                        >
                                          <span>Want to Read</span>
                                          {(book.readingStatus || 'want-to-read') === 'want-to-read' && (
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#8D263B]" />
                                          )}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            updateBookStatus(book._id, 'currently-reading');
                                            setActiveMenuId(null);
                                          }}
                                          className="w-full text-left px-3 py-1.5 hover:bg-[var(--library-mat)] flex items-center justify-between"
                                        >
                                          <span>Reading Now</span>
                                          {book.readingStatus === 'currently-reading' && (
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#8D263B]" />
                                          )}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            updateBookStatus(book._id, 'finished');
                                            setActiveMenuId(null);
                                          }}
                                          className="w-full text-left px-3 py-1.5 hover:bg-[var(--library-mat)] flex items-center justify-between"
                                        >
                                          <span>Finished</span>
                                          {book.readingStatus === 'finished' && (
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#8D263B]" />
                                          )}
                                        </button>
                                        <div className="my-1 border-t border-[#F7F3EC]" />
                                        <button
                                          type="button"
                                          onClick={() => {
                                            handleBookNavigate(book._id);
                                            setActiveMenuId(null);
                                          }}
                                          className="w-full text-left px-3 py-1.5 hover:bg-[var(--library-mat)] text-[var(--library-ink)]"
                                        >
                                          View Details
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            removeFromList(book._id);
                                            setActiveMenuId(null);
                                          }}
                                          className="w-full text-left px-3 py-1.5 hover:bg-red-50 text-red-600"
                                        >
                                          Remove from Shelf
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Author */}
                              <p className="font-serif italic text-xs text-[var(--library-muted)] mt-0.5">
                                by {book.author}
                              </p>

                              {/* Year & Category */}
                              <p className="text-[11px] font-sans text-[var(--library-muted)] mt-0.5">
                                {book.publishYear ? `${book.publishYear}  ·  ` : ''}
                                {book.category || 'Literature'}
                              </p>

                              {/* Status Badge + Board Pin + Rating Row */}
                              <div className="flex items-center justify-between gap-2 mt-2 flex-wrap">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getStatusBadgeStyle(
                                      book.readingStatus
                                    )}`}
                                  >
                                    {getStatusLabel(book.readingStatus)}
                                  </span>

                                  <select
                                    value={bookBoardMap[book._id] || ''}
                                    onChange={(e) => handleAssignBoard(book._id, e.target.value)}
                                    aria-label="Pin to shelf board"
                                    className="text-[10px] font-mono bg-[var(--library-mat)] border border-[var(--library-line)] rounded-full px-2 py-0.5 text-[#5C4A42] cursor-pointer focus:outline-none focus:border-[#8D263B]"
                                  >
                                    <option value="">+ Board</option>
                                    {boards.map((bName) => (
                                      <option key={bName} value={bName}>
                                        {bName}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="flex items-center gap-1 text-[11px] font-semibold text-[var(--library-ink)]">
                                  <PiStarFill className="text-[#E58929] text-xs" />
                                  <span>{(book.averageRating || 4.8).toFixed(1)} / 5</span>
                                </div>
                              </div>

                              {/* Short Editorial Quote / Notes */}
                              <p className="font-serif italic text-xs text-[var(--library-muted)] mt-2 line-clamp-2 leading-relaxed">
                                &ldquo;{getBookQuote(book)}&rdquo;
                              </p>

                              {/* Reading Progress Bar (if reading) */}
                              {progressValue !== null && (
                                <div className="mt-2.5 flex items-center gap-2">
                                  <div className="flex-1 h-1 bg-[#E8DED1] rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-[#8D263B] rounded-full"
                                      style={{ width: `${progressValue}%` }}
                                    />
                                  </div>
                                  <span className="text-[10px] font-mono font-medium text-[var(--library-muted)]">
                                    {progressValue}%
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}

                {/* 5. INSPIRATIONAL STAMP QUOTE BANNER */}
                {sortedList.length > 0 && (
                  <div className="pt-4 pb-2 text-center mt-2">
                    <div className="w-7 h-7 rounded-full bg-[#F4E8E6] text-[#8D263B] flex items-center justify-center mx-auto mb-1.5">
                      <PiBookOpenBold className="text-xs" />
                    </div>
                    <p className="font-serif italic text-xs text-[var(--library-ink)]">
                      &ldquo;A small shelf now, a lifelong collection ahead.&rdquo;
                    </p>
                    <span className="text-[9px] font-mono text-[var(--library-muted)] uppercase tracking-[0.2em] block mt-0.5">
                      PAGETURNER SANCTUARY
                    </span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* 6. ANCHORED REFINED FOOTER */}
          <footer className="px-6 py-4 border-t border-[var(--library-line)] bg-[var(--library-white)] relative z-20">
            {showClearConfirm ? (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs animate-in fade-in">
                <div className="flex items-start gap-2.5 mb-2.5">
                  <PiWarningBold className="text-red-600 text-base flex-shrink-0 mt-0.5" />
                  <div>
                    <h5 className="font-serif font-bold text-stone-900 leading-tight">
                      Clear all {count} saved books from your shelf?
                    </h5>
                    <p className="text-[11px] text-stone-600 mt-0.5 leading-snug">
                      This removes saved bookmarks from your device shelf. The library&apos;s master catalog records will remain untouched.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(false)}
                    className="px-3 py-1 rounded-md border border-[var(--library-line)] bg-white text-xs text-stone-700 hover:bg-stone-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmClear}
                    className="px-3.5 py-1 rounded-md bg-[#8D263B] hover:bg-[#67202F] text-white text-xs font-semibold shadow-2xs transition-colors"
                  >
                    Yes, Clear Shelf
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                {readingList.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(true)}
                    className="text-xs text-[var(--library-muted)] hover:text-red-700 transition-colors flex items-center gap-1.5 group"
                  >
                    <PiTrashBold className="text-xs text-stone-400 group-hover:text-red-700 transition-colors" />
                    <span>Clear Entire Shelf...</span>
                  </button>
                ) : (
                  <span className="text-[11px] font-mono text-[var(--library-muted)]">
                    Shelf synchronized
                  </span>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBookplate(true)}
                    className="group inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[var(--library-line)] text-xs font-semibold text-[var(--library-ink)] shadow-2xs hover:bg-[var(--library-mat)] transition-colors"
                  >
                    <PiStampBold className="text-sm text-[#8D263B] group-hover:scale-105 transition-transform" />
                    <span>Print My Bookplate</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsDrawerOpen(false)}
                    className="px-5 py-2 rounded-lg bg-[#8D263B] hover:bg-[#67202F] text-white text-xs font-semibold shadow-2xs active:scale-95 transition-all"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </footer>
        </div>
      </div>

      {/* Vintage Ex Libris Bookplate Generator Modal */}
      <BookplateModal
        isOpen={showBookplate}
        onClose={() => setShowBookplate(false)}
      />
    </div>
  );
};

export default ReadingListModal;
