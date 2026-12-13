import { useState, useEffect, useRef, useContext } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import ePub from 'epubjs';
import {
  PiArrowLeftBold,
  PiBookOpenBold,
  PiPenNibBold,
  PiNotePencilBold,
  PiTrashBold,
  PiCheckBold,
  PiSunBold,
  PiMoonBold,
  PiScrollBold,
  PiCaretLeftBold,
  PiCaretRightBold,
  PiGlobeBold,
  PiLockKeyBold,
  PiSparkleBold,
} from 'react-icons/pi';
import { useSnackbar } from 'notistack';
import { readerService, API_BASE_URL } from '../services/api';
import { AuthContext } from '../context/AuthContext';
import { playPageFlipSound, playWaxSealCrack } from '../utils/soundEffects';

import ReaderCheckpoint from '../components/ReaderCheckpoint';
import { useLiveStream } from '../utils/liveEvents';

const THEMES = {
  parchment: {
    label: 'Parchment',
    bg: 'bg-[#F7F2E9]',
    surface: 'bg-[#FFFCF6]',
    text: 'text-[#32221D]',
    muted: 'text-[#827363]',
    border: 'border-[#E9DDCC]',
    hexBg: '#F7F2E9',
    hexText: '#32221D',
  },
  ivory: {
    label: 'Ivory',
    bg: 'bg-[#FFFCF6]',
    surface: 'bg-white',
    text: 'text-[#241A16]',
    muted: 'text-[#736456]',
    border: 'border-[#E5D8C5]',
    hexBg: '#FFFCF6',
    hexText: '#241A16',
  },
  nocturne: {
    label: 'Nocturne',
    bg: 'bg-[#1A1412]',
    surface: 'bg-[#241C18]',
    text: 'text-[#EFE6D8]',
    muted: 'text-[#B5A594]',
    border: 'border-[#3B2F29]',
    hexBg: '#1A1412',
    hexText: '#EFE6D8',
  },
};

const HIGHLIGHT_COLORS = {
  gold: 'bg-[#E5B85B]/35 border-b-2 border-[#B18A51]',
  burgundy: 'bg-[#812638]/20 border-b-2 border-[#812638]',
  sage: 'bg-[#4E7A5B]/25 border-b-2 border-[#3C6648]',
};

const normalizeEbook = (book) => book?.ebookUrl?.startsWith('/')
  ? { ...book, ebookUrl: new URL(book.ebookUrl, API_BASE_URL).href }
  : book;

