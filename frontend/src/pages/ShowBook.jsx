import { useEffect, useState, useContext, useMemo, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/layout/Footer';
import Spinner from '../components/Spinner';
import BookCoverStage from '../components/home/BookCoverStage';
import { CommunityDialog } from '../components/community/CommunityUI';
import PageFlipPreview from '../components/home/PageFlipPreview';
import QuoteExportModal from '../components/common/QuoteExportModal';
import { AuthContext } from '../context/AuthContext';
import { ReadingListContext } from '../context/ReadingListContext';
import { bookService } from '../services/api';
import { useLiveStream } from '../utils/liveEvents';
import { useSnackbar } from 'notistack';
import { playWaxSealCrack } from '../utils/soundEffects';
import { getBookCoverUrl } from '../utils/imageHelper';
import {
  PiArrowLeftBold,
  PiBookmarkSimpleBold,
  PiBookmarkSimpleFill,
  PiStarFill,
  PiShareNetworkBold,
  PiDotsThreeBold,
  PiCheckBold,
  PiNotePencilBold,
  PiBookBookmarkBold,
  PiPencilSimpleBold,
  PiTrashBold,
  PiCaretDownBold,
  PiBookOpenTextBold,
  PiCaretLeftBold,
  PiCaretRightBold,
  PiPaperPlaneTiltBold,
  PiSparkleBold,
  PiPlusBold,
  PiArrowSquareOutBold,
} from 'react-icons/pi';

const ShowBook = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useContext(AuthContext);
  const {
    isBookSaved,
    toggleBook,
    getSavedBook,
    updateBookStatus,
    updateBookProgress,
    addBookNote,
    deleteBookNote,
    addBookHighlight,
    deleteBookHighlight,
  } = useContext(ReadingListContext);
  const { enqueueSnackbar } = useSnackbar();

  const [book, setBook] = useState({});
  const [relatedBooks, setRelatedBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  // Active navigation tab
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'reviews' | 'notes' | 'highlights' | 'similar'

  // Synopsis expansion
  const [isSynopsisExpanded, setIsSynopsisExpanded] = useState(false);

  // Review state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewSort, setReviewSort] = useState('recent'); // 'recent' | 'highest' | 'lowest'
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [editRating, setEditRating] = useState(5);
  const [editComment, setEditComment] = useState('');

  // Personal notes & highlights inputs
  const [newNoteText, setNewNoteText] = useState('');
  const [newHlQuote, setNewHlQuote] = useState('');
  const [newHlPage, setNewHlPage] = useState('');
  const [newHlNote, setNewHlNote] = useState('');
  const [showAddNoteForm, setShowAddNoteForm] = useState(false);
  const [showAddHlForm, setShowAddHlForm] = useState(false);

  // Reader preview collapse toggle
  const [isReaderExpanded, setIsReaderExpanded] = useState(false);

  // Moodboard thumbnail lightbox modal
  const [galleryModalOpen, setGalleryModalOpen] = useState(false);

  // More actions dropdown
  const [moreActionsOpen, setMoreActionsOpen] = useState(false);
  const [shelfDropdownOpen, setShelfDropdownOpen] = useState(false);
  const [aiInsights, setAiInsights] = useState(null);
  const [aiInsightsLoading, setAiInsightsLoading] = useState(false);

  const handleLoadAiInsights = async () => {
    if (!book?._id) return;
    setAiInsightsLoading(true);
    try {
      const res = await bookService.getAiInsights(book._id);
      setAiInsights(res.data);
    } catch {
      enqueueSnackbar('Could not generate AI curator insights.', { variant: 'error' });
    } finally {
      setAiInsightsLoading(false);
    }
  };

  // Carousel ref
  const carouselRef = useRef(null);
  const [showQuoteExport, setShowQuoteExport] = useState(false);

  const isSaved = isBookSaved(id);
  const savedEntry = getSavedBook(id);
  const currentStatus = savedEntry?.readingStatus || 'want-to-read';
  const currentProgress = savedEntry?.progress ?? (currentStatus === 'finished' ? 100 : 0);

  const fetchBookDetails = (fresh = false) => {
    if (!fresh) setLoading(true);
    bookService
      .getById(id, { fresh })
      .then((response) => {
        const bookData = response.data;
        setBook(bookData);
        setLoading(false);

        // Fetch related books in same category
        if (bookData.category) {
          bookService
            .getAll({ category: bookData.category, limit: 12 })
            .then((res) => {
              const related = (res.data.data || []).filter((b) => b._id !== id);
              setRelatedBooks(related);
            })
            .catch(() => {});
        }
      })
      .catch((error) => {
        if (error.response?.status === 404) setBook({});
        console.error(error);
        enqueueSnackbar('Failed to load book profile', { variant: 'error' });
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchBookDetails();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setActiveTab('overview');
    setIsReaderExpanded(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Live SSE updates for reviews & book edits on this volume
  useLiveStream({
    'review:added': (payload) => {
      if (String(payload?.bookId) === String(id)) fetchBookDetails(true);
    },
    'review:updated': (payload) => {
      if (String(payload?.bookId) === String(id)) fetchBookDetails(true);
    },
    'review:deleted': (payload) => {
      if (String(payload?.bookId) === String(id)) fetchBookDetails(true);
    },
    'book:updated': (payload) => {
      if (String(payload?.id) === String(id)) fetchBookDetails(true);
    },
    'book:deleted': (payload) => {
      if (String(payload?.id) === String(id)) { setBook({}); setLoading(false); }
    },
  });

  // Close dropdowns on outside click
  useEffect(() => {
    const handleGlobalClick = () => {
      setMoreActionsOpen(false);
      setShelfDropdownOpen(false);
    };
    if (moreActionsOpen || shelfDropdownOpen) {
      window.addEventListener('click', handleGlobalClick);
    }
    return () => window.removeEventListener('click', handleGlobalClick);
  }, [moreActionsOpen, shelfDropdownOpen]);

  // Primary Shelf Action
  const handleToggleShelf = (targetStatus = 'want-to-read') => {
    playWaxSealCrack();
    if (!isSaved) {
      toggleBook(book, targetStatus);
      enqueueSnackbar(`"${book.title}" added to your shelf as ${targetStatus.replace(/-/g, ' ')}.`, {
        variant: 'success',
      });
    } else {
      updateBookStatus(id, targetStatus);
      enqueueSnackbar(`Reading stage updated to "${targetStatus.replace(/-/g, ' ')}".`, {
        variant: 'info',
      });
    }
    setShelfDropdownOpen(false);
  };

  // Quick Mark as Read Toggle
  const handleMarkAsReadToggle = () => {
    playWaxSealCrack();
    if (!isSaved) {
      toggleBook(book, 'finished');
      enqueueSnackbar(`"${book.title}" marked as read on your shelf.`, { variant: 'success' });
    } else {
      const nextStatus = currentStatus === 'finished' ? 'currently-reading' : 'finished';
      updateBookStatus(id, nextStatus);
      enqueueSnackbar(`Marked as ${nextStatus.replace(/-/g, ' ')}.`, { variant: 'info' });
    }
  };

  // Progress change
  const handleProgressChange = (newVal) => {
    if (!isSaved) {
      toggleBook(book, 'currently-reading');
    }
    updateBookProgress(id, newVal);
  };

  // Share book
  const handleShareBook = async () => {
    const shareUrl = window.location.href;
    const shareData = {
      title: `${book.title} by ${book.author} — PageTurner`,
      text: `Read "${book.title}" on PageTurner Literary Journal & Discovery.`,
      url: shareUrl,
    };

    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
      } catch (e) {
        // user cancelled or share failed
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareUrl);
        enqueueSnackbar('Book link copied to clipboard.', { variant: 'success' });
      } catch (e) {
        enqueueSnackbar('Failed to copy link', { variant: 'error' });
      }
    }
  };

  // Submit Review
  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      enqueueSnackbar('Please sign in to publish your reflection.', { variant: 'warning' });
      return;
    }

    if (!comment.trim()) {
      enqueueSnackbar('Reflection comment cannot be empty.', { variant: 'error' });
      return;
    }

    setReviewLoading(true);
    try {
      await bookService.addReview(id, { rating: Number(rating), comment: comment.trim() });
      playWaxSealCrack();
      enqueueSnackbar('Your reflection has been published to the literary journal.', {
        variant: 'success',
      });
      setComment('');
      setRating(5);
      fetchBookDetails();
    } catch (error) {
      enqueueSnackbar(
        error.customMessage || error.response?.data?.message || 'Failed to submit reflection',
        { variant: 'error' }
      );
    } finally {
      setReviewLoading(false);
    }
  };

  // Edit Review
  const handleStartEditReview = (rev) => {
    setEditingReviewId(rev._id);
    setEditRating(rev.rating);
    setEditComment(rev.comment);
  };

  const handleSaveEditReview = async (reviewId) => {
    if (!editComment.trim()) {
      enqueueSnackbar('Reflection text cannot be empty.', { variant: 'error' });
      return;
    }
    try {
      await bookService.updateReview(id, reviewId, {
        rating: Number(editRating),
        comment: editComment.trim(),
      });
      enqueueSnackbar('Reflection updated.', { variant: 'success' });
      setEditingReviewId(null);
      fetchBookDetails();
    } catch (error) {
      enqueueSnackbar(
        error.customMessage || error.response?.data?.message || 'Failed to update reflection',
        { variant: 'error' }
      );
    }
  };

  // Delete Review
  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm('Are you sure you wish to delete this reflection?')) return;
    try {
      await bookService.deleteReview(id, reviewId);
      enqueueSnackbar('Reflection removed.', { variant: 'success' });
      fetchBookDetails();
    } catch (error) {
      enqueueSnackbar(
        error.customMessage || error.response?.data?.message || 'Failed to remove reflection',
        { variant: 'error' }
      );
    }
  };

  // Add Note
  const handleAddNote = (e) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    if (!isSaved) {
      toggleBook(book);
    }
    addBookNote(id, newNoteText.trim());
    setNewNoteText('');
    setShowAddNoteForm(false);
    enqueueSnackbar('Personal reflection saved to your reading journal.', { variant: 'success' });
  };

  // Add Highlight
  const handleAddHighlight = (e) => {
    e.preventDefault();
    if (!newHlQuote.trim()) return;
    if (!isSaved) {
      toggleBook(book);
    }
    addBookHighlight(id, {
      quote: newHlQuote.trim(),
      page: newHlPage.trim(),
      note: newHlNote.trim(),
    });
    setNewHlQuote('');
    setNewHlPage('');
    setNewHlNote('');
    setShowAddHlForm(false);
    enqueueSnackbar('Bookmark added to your highlights.', { variant: 'success' });
  };

  // Sorted reviews
  const sortedReviews = useMemo(() => {
    if (!book.reviews) return [];
    return [...book.reviews].sort((a, b) => {
      if (reviewSort === 'highest') return b.rating - a.rating;
      if (reviewSort === 'lowest') return a.rating - b.rating;
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
  }, [book.reviews, reviewSort]);

  // Carousel controls
  const handleScrollCarousel = (direction) => {
    if (!carouselRef.current) return;
    const distance = 320;
    carouselRef.current.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const coverImageUrl = getBookCoverUrl(book.image, book.title, book.isbn);

  const reviewsCount = book.reviews?.length || 0;
  const ratings = [5, 4, 3, 2, 1].map((grade) => ({
    grade,
    count: (book.reviews || []).filter(({ rating }) => Number(rating) === grade).length,
  }));
  const featuredReview = sortedReviews.find((review) => review.comment?.trim());
  const journalNotesList = savedEntry?.journalNotes || (savedEntry?.notes ? [{ id: 'legacy-1', text: savedEntry.notes, createdAt: savedEntry.savedAt }] : []);
  const highlightsList = savedEntry?.highlights || [];

  const scrollToSection = (id) => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' });
  };
  const openBookPreview = () => {
    setIsReaderExpanded(true);
    scrollToSection('archival-reader-section');
  };
  const showBookSection = (section) => {
    setActiveTab(section);
    scrollToSection('volume-sections');
  };
  const ebookAvailable = book.ebookUrl && ['pdf', 'epub'].includes(book.ebookFormat);

  return (
    <div className="library-route min-h-screen flex flex-col bg-[var(--library-mat)] text-[var(--library-ink)] selection:bg-[var(--edition-deep)] selection:text-[#F7F3EC]">
      {/* 1. Global Navigation Bar */}
      <Navbar />

      <main className="library-detail-page volume-detail edition-container flex-1">
        {/* 2. Top Sub-Bar: Back button + Shelf Action Pill + Share + More */}
        <div className="volume-topbar">
          <Link
            to="/"
            className="group inline-flex items-center gap-2 text-xs font-semibold text-[var(--library-muted)] hover:text-[var(--volume-accent)] transition-colors"
          >
            <PiArrowLeftBold className="text-sm transition-transform group-hover:-translate-x-1" />
            <span>Back to Discover</span>
          </Link>

          <div className="volume-topbar-actions">
            {/* Primary Shelf Action Button with Status Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShelfDropdownOpen((prev) => !prev);
                  setMoreActionsOpen(false);
                }}
                aria-expanded={shelfDropdownOpen}
                className={`inline-flex items-center gap-2 h-10 px-4 rounded-full text-xs font-semibold shadow-xs transition-all duration-200 active:scale-95 ${
                  isSaved
                    ? 'bg-[var(--edition-deep)] hover:bg-[#265c4c] text-white'
                    : 'bg-[var(--library-white)] hover:bg-white text-[var(--library-ink)] border border-[var(--library-line)]'
                }`}
              >
                {isSaved ? (
                  <>
                    <PiBookmarkSimpleFill className="text-amber-300 text-sm" />
                    <span>On Your Shelf</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-300 ml-0.5" />
                    <PiCaretDownBold className="text-[10px] opacity-80" />
                  </>
                ) : (
                  <>
                    <PiBookmarkSimpleBold className="text-[var(--volume-accent)] text-sm" />
                    <span>Add to Shelf</span>
                    <PiCaretDownBold className="text-[10px] text-[var(--library-muted)]" />
                  </>
                )}
              </button>

              {/* Shelf Status Selection Menu */}
              {shelfDropdownOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-2 w-52 bg-[var(--library-white)] rounded-2xl shadow-xl border border-[var(--library-line)] py-2 z-40 text-xs text-[var(--library-ink)] animate-in fade-in zoom-in-95"
                >
                  <div className="px-3.5 py-1 text-[10px] font-mono text-[var(--library-muted)] uppercase tracking-wider border-b border-[#F7F3EC]">
                    Reading Stage
                  </div>

                  {[
                    { id: 'want-to-read', label: 'Want to Read' },
                    { id: 'currently-reading', label: 'Currently Reading' },
                    { id: 'finished', label: 'Finished' },
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handleToggleShelf(st.id)}
                      className="w-full text-left px-3.5 py-2 hover:bg-[var(--library-mat)] flex items-center justify-between transition-colors"
                    >
                      <span className="font-medium">{st.label}</span>
                      {isSaved && currentStatus === st.id && (
                        <PiCheckBold className="text-[var(--volume-accent)] text-xs" />
                      )}
                    </button>
                  ))}

                  {isSaved && (
                    <>
                      <div className="my-1 border-t border-[#E8DED1]/60" />
                      <button
                        type="button"
                        onClick={() => {
                          toggleBook(book);
                          setShelfDropdownOpen(false);
                          enqueueSnackbar(`Removed "${book.title}" from your shelf.`, {
                            variant: 'info',
                          });
                        }}
                        className="w-full text-left px-3.5 py-2 text-red-700 hover:bg-red-50 text-xs transition-colors"
                      >
                        Remove from Shelf
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Share Book Button */}
            <button
              type="button"
              onClick={handleShareBook}
              title="Share book link"
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[var(--library-white)] hover:bg-white text-[var(--library-ink)] border border-[var(--library-line)] text-xs font-semibold shadow-xs transition-all active:scale-95"
            >
              <PiShareNetworkBold className="text-sm text-[var(--library-muted)]" />
              <span>Share</span>
            </button>

            {/* More Actions Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMoreActionsOpen((prev) => !prev);
                  setShelfDropdownOpen(false);
                }}
                aria-label="More actions"
                aria-expanded={moreActionsOpen}
                className="w-10 h-10 rounded-full bg-[var(--library-white)] hover:bg-white text-[var(--library-ink)] border border-[var(--library-line)] flex items-center justify-center shadow-xs transition-colors"
              >
                <PiDotsThreeBold className="text-base text-[var(--library-muted)]" />
              </button>

              {moreActionsOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-2 w-48 bg-[var(--library-white)] rounded-2xl shadow-xl border border-[var(--library-line)] py-2 z-40 text-xs text-[var(--library-ink)] animate-in fade-in zoom-in-95"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMoreActionsOpen(false);
                      openBookPreview();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-[var(--library-mat)] flex items-center gap-2"
                  >
                    <PiBookOpenTextBold className="text-[var(--volume-accent)] text-sm" />
                    <span>Open Reader Preview</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate(`/read/${book._id}`)}
                    className="w-full text-left px-3.5 py-2 hover:bg-[var(--library-mat)] flex items-center gap-2 font-semibold text-[var(--volume-accent)]"
                  >
                    <PiBookOpenTextBold className="text-[var(--volume-accent)] text-sm" />
                    <span>{ebookAvailable ? 'Open ebook' : 'Open reading workspace'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMoreActionsOpen(false);
                      setShowQuoteExport(true);
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-[var(--library-mat)] flex items-center gap-2 cursor-pointer"
                  >
                    <PiSparkleBold className="text-[var(--volume-accent)] text-sm" />
                    <span>Export Story Card</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMoreActionsOpen(false);
                      if (!navigator.clipboard) {
                        enqueueSnackbar('Clipboard is unavailable.', { variant: 'error' });
                        return;
                      }
                      navigator.clipboard.writeText(`"${book.title}" by ${book.author}`)
                        .then(() => enqueueSnackbar('Citation copied to clipboard.', { variant: 'success' }))
                        .catch(() => enqueueSnackbar('Could not copy the citation.', { variant: 'error' }));
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-[var(--library-mat)] flex items-center gap-2"
                  >
                    <PiSparkleBold className="text-[#C99A48] text-sm" />
                    <span>Copy Citation</span>
                  </button>

                  {isAdmin && (
                    <>
                      <div className="my-1 border-t border-[#E8DED1]/60" />
                      <div className="px-3.5 py-1 text-[10px] font-mono text-[var(--library-muted)] uppercase tracking-wider">
                        Curator Controls
                      </div>
                      <Link
                        to={`/books/edit/${book._id}`}
                        className="w-full text-left px-3.5 py-2 hover:bg-[var(--library-mat)] flex items-center gap-2 text-[var(--library-ink)]"
                      >
                        <PiPencilSimpleBold className="text-sm text-stone-600" />
                        <span>Edit Catalog Record</span>
                      </Link>
                      <Link
                        to={`/books/delete/${book._id}`}
                        className="w-full text-left px-3.5 py-2 hover:bg-red-50 text-red-700 flex items-center gap-2"
                      >
                        <PiTrashBold className="text-sm text-red-600" />
                        <span>Delete Record</span>
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-36 flex flex-col items-center justify-center gap-3">
            <Spinner />
            <span className="font-serif italic text-sm text-[var(--library-muted)]">
              Opening literary record...
            </span>
          </div>
        ) : !book._id ? (
          <p role="status" className="editorial-surface p-6">This book is no longer available.</p>
        ) : (
          <div className="space-y-12">
            <header className="volume-hero">
              <BookCoverStage book={book} onEnlarge={() => setGalleryModalOpen(true)} />
              <div className="volume-identity">
                <p className="volume-eyebrow">{[book.category, book.publishYear, book.pageCount > 0 && `${book.pageCount} pages`].filter(Boolean).join(' · ')}</p>
                <h1>{book.title}</h1>
                <p className="volume-author">{book.author}</p>
                <button type="button" className="volume-rating volume-rating-link" onClick={() => showBookSection('reviews')}>
                  <PiStarFill aria-hidden="true" />
                  {book.averageRating > 0 ? `${book.averageRating.toFixed(1)} / 5` : 'Unrated'}
                  <span> · {reviewsCount} {reviewsCount === 1 ? 'review' : 'reviews'}</span>
                </button>
                <div className="volume-hero-actions">
                  <button type="button" className="edition-button edition-primary" onClick={openBookPreview}><PiBookOpenTextBold /> Preview book</button>
                  <Link className="edition-button" to={`/read/${book._id}`}>{ebookAvailable ? 'Open ebook' : 'Open reading workspace'} <PiArrowSquareOutBold /></Link>
                </div>
              </div>
            </header>

            <div className="volume-workspace">
              <div className="volume-content" id="volume-sections">
                {/* Content Navigation Tab Bar */}
                <div className="volume-tabs">
                  <nav aria-label="Book sections">
                    {[
                      { id: 'overview', label: 'Overview' },
                      { id: 'reviews', label: `Reviews (${reviewsCount})` },
                      { id: 'notes', label: `Notes (${journalNotesList.length})` },
                      { id: 'highlights', label: `Highlights (${highlightsList.length})` },
                      { id: 'similar', label: 'Similar Books' },
                    ].map((tab) => {
                      const isActive = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          aria-pressed={isActive}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </nav>
                </div>

                {/* TAB CONTENT PANELS */}
                <div className="editorial-surface volume-content-panel">
                  {/* TAB 1: OVERVIEW */}
                  {activeTab === 'overview' && (
                    <div className="space-y-6 animate-in fade-in duration-200">
                      <div>
                        <h2 className="font-serif text-lg font-bold text-[var(--library-ink)] mb-3">
                          Overview
                        </h2>

                        <div className="text-xs sm:text-[13px] text-[var(--library-ink)] leading-relaxed font-sans space-y-3">
                          <p className="library-synopsis">
                            {book.description
                              ? isSynopsisExpanded || book.description.length <= 180
                                ? book.description
                                : `${book.description.slice(0, 180).trimEnd()}…`
                              : 'No synopsis available.'}
                          </p>

                          {book.description && book.description.length > 180 && (
                            <button
                              type="button"
                              onClick={() => setIsSynopsisExpanded((prev) => !prev)}
                              className="text-xs font-semibold text-[var(--volume-accent)] hover:underline pt-1 block"
                            >
                              {isSynopsisExpanded ? 'Show less' : 'Read full synopsis...'}
                            </button>
                          )}

                          {/* Gemini AI Curator Fit & Review Synthesis */}
                          <div className="mt-4 pt-4 border-t border-[var(--library-line)]">
                            {!aiInsights ? (
                              <button
                                type="button"
                                onClick={handleLoadAiInsights}
                                disabled={aiInsightsLoading}
                                className="px-4 py-2 rounded-full bg-[#8D263B]/10 hover:bg-[#8D263B]/20 text-[var(--volume-accent)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <PiSparkleBold className="text-xs" />
                                <span>
                                  {aiInsightsLoading
                                    ? 'Consulting Gemini Curator...'
                                    : 'Ask Gemini: Should I Read This? & Review Synthesis'}
                                </span>
                              </button>
                            ) : (
                              <div className="p-4 rounded-xl bg-[var(--glass-hover)] border border-[#E5D7C2] space-y-2">
                                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[var(--volume-accent)] font-bold">
                                  <span className="flex items-center gap-1">
                                    <PiSparkleBold />
                                    <span>Gemini Curator Verdict &bull; {aiInsights.idealMood}</span>
                                  </span>
                                  <span>{aiInsights.provider}</span>
                                </div>
                                <p className="text-xs font-serif text-[var(--library-ink)] leading-relaxed">
                                  <strong>Fit Check:</strong> {aiInsights.fitVerdict}
                                </p>
                                <p className="text-xs font-serif italic text-[var(--library-muted)] leading-relaxed">
                                  <strong>Reader Synthesis:</strong> {aiInsights.whatReadersLoved}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                    </div>
                  )}

                  {/* TAB 2: REVIEWS */}
                  {activeTab === 'reviews' && (
                    <div className="space-y-6 animate-in fade-in duration-200">
                      <div className="flex items-center justify-between pb-3 border-b border-[var(--library-line)]">
                        <div>
                          <h2 className="font-serif text-lg font-bold text-[var(--library-ink)]">
                            Reader Reflections
                          </h2>
                          <p className="text-xs text-[var(--library-muted)] mt-0.5">
                            Community ratings &amp; thoughtful observations
                          </p>
                        </div>

                        {/* Sort selector */}
                        <select
                          value={reviewSort}
                          onChange={(e) => setReviewSort(e.target.value)}
                          className="text-xs bg-[var(--library-white)] border border-[var(--library-line)] rounded-lg px-2.5 py-1 text-[var(--library-ink)] focus:outline-none"
                        >
                          <option value="recent">Most Recent</option>
                          <option value="highest">Highest Rated</option>
                          <option value="lowest">Lowest Rated</option>
                        </select>
                      </div>

                      {/* Write a Review Section */}
                      {user ? (
                        <form onSubmit={handleReviewSubmit} className="p-4 rounded-2xl bg-[var(--library-mat)] border border-[var(--library-line)]">
                          <h4 className="font-serif text-xs font-bold text-[var(--library-ink)] mb-2">
                            Write a Reflection as <span className="text-[var(--volume-accent)]">{user.username}</span>
                          </h4>

                          <div className="mb-2.5">
                            <label className="block text-[11px] font-semibold text-[var(--library-muted)] mb-1">
                              Your Rating
                            </label>
                            <div className="flex items-center gap-1 text-lg text-stone-300">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => setRating(star)}
                                  className="focus:outline-none transition-transform hover:scale-110"
                                >
                                  <PiStarFill
                                    className={star <= rating ? 'text-[#C99A48]' : 'text-stone-300'}
                                  />
                                </button>
                              ))}
                              <span className="text-xs font-mono font-bold text-[var(--library-ink)] ml-2">
                                {rating} of 5
                              </span>
                            </div>
                          </div>

                          <div className="mb-3">
                            <textarea
                              rows="3"
                              value={comment}
                              onChange={(e) => setComment(e.target.value)}
                              placeholder="Share your perspective on the characters, writing, or lasting impressions..."
                              className="w-full p-2.5 rounded-xl text-xs bg-white border border-[var(--library-line)] text-[var(--library-ink)] placeholder-[#81766D]/70 focus:outline-none focus:border-[#8D263B]"
                              required
                            />
                          </div>

                          <div className="flex justify-end">
                            <button
                              type="submit"
                              disabled={reviewLoading}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--edition-deep)] hover:bg-[#265c4c] text-white text-xs font-semibold shadow-2xs disabled:opacity-50 transition-all active:scale-95"
                            >
                              <PiPaperPlaneTiltBold className="text-xs" />
                              <span>{reviewLoading ? 'Publishing...' : 'Publish Reflection'}</span>
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="p-4 rounded-2xl bg-[#F4E8E6] border border-[#8D263B]/20 flex items-center justify-between text-xs">
                          <span className="text-[var(--volume-accent)] font-medium">
                            Sign in to share your reflection on this book.
                          </span>
                          <Link
                            to="/login"
                            className="px-3 py-1.5 rounded-full bg-[var(--edition-deep)] text-white text-xs font-semibold shadow-2xs"
                          >
                            Sign In
                          </Link>
                        </div>
                      )}

                      {/* Reviews List */}
                      <div className="space-y-3">
                        {sortedReviews.length > 0 ? (
                          sortedReviews.map((rev) => {
                            const isOwner = user && rev.userId && (rev.userId._id === user._id || rev.userId === user._id);
                            const canModify = isOwner || isAdmin;
                            const isEditing = editingReviewId === rev._id;

                            return (
                              <div
                                key={rev._id}
                                className="p-4 rounded-xl border border-[var(--library-line)] bg-[var(--library-white)] text-xs space-y-2"
                              >
                                {isEditing ? (
                                  <div className="space-y-2">
                                    <div className="flex items-center gap-1 text-base">
                                      {[1, 2, 3, 4, 5].map((s) => (
                                        <button
                                          key={s}
                                          type="button"
                                          onClick={() => setEditRating(s)}
                                        >
                                          <PiStarFill
                                            className={s <= editRating ? 'text-[#C99A48]' : 'text-stone-300'}
                                          />
                                        </button>
                                      ))}
                                    </div>
                                    <textarea
                                      rows="2"
                                      value={editComment}
                                      onChange={(e) => setEditComment(e.target.value)}
                                      className="w-full p-2 rounded-lg border border-[var(--library-line)] text-xs"
                                    />
                                    <div className="flex justify-end gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setEditingReviewId(null)}
                                        className="px-2.5 py-1 text-xs border border-[var(--library-line)] rounded-lg"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleSaveEditReview(rev._id)}
                                        className="px-3 py-1 text-xs bg-[var(--edition-deep)] text-white rounded-lg font-semibold"
                                      >
                                        Save
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-2">
                                        <div className="w-6 h-6 rounded-full bg-[#FCEAD2] text-[#B45309] font-bold text-[10px] flex items-center justify-center">
                                          {rev.username ? rev.username[0].toUpperCase() : 'R'}
                                        </div>
                                        <span className="font-bold text-[var(--library-ink)]">
                                          {rev.username}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-2">
                                        <div className="flex items-center text-[#C99A48] text-xs">
                                          <PiStarFill className="mr-0.5" />
                                          <span className="font-bold">{rev.rating}</span>
                                        </div>

                                        {canModify && (
                                          <div className="flex items-center gap-1 pl-2 border-l border-[var(--library-line)]">
                                            {isOwner && (
                                              <button
                                                type="button"
                                                onClick={() => handleStartEditReview(rev)}
                                                className="text-[var(--library-muted)] hover:text-[var(--volume-accent)] p-1"
                                                title="Edit reflection"
                                              >
                                                <PiPencilSimpleBold className="text-xs" />
                                              </button>
                                            )}
                                            <button
                                              type="button"
                                              onClick={() => handleDeleteReview(rev._id)}
                                              className="text-stone-400 hover:text-red-700 p-1"
                                              title="Delete reflection"
                                            >
                                              <PiTrashBold className="text-xs" />
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    <p className="text-[var(--library-ink)] leading-relaxed font-sans">
                                      {rev.comment}
                                    </p>
                                  </>
                                )}
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-center py-8">
                            <p className="font-serif italic text-xs text-[var(--library-muted)]">
                              No reader reflections recorded yet. Be the first to record your impressions.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 3: NOTES (Personal Reading Journal) */}
                  {activeTab === 'notes' && (
                    <div className="space-y-5 animate-in fade-in duration-200">
                      <div className="flex items-center justify-between pb-3 border-b border-[var(--library-line)]">
                        <div>
                          <h2 className="font-serif text-lg font-bold text-[var(--library-ink)]">
                            My Reading Notes
                          </h2>
                          <p className="text-xs text-[var(--library-muted)]">
                            Private notes saved to My Shelf
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowAddNoteForm((prev) => !prev)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--edition-deep)] text-white text-xs font-semibold shadow-2xs hover:bg-[#265c4c]"
                        >
                          <PiPlusBold className="text-xs" />
                          <span>New Note</span>
                        </button>
                      </div>

                      {/* Add Note Form */}
                      {showAddNoteForm && (
                        <form onSubmit={handleAddNote} className="p-4 rounded-2xl bg-[var(--library-mat)] border border-[var(--library-line)] space-y-2.5">
                          <label htmlFor="volume-note" className="block text-xs font-semibold text-[var(--library-muted)]">
                            Add a journal note
                          </label>
                          <textarea
                            id="volume-note"
                            rows="3"
                            value={newNoteText}
                            onChange={(e) => setNewNoteText(e.target.value)}
                            placeholder="Write your observation, key takeaway, or personal reaction..."
                            className="w-full p-2.5 rounded-xl text-xs bg-white border border-[var(--library-line)] text-[var(--library-ink)] focus:outline-none focus:border-[#8D263B]"
                            required
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setShowAddNoteForm(false)}
                              className="px-3 py-1.5 text-xs text-[var(--library-muted)] hover:text-[var(--library-ink)]"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="px-4 py-1.5 rounded-full bg-[var(--edition-deep)] text-white text-xs font-semibold shadow-2xs"
                            >
                              Save Note
                            </button>
                          </div>
                        </form>
                      )}

                      {/* List of Journal Notes */}
                      <div className="space-y-3">
                        {journalNotesList.length > 0 ? (
                          journalNotesList.map((n) => (
                            <div
                              key={n.id}
                              className="p-4 rounded-xl border border-[var(--library-line)] bg-[var(--library-mat)] space-y-2 relative group"
                            >
                              <div className="flex items-center justify-between text-[10px] font-mono text-[var(--library-muted)]">
                                <span>{n.createdAt ? new Date(n.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'Saved note'}</span>
                                <button
                                  type="button"
                                  onClick={() => deleteBookNote(id, n.id)}
                                  className="opacity-0 group-hover:opacity-100 text-stone-400 hover:text-red-700 transition-opacity p-0.5"
                                  title="Delete note"
                                >
                                  <PiTrashBold className="text-xs" />
                                </button>
                              </div>
                              <p className="text-xs text-[var(--library-ink)] leading-relaxed whitespace-pre-wrap font-sans">
                                {n.text}
                              </p>
                            </div>
                          ))
                        ) : (
                          <div className="text-center py-8">
                            <PiNotePencilBold className="text-3xl text-[#8D263B]/40 mx-auto mb-2" />
                            <p className="font-serif italic text-xs text-[var(--library-muted)]">
                              No journal notes recorded for this title yet.
                            </p>
                            <button
                              type="button"
                              onClick={() => setShowAddNoteForm(true)}
                              className="mt-3 px-4 py-1.5 rounded-full bg-[var(--edition-deep)] text-white text-xs font-semibold shadow-2xs"
                            >
                              Add First Note
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: HIGHLIGHTS */}
                  {activeTab === 'highlights' && (
                    <div className="space-y-5 animate-in fade-in duration-200">
                      <div className="flex items-center justify-between pb-3 border-b border-[var(--library-line)]">
                        <div>
                          <h2 className="font-serif text-lg font-bold text-[var(--library-ink)]">
                            Saved Highlights &amp; Bookmarks
                          </h2>
                          <p className="text-xs text-[var(--library-muted)]">
                            Memorable passages and quotes
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowAddHlForm((prev) => !prev)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--edition-deep)] text-white text-xs font-semibold shadow-2xs hover:bg-[#265c4c]"
                        >
                          <PiPlusBold className="text-xs" />
                          <span>Add Bookmark</span>
                        </button>
                      </div>

                      {/* Add Highlight Form */}
                      {showAddHlForm && (
                        <form onSubmit={handleAddHighlight} className="p-4 rounded-2xl bg-[var(--library-mat)] border border-[var(--library-line)] space-y-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-[var(--library-muted)] mb-1">
                              Quotation / Passage
                            </label>
                            <textarea
                              rows="2"
                              value={newHlQuote}
                              onChange={(e) => setNewHlQuote(e.target.value)}
                              placeholder="“Quote from the book...”"
                              className="w-full p-2 rounded-xl text-xs bg-white border border-[var(--library-line)] text-[var(--library-ink)] focus:outline-none"
                              required
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] font-semibold text-[var(--library-muted)] mb-1">
                                Page Number (Optional)
                              </label>
                              <input
                                type="text"
                                value={newHlPage}
                                onChange={(e) => setNewHlPage(e.target.value)}
                                placeholder="e.g. 142"
                                className="w-full p-2 rounded-xl text-xs bg-white border border-[var(--library-line)] text-[var(--library-ink)]"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[var(--library-muted)] mb-1">
                                Annotation Note (Optional)
                              </label>
                              <input
                                type="text"
                                value={newHlNote}
                                onChange={(e) => setNewHlNote(e.target.value)}
                                placeholder="Why this resonated..."
                                className="w-full p-2 rounded-xl text-xs bg-white border border-[var(--library-line)] text-[var(--library-ink)]"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setShowAddHlForm(false)}
                              className="px-3 py-1.5 text-xs text-[var(--library-muted)]"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="px-4 py-1.5 rounded-full bg-[var(--edition-deep)] text-white text-xs font-semibold shadow-2xs"
                            >
                              Save Highlight
                            </button>
                          </div>
                        </form>
                      )}

                      {/* List of Highlights */}
                      <div className="space-y-3">
                        {highlightsList.length > 0 ? (
                          highlightsList.map((hl) => (
                            <div
                              key={hl.id}
                              className="p-4 rounded-xl border-l-4 border-l-[#8D263B] border border-[var(--library-line)] bg-[var(--library-mat)] space-y-1.5 relative group"
                            >
                              <div className="flex items-center justify-between text-[10px] font-mono text-[var(--library-muted)]">
                                <span>{hl.page ? `Page ${hl.page}` : 'Bookmark'}</span>
                                <button
                                  type="button"
                                  onClick={() => deleteBookHighlight(id, hl.id)}
                                  className="opacity-0 group-hover:opacity-100 text-stone-400 hover:text-red-700 transition-opacity p-0.5"
                                  title="Delete highlight"
                                >
                                  <PiTrashBold className="text-xs" />
                                </button>
                              </div>
                              <p className="font-serif italic text-xs sm:text-sm text-[var(--library-ink)] leading-snug">
                                &ldquo;{hl.quote}&rdquo;
                              </p>
                              {hl.note && (
                                <p className="text-[11px] text-[var(--library-muted)] pt-1 border-t border-[#E8DED1]/50">
                                  {hl.note}
                                </p>
                              )}
                            </div>
                          ))
                        ) : (
                          <div className="text-center py-8">
                            <PiBookBookmarkBold className="text-3xl text-[#C99A48]/50 mx-auto mb-2" />
                            <p className="font-serif italic text-xs text-[var(--library-muted)]">
                              No passages highlighted yet. Save memorable quotes as you read.
                            </p>
                            <button
                              type="button"
                              onClick={() => setShowAddHlForm(true)}
                              className="mt-3 px-4 py-1.5 rounded-full bg-[var(--edition-deep)] text-white text-xs font-semibold shadow-2xs"
                            >
                              Add First Highlight
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 5: SIMILAR BOOKS */}
                  {activeTab === 'similar' && (
                    <div className="space-y-4 animate-in fade-in duration-200">
                      <div>
                        <h2 className="font-serif text-lg font-bold text-[var(--library-ink)]">
                          Companion Works
                        </h2>
                        <p className="text-xs text-[var(--library-muted)]">
                          Titles in <span className="font-semibold text-[var(--volume-accent)]">{book.category}</span>
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                        {relatedBooks.slice(0, 4).map((relBook) => {
                          const relImg =
                            getBookCoverUrl(relBook.image, relBook.title, relBook.isbn) ||
                            '/images/covers/educated.jpg';

                          return (
                            <Link
                              key={relBook._id}
                              to={`/books/details/${relBook._id}`}
                              className="p-3 rounded-xl border border-[var(--library-line)] bg-[var(--library-white)] hover:border-[#8D263B]/40 transition-all flex items-center gap-3 group"
                            >
                              <div className="w-12 aspect-[2/3] rounded overflow-hidden border border-[var(--library-line)] flex-shrink-0 bg-[var(--library-mat)]">
                                <img
                                  src={relImg}
                                  alt={relBook.title}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <h4 className="font-serif font-bold text-xs text-[var(--library-ink)] truncate group-hover:text-[var(--volume-accent)] transition-colors">
                                  {relBook.title}
                                </h4>
                                <p className="text-[11px] text-[var(--library-muted)] italic truncate">
                                  by {relBook.author}
                                </p>
                                <span className="text-[10px] font-mono text-[var(--library-muted)]">
                                  {relBook.publishYear}
                                </span>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <aside className="volume-rail">
                <div className="editorial-surface volume-rail-card space-y-4">
                  <h2>Reading journal</h2>
                  {/* Top Shelf Controls: Dropdown & Mark as Read */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleToggleShelf(currentStatus)}
                      className={`h-11 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-2xs active:scale-95 ${
                        isSaved
                          ? 'bg-[var(--edition-deep)] hover:bg-[#265c4c] text-white'
                          : 'bg-[var(--library-white)] hover:bg-white text-[var(--library-ink)] border border-[var(--library-line)]'
                      }`}
                    >
                      <PiBookmarkSimpleFill className={isSaved ? 'text-amber-300' : 'text-[var(--volume-accent)]'} />
                      <span>{isSaved ? 'On Your Shelf' : 'Add to Shelf'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleMarkAsReadToggle}
                      className={`h-11 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-2xs active:scale-95 border ${
                        currentStatus === 'finished'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-[var(--library-white)] hover:bg-[var(--library-mat)] text-[var(--library-ink)] border-[var(--library-line)]'
                      }`}
                    >
                      <PiCheckBold className={currentStatus === 'finished' ? 'text-emerald-700' : 'text-[var(--library-muted)]'} />
                      <span>{currentStatus === 'finished' ? 'Read Complete' : 'Mark as Read'}</span>
                    </button>
                  </div>

                  {/* Reading Status Selector */}
                  <div>
                    <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--library-muted)] font-semibold mb-2">
                      Reading Status
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'want-to-read', label: 'To read' },
                        { id: 'currently-reading', label: 'Reading' },
                        { id: 'finished', label: 'Finished' },
                      ].map((st) => {
                        const isCurrent = currentStatus === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handleToggleShelf(st.id)}
                            className={`py-2 px-2 rounded-xl text-center text-xs font-semibold transition-all border ${
                              isCurrent
                                ? 'bg-[#F4E8E6] text-[var(--volume-accent)] border-[#8D263B]/40 shadow-2xs'
                                : 'bg-[var(--library-white)] text-[var(--library-ink)] hover:bg-[var(--library-mat)] border-[var(--library-line)]'
                            }`}
                          >
                            <span className="truncate block">{st.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Reading Progress Tracker */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--library-muted)] font-semibold">
                        Reading Progress
                      </span>
                      <span className="font-mono font-bold text-[var(--volume-accent)]">
                        {currentProgress}% complete
                      </span>
                    </div>

                    <div className="relative w-full h-2.5 bg-[#E8DED1] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[var(--edition-deep)] rounded-full transition-all duration-300"
                        style={{ width: `${currentProgress}%` }}
                      />
                    </div>

                    {/* Progress adjustment slider */}
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={currentProgress}
                      onChange={(e) => handleProgressChange(e.target.value)}
                      className="w-full mt-2 accent-[#8D263B] cursor-pointer"
                      aria-label="Adjust reading progress"
                    />
                  </div>

                  {/* Quick Action Buttons: Add Note & Add Bookmark */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E8DED1]/80">
                    <button
                      type="button"
                      onClick={() => {
                        showBookSection('notes');
                        setShowAddNoteForm(true);
                      }}
                      className="h-10 px-3 rounded-xl bg-[var(--library-white)] hover:bg-[var(--library-mat)] border border-[var(--library-line)] text-xs font-semibold text-[var(--library-ink)] flex items-center justify-center gap-1.5 shadow-2xs transition-all active:scale-95"
                    >
                      <PiNotePencilBold className="text-sm text-[var(--volume-accent)]" />
                      <span>Add a Note</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        showBookSection('highlights');
                        setShowAddHlForm(true);
                      }}
                      className="h-10 px-3 rounded-xl bg-[var(--library-white)] hover:bg-[var(--library-mat)] border border-[var(--library-line)] text-xs font-semibold text-[var(--library-ink)] flex items-center justify-center gap-1.5 shadow-2xs transition-all active:scale-95"
                    >
                      <PiBookBookmarkBold className="text-sm text-[#C99A48]" />
                      <span>Add a Bookmark</span>
                    </button>
                  </div>
                </div>

                {/* 1. At a Glance Metadata Card */}
                <div className="editorial-surface p-6 sm:p-7 space-y-3.5">
                  <h3 className="font-serif text-base font-bold text-[var(--library-ink)] mb-1">
                    At a Glance
                  </h3>

                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between py-1 border-b border-[#E8DED1]/60">
                      <span className="text-[var(--library-muted)]">Rating</span>
                      <span className="font-mono font-bold text-[var(--library-ink)]">
                        {book.averageRating > 0 ? `${book.averageRating.toFixed(1)} / 5` : 'Unrated'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-1 border-b border-[#E8DED1]/60">
                      <span className="text-[var(--library-muted)]">Reviews</span>
                      <span className="font-mono text-[var(--library-ink)]">
                        {reviewsCount.toLocaleString()}
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-1 border-b border-[#E8DED1]/60">
                      <span className="text-[var(--library-muted)]">Pages</span>
                      <span className="font-mono text-[var(--library-ink)]">
                        {book.pageCount || '—'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-1 border-b border-[#E8DED1]/60">
                      <span className="text-[var(--library-muted)]">Published</span>
                      <span className="font-mono text-[var(--library-ink)]">
                        {book.publishYear || '—'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-1 border-b border-[#E8DED1]/60">
                      <span className="text-[var(--library-muted)]">Genre</span>
                      <span className="font-medium text-[var(--volume-accent)]">
                        {book.category || '—'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-1">
                      <span className="text-[var(--library-muted)]">ISBN</span>
                      <span className="font-mono text-[11px] text-[var(--library-ink)]">
                        {book.isbn || '—'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="editorial-surface p-6 space-y-3">
                  <h3 className="font-serif text-lg">Reader ratings</h3>
                  {reviewsCount > 0 ? (
                    ratings.map(({ grade, count }) => (
                      <div className="library-rating-row" key={grade}>
                        <label htmlFor={`rating-${grade}`}>{grade} stars</label>
                        <meter id={`rating-${grade}`} min="0" max={reviewsCount} value={count} />
                        <span>{count}</span>
                      </div>
                    ))
                  ) : <p className="text-sm">No ratings yet.</p>}
                </div>

                {featuredReview && (
                  <figure className="editorial-surface p-6">
                    <blockquote className="font-serif text-base leading-relaxed">“{featuredReview.comment}”</blockquote>
                    <figcaption className="mt-3 text-sm">{featuredReview.username || featuredReview.userId?.username || 'Reader'}</figcaption>
                  </figure>
                )}
              </aside>
            </div>

            <section id="archival-reader-section" className="editorial-surface volume-preview-section" aria-labelledby="volume-preview-title">
              <header className="volume-preview-heading">
                <div><h2 id="volume-preview-title">Book preview</h2><p>Turn through the synopsis and edition details.</p></div>
                <button type="button" className="edition-button" onClick={() => setIsReaderExpanded((previous) => !previous)} aria-expanded={isReaderExpanded} aria-controls="volume-preview-content">
                  {isReaderExpanded ? 'Close preview' : 'Open preview'} <PiCaretDownBold aria-hidden="true" />
                </button>
              </header>
              {isReaderExpanded && <div id="volume-preview-content"><PageFlipPreview book={book} /></div>}
            </section>

            {/* 5. "IF THIS BOOK SPOKE TO YOU" HORIZONTAL PINTEREST-INSPIRED CAROUSEL */}
            {relatedBooks.length > 0 && (
              <section className="pt-8 pb-6 border-t border-[var(--library-line)]">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="font-cormorant text-2xl sm:text-3xl font-bold text-[var(--library-ink)]">
                      If This Book Spoke to You
                    </h2>
                    <p className="text-xs text-[var(--library-muted)] mt-0.5">
                      Companion works curated in <span className="font-semibold text-[var(--volume-accent)]">{book.category}</span>
                    </p>
                  </div>

                  {/* Carousel navigation buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleScrollCarousel('left')}
                      aria-label="Scroll left"
                      className="w-9 h-9 rounded-full bg-[var(--library-white)] hover:bg-white border border-[var(--library-line)] text-[var(--library-ink)] flex items-center justify-center shadow-2xs hover:scale-105 active:scale-95 transition-all"
                    >
                      <PiCaretLeftBold className="text-sm" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleScrollCarousel('right')}
                      aria-label="Scroll right"
                      className="w-9 h-9 rounded-full bg-[var(--library-white)] hover:bg-white border border-[var(--library-line)] text-[var(--library-ink)] flex items-center justify-center shadow-2xs hover:scale-105 active:scale-95 transition-all"
                    >
                      <PiCaretRightBold className="text-sm" />
                    </button>
                  </div>
                </div>

                {/* Horizontal Carousel */}
                <div
                  ref={carouselRef}
                  className="flex gap-5 overflow-x-auto scrollbar-none pb-4 pt-1 px-1 -mx-1 snap-x snap-mandatory"
                >
                  {relatedBooks.map((relBook) => {
                    const relImg =
                      getBookCoverUrl(relBook.image, relBook.title, relBook.isbn) ||
                      '/images/covers/educated.jpg';

                    return (
                      <article
                        key={relBook._id}
                        className="w-[200px] sm:w-[220px] flex-shrink-0 snap-start rounded-2xl bg-[var(--library-white)] border border-[var(--library-line)] p-3 shadow-2xs hover:border-[#8D263B]/40 hover:shadow-md transition-all group/card flex flex-col justify-between"
                      >
                        <div>
                          {/* Book Cover */}
                          <div className="w-full aspect-[2/3] rounded-xl overflow-hidden bg-[var(--library-mat)] border border-[var(--library-line)] mb-3 relative group">
                            <img
                              src={relImg}
                              alt={relBook.title}
                              className="w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-300"
                              loading="lazy"
                            />
                          </div>

                          {/* Category Tag */}
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--volume-accent)] font-bold block mb-1">
                            {relBook.category || 'Literature'}
                          </span>

                          {/* Title */}
                          <h3 className="font-serif font-bold text-sm text-[var(--library-ink)] line-clamp-1 group-hover/card:text-[var(--volume-accent)] transition-colors">
                            {relBook.title}
                          </h3>

                          {/* Author */}
                          <p className="font-serif italic text-xs text-[var(--library-muted)] truncate mt-0.5">
                            by {relBook.author}
                          </p>

                          {/* Rating */}
                          <div className="flex items-center gap-1 text-[11px] font-mono text-[var(--library-ink)] mt-2">
                            <PiStarFill className="text-[#C99A48] text-xs" />
                            <span>{relBook.averageRating > 0 ? relBook.averageRating.toFixed(1) : 'Unrated'}</span>
                            <span className="text-[var(--library-muted)]">({relBook.publishYear})</span>
                          </div>
                        </div>

                        {/* View Book Link */}
                        <Link
                          to={`/books/details/${relBook._id}`}
                          className="mt-3 w-full py-1.5 px-3 rounded-lg border border-[var(--library-line)] hover:bg-[var(--edition-deep)] hover:text-white hover:border-[#8D263B] text-center text-xs font-semibold text-[var(--library-ink)] transition-all flex items-center justify-center gap-1"
                        >
                          <span>View Book</span>
                          <PiArrowSquareOutBold className="text-xs" />
                        </Link>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      {galleryModalOpen && coverImageUrl && <CommunityDialog title="Book cover" onClose={() => setGalleryModalOpen(false)}>
        <img className="volume-enlarged-cover" src={coverImageUrl} alt={`Cover of ${book.title}`} />
      </CommunityDialog>}

      <QuoteExportModal
        isOpen={showQuoteExport}
        onClose={() => setShowQuoteExport(false)}
        quote={highlightsList[0]?.quote || book.description?.slice(0, 140)}
        bookTitle={book?.title}
        author={book?.author}
      />

      {/* Footer */}
      <Footer />
    </div>
  );
};

export default ShowBook;