const Reader = () => {
  const { bookId } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const requestedPage = Number(params.get('page'));
  const requestedLocation = params.get('location');
  const [showRecap, setShowRecap] = useState(() => params.has('recap'));
  const [pdfPage, setPdfPage] = useState(1);
  const readingLocation = useRef('');
  const selectedLocation = useRef('');
  const openingLocation = useRef('');
  const { user } = useContext(AuthContext);
  const { enqueueSnackbar } = useSnackbar();

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [themeKey, setThemeKey] = useState('parchment');
  const [fontSize, setFontSize] = useState(18);
  const [fontFamily, setFontFamily] = useState('serif');
  const [lineHeight, setLineHeight] = useState(1.8);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(12);
  const [percentage, setPercentage] = useState(8);
  const [annotations, setAnnotations] = useState([]);
  const [showMarginSidebar, setShowMarginSidebar] = useState(true);

  // Selection & Margin Note Modal/Drawer
  const [selectedPassage, setSelectedPassage] = useState('');
  const [highlightColor, setHighlightColor] = useState('gold');
  const [marginNote, setMarginNote] = useState('');
  const [isPublicNote, setIsPublicNote] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [curatorInsight, setCuratorInsight] = useState(null);
  const [curatorLoading, setCuratorLoading] = useState(false);

  // EPUBJS Refs
  const epubContainerRef = useRef(null);
  const renditionRef = useRef(null);

  const theme = THEMES[themeKey];

  useEffect(() => {
    let mounted = true;
    const loadReaderData = async () => {
      try {
        setLoading(true);
        const [bookRes, annRes] = await Promise.all([
          readerService.getBookForReading(bookId),
          readerService.getAnnotations(bookId),
        ]);
        if (!mounted) return;
        const b = bookRes.data?.book;
        const prog = bookRes.data?.progress;
        setBook(normalizeEbook(b));
        openingLocation.current = requestedLocation?.startsWith('epubcfi(') ? requestedLocation : prog?.cfi || '';
        const startPage = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : prog?.page || 1;
        setPdfPage(startPage);
        const startTotal = prog?.totalPages || b?.pageCount || 1;
        const startPct = prog?.percentage || 0;
        setCurrentPage(startPage);
        setTotalPages(startTotal);
        setPercentage(startPct);
        if (b) {
          try {
            localStorage.setItem(
              'pt_last_read',
              JSON.stringify({
                bookId: b._id || bookId,
                title: b.title,
                author: b.author,
                image: b.image,
                isbn: b.isbn,
                page: startPage,
                totalPages: startTotal,
                percentage: startPct,
                updatedAt: Date.now(),
              })
            );
            window.dispatchEvent(new CustomEvent('pt:last-read-updated'));
          } catch { /* ignore storage errors */ }
        }
        setAnnotations(Array.isArray(annRes.data) ? annRes.data : []);
      } catch (err) {
        console.error('Reader load error:', err);
        enqueueSnackbar(err.customMessage || 'Please sign in to open the reading room.', {
          variant: 'error',
        });
        navigate(`/books/details/${bookId}`);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadReaderData();
    return () => {
      mounted = false;
    };
  }, [bookId, enqueueSnackbar, navigate, requestedPage, requestedLocation]);

  // Initialize EPUBJS if book has an authorized EPUB URL
  useLiveStream({
    'book:updated': ({ id } = {}) => {
      if (String(id) === String(bookId)) {
        readerService.getBookForReading(bookId).then(({ data }) => setBook(normalizeEbook(data.book))).catch(() => {});
      }
    },
    'book:deleted': ({ id } = {}) => {
      if (String(id) === String(bookId)) navigate(`/books/details/${bookId}`, { replace: true });
    },
  });

  useEffect(() => {
    if (!book || book.ebookFormat !== 'epub' || !book.ebookUrl || !epubContainerRef.current) {
      return;
    }

    const epubBook = ePub(book.ebookUrl);
    const rendition = epubBook.renderTo(epubContainerRef.current, {
      width: '100%',
      height: '100%',
      spread: 'none',
    });

    renditionRef.current = rendition;
    rendition.themes.default({
      body: {
        background: `${theme.hexBg} !important`,
        color: `${theme.hexText} !important`,
        'font-family': 'Georgia, serif !important',
        'font-size': `${fontSize}px !important`,
        'line-height': '1.8 !important',
      },
    });

    const showOpening = openingLocation.current ? rendition.display(openingLocation.current) : rendition.display();
    showOpening.catch(() => rendition.display()).catch(() => {});
    rendition.on('relocated', (location) => { readingLocation.current = location?.start?.cfi || ''; });

    rendition.on('selected', (cfiRange, contents) => {
      const text = contents?.window?.getSelection()?.toString()?.trim();
      if (text) {
        selectedLocation.current = cfiRange || '';
        setSelectedPassage(text);
      }
    });

    return () => {
      try {
        epubBook.destroy();
      } catch {
        // ignore cleanup
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.ebookUrl, book?.ebookFormat]);

  // Apply theme & font changes to EPUB rendition
  useEffect(() => {
    if (renditionRef.current) {
      renditionRef.current.themes.default({
        body: {
          background: `${theme.hexBg} !important`,
          color: `${theme.hexText} !important`,
          'font-size': `${fontSize}px !important`,
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeKey, fontSize]);

  // Auto-log reading minutes every 60 seconds
  useEffect(() => {
    if (!book) return;
    const interval = setInterval(() => {
      readerService
        .saveProgress(bookId, {
          page: currentPage,
          totalPages,
          percentage,
          addMinutes: document.visibilityState === 'visible' ? 1 : 0,
          cfi: readingLocation.current,
        })
        .catch(() => {});
    }, 60000);
    return () => clearInterval(interval);
  }, [book, bookId, currentPage, totalPages, percentage]);

  const handlePageStep = async (delta) => {
    playPageFlipSound();
    if (book?.ebookFormat === 'epub' && renditionRef.current) {
      try {
        if (delta > 0) await renditionRef.current.next();
        else await renditionRef.current.prev();
      } catch {
        enqueueSnackbar('Could not turn the ebook page.', { variant: 'error' });
        return;
      }
    }

    const nextPage = Math.max(1, Math.min(totalPages, currentPage + delta));
    const nextPct = Math.round((nextPage / Math.max(1, totalPages)) * 100);
    setCurrentPage(nextPage);
    setPercentage(nextPct);

    if (book) {
      try {
        localStorage.setItem(
          'pt_last_read',
          JSON.stringify({
            bookId: book._id || bookId,
            title: book.title,
            author: book.author,
            image: book.image,
            isbn: book.isbn,
            page: nextPage,
            totalPages,
            percentage: nextPct,
            updatedAt: Date.now(),
          })
        );
        window.dispatchEvent(new CustomEvent('pt:last-read-updated'));
      } catch { /* ignore storage errors */ }
    }

    try {
      await readerService.saveProgress(bookId, {
        page: nextPage,
        cfi: readingLocation.current,
        totalPages,
        percentage: nextPct,
      });
    } catch {
      // silent progress sync
    }
  };

  const handleMarkFinished = async () => {
    playWaxSealCrack();
    setPercentage(100);
    setCurrentPage(totalPages);
    try {
      await readerService.saveProgress(bookId, {
        page: totalPages,
        totalPages,
        percentage: 100,
        status: 'finished',
      });
      enqueueSnackbar('🎉 Volume marked as Finished! +100 Sanctuary XP awarded.', {
        variant: 'success',
      });
    } catch {
      enqueueSnackbar('Could not update reading status.', { variant: 'error' });
    }
  };

  const handleTextMouseUp = () => {
    const sel = window.getSelection()?.toString()?.trim();
    if (sel && sel.length > 4) {
      selectedLocation.current = '';
      setSelectedPassage(sel);
    }
  };

  const handleSaveAnnotation = async (e) => {
    e.preventDefault();
    if (!selectedPassage.trim()) return;
    setSavingNote(true);
    try {
      const res = await readerService.createAnnotation(bookId, {
        page: currentPage,
        selectedText: selectedPassage.trim(),
        cfiRange: selectedLocation.current || readingLocation.current,
        color: highlightColor,
        marginNote: marginNote.trim(),
        isPublic: isPublicNote,
      });
      setAnnotations((prev) => [res.data, ...prev]);
      setSelectedPassage('');
      selectedLocation.current = '';
      setMarginNote('');
      playWaxSealCrack();
      enqueueSnackbar(
        isPublicNote
          ? 'Highlight saved & published to Marginalia Exchange (+15 XP)!'
          : 'Highlight & margin note inscribed (+15 XP)!',
        { variant: 'success' }
      );
    } catch (err) {
      enqueueSnackbar(err.customMessage || 'Could not save annotation.', { variant: 'error' });
    } finally {
      setSavingNote(false);
    }
  };

  const handleAskCurator = async (mode = 'explain') => {
    setCuratorLoading(true);
    try {
      const res = await readerService.askCurator({
        bookId,
        passage: selectedPassage,
        currentPage,
        totalPages,
        mode,
      });
      setCuratorInsight(res.data);
      setShowMarginSidebar(true);
    } catch {
      enqueueSnackbar('Could not reach Gemini Curator.', { variant: 'error' });
    } finally {
      setCuratorLoading(false);
    }
  };

  const handleDeleteAnnotation = async (id) => {
    try {
      await readerService.deleteAnnotation(id);
      setAnnotations((prev) => prev.filter((a) => a._id !== id));
      enqueueSnackbar('Annotation removed', { variant: 'info' });
    } catch {
      enqueueSnackbar('Could not delete annotation', { variant: 'error' });
    }
  };

  const synopsis = book?.description?.trim();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F2E9] flex items-center justify-center text-[#32221D] font-serif">
        <div className="text-center space-y-2">
          <PiBookOpenBold className="text-3xl text-[#812638] mx-auto animate-pulse" />
          <p className="italic text-sm">Opening authorized reading folio...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-300 ${theme.bg} ${theme.text}`}>
      {/* Top Reader Toolbar */}
      <header className={`library-reader-bar sticky top-0 z-30 border-b ${theme.border} ${theme.surface} px-4 sm:px-6 py-3 flex items-center justify-between gap-3 flex-wrap shadow-2xs`}>
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate(`/books/details/${bookId}`)}
            className={`p-2 rounded-full border ${theme.border} hover:border-[#812638] transition-colors cursor-pointer`}
            title="Back to Book Details"
          >
            <PiArrowLeftBold className="text-sm" />
          </button>
          <div className="min-w-0">
            <h1 className="font-serif font-bold text-sm sm:text-base truncate">
              {book?.title}
            </h1>
            <p className={`text-[11px] font-serif italic truncate ${theme.muted}`}>
              by {book?.author} &bull; {book?.ebookFormat !== 'none' ? book?.ebookFormat?.toUpperCase() : 'Sanctuary Edition'}
            </p>
          </div>
        </div>

        {/* Reading Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" className="edition-button" onClick={() => setShowRecap(true)}>Chapter recap</button>
          {/* Font Scale */}
          <div className={`flex items-center rounded-full border ${theme.border} p-0.5 text-xs font-serif`}>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(14, s - 2))}
              className="px-2 py-0.5 rounded-full hover:bg-black/5 cursor-pointer"
            >
              A-
            </button>
            <span className={`px-1.5 text-[10px] font-mono ${theme.muted}`}>{fontSize}px</span>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(26, s + 2))}
              className="px-2 py-0.5 rounded-full hover:bg-black/5 cursor-pointer"
            >
              A+
            </button>
          </div>

          {/* Font Family & Line Height Controls */}
          <div className={`hidden sm:flex items-center rounded-full border ${theme.border} p-0.5 text-[11px]`}>
            {[
              { id: 'serif', label: 'Serif' },
              { id: 'sans', label: 'Sans' },
              { id: 'mono', label: 'Mono' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFontFamily(f.id)}
                className={`px-2 py-0.5 rounded-full cursor-pointer transition-colors ${
                  fontFamily === f.id ? 'bg-[#812638] text-white font-semibold' : theme.muted
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setLineHeight((lh) => (lh === 1.6 ? 1.8 : lh === 1.8 ? 2.05 : 1.6))}
            title="Cycle line spacing"
            className={`hidden md:inline-flex px-2.5 py-1 rounded-full border ${theme.border} text-[11px] font-mono ${theme.muted} hover:text-[#812638] cursor-pointer`}
          >
            {lineHeight}x
          </button>

          {/* Theme Switcher */}
          <div className={`flex items-center rounded-full border ${theme.border} p-0.5 text-xs`}>
            {[
              { id: 'parchment', icon: PiScrollBold, title: 'Parchment' },
              { id: 'ivory', icon: PiSunBold, title: 'Ivory' },
              { id: 'nocturne', icon: PiMoonBold, title: 'Nocturne' },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  title={t.title}
                  onClick={() => setThemeKey(t.id)}
                  className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                    themeKey === t.id ? 'bg-[#812638] text-white' : `${theme.muted} hover:text-[#812638]`
                  }`}
                >
                  <Icon className="text-xs" />
                </button>
              );
            })}
          </div>

          {/* Toggle Margin Sidebar */}
          <button
            type="button"
            onClick={() => handleAskCurator('recap')}
            disabled={curatorLoading}
            className={`px-3 py-1.5 rounded-full border ${theme.border} text-xs font-medium flex items-center gap-1 cursor-pointer hover:border-[#812638]`}
            title="Spoiler-Free Recap up to your current page"
          >
            <PiSparkleBold className="text-xs text-[#812638]" />
            <span>{curatorLoading ? 'Thinking...' : 'Recap'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMarginSidebar((prev) => !prev)}
            className={`px-3 py-1.5 rounded-full border ${theme.border} text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
              showMarginSidebar ? 'bg-[#812638] text-white border-[#812638]' : ''
            }`}
          >
            <PiNotePencilBold className="text-xs" />
            <span>Margins ({annotations.length})</span>
          </button>

          <button
            type="button"
            onClick={handleMarkFinished}
            className="px-3.5 py-1.5 rounded-full bg-[#2D5A3C] hover:bg-[#234830] text-white text-xs font-medium flex items-center gap-1 cursor-pointer shadow-2xs"
          >
            <PiCheckBold className="text-xs" />
            <span>Finish</span>
          </button>
        </div>
      </header>

      {/* Progress Hairline */}
      <div className="w-full h-1 bg-[#E9DDCC]/40">
        <div
          className="h-full bg-[#812638] transition-all duration-300"
          style={{ width: `${percentage}%` }}
        />
      </div>

      {/* Main Reader Workspace */}
      <div className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Reading Surface */}
        <section className={showMarginSidebar ? 'lg:col-span-8' : 'lg:col-span-12'}>
          <div className={`rounded-2xl border ${theme.border} ${theme.surface} shadow-sm p-6 sm:p-10 min-h-[68vh] flex flex-col justify-between`}>
            {book?.ebookFormat === 'epub' && book?.ebookUrl ? (
              <div ref={epubContainerRef} className="w-full h-[65vh]" />
            ) : book?.ebookFormat === 'pdf' && book?.ebookUrl ? (
              <iframe
                src={`${book.ebookUrl.split('#')[0]}#page=${pdfPage}`}
                title={book.title}
                className="w-full h-[70vh] rounded-xl border border-[#E9DDCC]"
              />
            ) : (
              <div
                onMouseUp={handleTextMouseUp}
                className={`max-w-2xl mx-auto w-full space-y-6 select-text ${
                  fontFamily === 'sans' ? 'font-sans' : fontFamily === 'mono' ? 'font-mono' : 'font-serif'
                }`}
                style={{ fontSize: `${fontSize}px`, lineHeight }}
              >
                <div className={`pb-4 border-b ${theme.border} text-center`}>
                  <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-[#B18A51] block mb-1">
                    Page {currentPage} of {totalPages} &bull; {percentage}% Read
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold italic">{book?.title}</h2>
                </div>

                <p className="text-sm opacity-80">No digital edition is attached to this catalog entry. You can still track progress in your own copy.</p>
                {synopsis && <p>{synopsis}</p>}
              </div>
            )}

            {/* Pagination & Interactive Scrubber Footer */}
            <div className={`mt-8 pt-4 border-t ${theme.border} space-y-3 text-xs`}>
              <div className="flex items-center gap-3">
                <span className={`font-mono text-[10px] ${theme.muted}`}>Pg 1</span>
                <input
                  type="range"
                  min={1}
                  max={Math.max(1, totalPages)}
                  value={currentPage}
                  onChange={(e) => {
                    const p = Number(e.target.value);
                    const pct = Math.round((p / Math.max(1, totalPages)) * 100);
                    setCurrentPage(p);
                    setPercentage(pct);
                    readerService.saveProgress(bookId, { page: p, totalPages, percentage: pct }).catch(() => {});
                  }}
                  aria-label="Scrub reading progress"
                  className="flex-1 accent-[#812638] h-1.5 rounded-lg cursor-pointer"
                />
                <span className={`font-mono text-[10px] ${theme.muted}`}>Pg {totalPages}</span>
              </div>
              <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handlePageStep(-1)}
                className={`px-3.5 py-1.5 rounded-full border ${theme.border} flex items-center gap-1 hover:border-[#812638] cursor-pointer`}
              >
                <PiCaretLeftBold />
                <span>Previous</span>
              </button>

              <span className={`font-mono text-[11px] ${theme.muted}`}>
                {percentage}% Complete &bull; Page {currentPage} / {totalPages}
              </span>

              <button
                type="button"
                onClick={() => handlePageStep(1)}
                className="px-3.5 py-1.5 rounded-full bg-[#812638] text-white flex items-center gap-1 hover:bg-[#6A1F2E] cursor-pointer"
              >
                <span>Next Page</span>
                <PiCaretRightBold />
              </button>
              </div>
            </div>
          </div>
        </section>

        {/* Highlights & Margin Notes Sidebar */}
        {showMarginSidebar && (
          <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
            {/* Create Highlight / Margin Note Card */}
            <div className={`rounded-2xl border ${theme.border} ${theme.surface} p-5 shadow-xs text-left`}>
              <h3 className="font-serif font-bold text-sm flex items-center gap-2 mb-3">
                <PiPenNibBold className="text-[#812638]" />
                <span>Inscribe Highlight &amp; Margin Note</span>
              </h3>

              <form onSubmit={handleSaveAnnotation} className="space-y-3">
                <textarea
                  rows={2}
                  value={selectedPassage}
                  onChange={(e) => { selectedLocation.current = ''; setSelectedPassage(e.target.value); }}
                  placeholder="Select text in the book or paste a passage here..."
                  className={`w-full p-2.5 rounded-xl border ${theme.border} bg-transparent text-xs font-serif italic focus:outline-none focus:border-[#812638]`}
                  required
                />

                {/* Highlight Color Swatches */}
                <div className="flex items-center justify-between text-xs">
                  <span className={theme.muted}>Ink Color:</span>
                  <div className="flex items-center gap-2">
                    {[
                      { id: 'gold', label: 'Gold', swatch: 'bg-[#E5B85B]' },
                      { id: 'burgundy', label: 'Burgundy', swatch: 'bg-[#812638]' },
                      { id: 'sage', label: 'Sage', swatch: 'bg-[#4E7A5B]' },
                    ].map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setHighlightColor(c.id)}
                        className={`w-5 h-5 rounded-full ${c.swatch} cursor-pointer transition-transform ${
                          highlightColor === c.id ? 'ring-2 ring-offset-2 ring-[#812638] scale-110' : 'opacity-70'
                        }`}
                        title={c.label}
                      />
                    ))}
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={marginNote}
                  onChange={(e) => setMarginNote(e.target.value)}
                  placeholder="Optional margin reflection..."
                  className={`w-full p-2.5 rounded-xl border ${theme.border} bg-transparent text-xs focus:outline-none focus:border-[#812638]`}
                />

                <label className="flex items-center gap-2 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublicNote}
                    onChange={(e) => setIsPublicNote(e.target.checked)}
                    className="accent-[#812638]"
                  />
                  <span className="flex items-center gap-1">
                    {isPublicNote ? <PiGlobeBold className="text-[#812638]" /> : <PiLockKeyBold />}
                    <span>Share publicly to Marginalia Exchange</span>
                  </span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingNote || !selectedPassage.trim()}
                    className="flex-1 py-2 rounded-full bg-[#812638] hover:bg-[#6A1F2E] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                  >
                    {savingNote ? 'Inscribing...' : 'Save Highlight'}
                  </button>
                  <button
                    type="button"
                    disabled={curatorLoading || !selectedPassage.trim()}
                    onClick={() => handleAskCurator('explain')}
                    className="px-3.5 py-2 rounded-full border border-[#812638] text-[#812638] hover:bg-[#812638]/10 disabled:opacity-40 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    title="Ask Gemini Curator to explain this passage"
                  >
                    <PiSparkleBold className="text-xs" />
                    <span>Ask Curator</span>
                  </button>
                </div>
              </form>
            </div>

            {curatorInsight && (
              <div className={`rounded-2xl border border-[#B18A51]/60 ${theme.surface} p-4 shadow-xs text-left space-y-2`}>
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#812638] font-bold">
                  <span className="flex items-center gap-1">
                    <PiSparkleBold />
                    <span>{curatorInsight.title}</span>
                  </span>
                  <span>{curatorInsight.provider}</span>
                </div>
                <p className="text-xs font-serif italic leading-relaxed">{curatorInsight.insight}</p>
                {selectedPassage && (
                  <button
                    type="button"
                    onClick={() => setMarginNote(curatorInsight.insight)}
                    className="text-[11px] font-semibold text-[#812638] hover:underline cursor-pointer"
                  >
                    + Copy into Margin Note
                  </button>
                )}
              </div>
            )}

            {/* Saved Annotations List */}
            <div className={`rounded-2xl border ${theme.border} ${theme.surface} p-5 shadow-xs text-left space-y-3 max-h-[48vh] overflow-y-auto`}>
              <h4 className="font-serif font-bold text-xs uppercase tracking-wider">
                Margin Archive ({annotations.length})
              </h4>

              {annotations.length === 0 ? (
                <p className={`text-xs font-serif italic ${theme.muted}`}>
                  No highlights inscribed yet. Highlight any line to begin your margin archive.
                </p>
              ) : (
                annotations.map((ann) => (
                  <div key={ann._id} className={`p-3 rounded-xl border ${theme.border} space-y-1.5 text-xs`}>
                    <div className="flex items-center justify-between text-[10px]">
                      <span className={`font-mono ${theme.muted}`}>
                        p. {ann.page} &bull; {ann.username}
                      </span>
                      {ann.username === user?.username && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAnnotation(ann._id)}
                          className="text-[#827363] hover:text-[#812638] cursor-pointer"
                          title="Delete annotation"
                        >
                          <PiTrashBold />
                        </button>
                      )}
                    </div>
                    <blockquote className={`font-serif italic px-2 py-1 rounded ${HIGHLIGHT_COLORS[ann.color] || HIGHLIGHT_COLORS.gold}`}>
                      “{ann.selectedText}”
                    </blockquote>
                    {ann.marginNote && (
                      <p className="text-[11.5px] leading-snug pt-0.5">{ann.marginNote}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </aside>
        )}
      </div>
      {showRecap && <ReaderCheckpoint book={bookId} page={currentPage} location={readingLocation.current}
        onClose={() => setShowRecap(false)} onJump={(page, cfi) => {
          setCurrentPage(page);
          setPdfPage(page);
          setPercentage(Math.min(100, Math.round(page / Math.max(1, totalPages) * 100)));
          if (cfi?.startsWith('epubcfi(')) renditionRef.current?.display(cfi).catch(() => {
            enqueueSnackbar('This ebook position could not be opened.', { variant: 'error' });
          });
        }} />}
    </div>
  );
};

export default Reader;
