import { useState, useEffect, useMemo, useContext } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  PiXBold,
  PiSparkleBold,
  PiCompassBold,
  PiBookOpenBold,
  PiBookmarkSimpleBold,
  PiBookmarkSimpleFill,
  PiArrowRightBold,
  PiStarFill,
  PiArrowsClockwiseBold,
} from 'react-icons/pi';
import { ReadingListContext } from '../../context/ReadingListContext';
import { bookService } from '../../services/api';
import { getBookCoverUrl } from '../../utils/imageHelper';
import { playPageFlipSound, playRevealChime } from '../../utils/soundEffects';

const DNA_AXES = [
  { key: 'Fiction', label: 'Fiction' },
  { key: 'Sci-Fi', label: 'Sci-Fi' },
  { key: 'Philosophy', label: 'Philosophy' },
  { key: 'Classic', label: 'Classics' },
  { key: 'Biography', label: 'Biography' },
  { key: 'Non-Fiction', label: 'Craft & Ideas' },
];

const ARCHETYPES = {
  Fiction: { title: 'The Narrative Empath', desc: 'Drawn to character-rich worlds, emotional resonance, and lyrical prose.' },
  'Sci-Fi': { title: 'The Speculative Voyager', desc: 'Drawn to cosmic scale, alternate realities, and bold world-building.' },
  Philosophy: { title: 'The Nocturnal Philosopher', desc: 'Drawn to timeless inquiry, Stoic clarity, and questions of human meaning.' },
  Classic: { title: 'The Archival Aesthete', desc: 'Drawn to enduring canons, gothic atmosphere, and cloth-bound masterpieces.' },
  Biography: { title: 'The Chronicler of Lives', desc: 'Drawn to lived histories, resilience, and intimate human portraits.' },
  'Non-Fiction': { title: 'The Curator of Craft', desc: 'Drawn to sharp mental models, creative mastery, and enduring ideas.' },
};

const WHEEL_COLORS = [
  '#8F1738',
  '#FAF5EC',
  '#5B1028',
  '#F3EBDD',
  '#7A1A33',
  '#F8E4DE',
  '#30221C',
  '#EFE5D6',
];

const BookDnaRouletteModal = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { readingList, isBookSaved, toggleBook } = useContext(ReadingListContext);

  const [catalog, setCatalog] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [paceFilter, setPaceFilter] = useState('any'); // 'any' | 'quick' | 'weekend' | 'deep'
  const [moodFilter, setMoodFilter] = useState('dna'); // 'dna' | 'wildcard' | 'Fiction' | 'Sci-Fi' | 'Philosophy' | 'Classic'
  const [wheelAngle, setWheelAngle] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [pickedBook, setPickedBook] = useState(null);

  useEffect(() => {
    if (!isOpen || catalog.length > 0) return;
    setLoadingCatalog(true);
    bookService
      .getAll({ limit: 80 })
      .then((res) => {
        const items = res.data?.data || [];
        setCatalog(items);
        if (items.length > 0 && !pickedBook) {
          setPickedBook(items[0]);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingCatalog(false));
  }, [isOpen, catalog.length, pickedBook]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // Compute live 6-axis Book DNA scores from user's shelf (or catalog if shelf is empty)
  const dnaProfile = useMemo(() => {
    const source = readingList.length > 0 ? readingList : catalog;
    const counts = {};
    DNA_AXES.forEach((a) => {
      counts[a.key] = 0;
    });

    source.forEach((b) => {
      const cat = (b.category || '').trim();
      if (counts[cat] !== undefined) {
        counts[cat] += 1;
      } else {
        counts.Fiction += 0.5;
      }
    });

    const maxVal = Math.max(1, ...Object.values(counts));
    const axes = DNA_AXES.map((a) => {
      const raw = counts[a.key] || 0;
      const pct = Math.max(24, Math.min(100, Math.round((raw / maxVal) * 88 + 12)));
      return { ...a, count: raw, pct };
    });

    const sorted = [...axes].sort((a, b) => b.count - a.count);
    const topAxis = sorted[0] || axes[0];
    const archetype = ARCHETYPES[topAxis.key] || ARCHETYPES.Fiction;

    return {
      axes,
      topKeys: sorted.slice(0, 2).map((a) => a.key),
      archetype,
      basedOnShelf: readingList.length > 0,
    };
  }, [readingList, catalog]);

  // SVG Hexagonal Radar Polygon Coordinates
  const radarGeometry = useMemo(() => {
    const cx = 130;
    const cy = 118;
    const maxR = 76;

    const pointAt = (idx, scale) => {
      const angle = (Math.PI * 2 * idx) / 6 - Math.PI / 2;
      return {
        x: cx + Math.cos(angle) * maxR * scale,
        y: cy + Math.sin(angle) * maxR * scale,
      };
    };

    const rings = [0.33, 0.66, 1].map((s) =>
      DNA_AXES.map((_, i) => {
        const p = pointAt(i, s);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      }).join(' ')
    );

    const dataPoints = dnaProfile.axes.map((a, i) => pointAt(i, a.pct / 100));
    const polygon = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const labels = dnaProfile.axes.map((a, i) => {
      const p = pointAt(i, 1.24);
      return { ...a, x: p.x, y: p.y };
    });

    return { cx, cy, rings, dataPoints, polygon, labels, pointAt };
  }, [dnaProfile]);

  const handleSpin = () => {
    if (isSpinning || catalog.length === 0) return;
    playPageFlipSound();
    setIsSpinning(true);

    let candidates = [...catalog];
    if (paceFilter === 'quick') {
      const q = candidates.filter((b) => (b.pageCount || 260) <= 250);
      if (q.length > 0) candidates = q;
    } else if (paceFilter === 'weekend') {
      const w = candidates.filter((b) => (b.pageCount || 300) > 250 && (b.pageCount || 300) <= 400);
      if (w.length > 0) candidates = w;
    } else if (paceFilter === 'deep') {
      const d = candidates.filter((b) => (b.pageCount || 300) > 400);
      if (d.length > 0) candidates = d;
    }

    if (moodFilter === 'dna') {
      const dnaMatched = candidates.filter((b) => dnaProfile.topKeys.includes(b.category));
      if (dnaMatched.length > 0) candidates = dnaMatched;
    } else if (moodFilter !== 'wildcard') {
      const catMatched = candidates.filter(
        (b) => (b.category || '').toLowerCase() === moodFilter.toLowerCase()
      );
      if (catMatched.length > 0) candidates = catMatched;
    }

    // Avoid repeating same book consecutively if possible
    const pool =
      candidates.length > 1 && pickedBook
        ? candidates.filter((b) => b._id !== pickedBook._id)
        : candidates;
    const chosen = pool[Math.floor(Math.random() * pool.length)] || catalog[0];

    const extraTurns = 1080 + Math.floor(Math.random() * 360);
    setWheelAngle((prev) => prev + extraTurns);

    setTimeout(() => {
      setPickedBook(chosen);
      setIsSpinning(false);
      playRevealChime();
    }, 1150);
  };

  if (!isOpen) return null;

  const pickedCover = pickedBook
    ? getBookCoverUrl(pickedBook.image, pickedBook.title, pickedBook.isbn)
    : null;
  const pickedAxis = pickedBook
    ? dnaProfile.axes.find((a) => a.key === pickedBook.category)
    : null;
  const dnaMatchScore = pickedAxis ? Math.min(99, Math.max(68, pickedAxis.pct + 12)) : 86;
  const isSaved = pickedBook ? isBookSaved(pickedBook._id) : false;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#140E0A]/60 backdrop-blur-sm animate-fade-in overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Book DNA and Reading Roulette"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[980px] rounded-3xl bg-[#FAF5EC] border border-[#DFCBB5] shadow-[0_28px_80px_rgba(20,14,10,0.4)] overflow-hidden my-4 grid grid-cols-1 lg:grid-cols-12"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Book DNA & Roulette"
          className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-[#FFFDF9] hover:bg-[#8F1738] text-[#5C4A42] hover:text-white border border-[#E5D7C2] flex items-center justify-center transition-colors cursor-pointer"
        >
          <PiXBold className="text-xs" />
        </button>

        {/* LEFT COLUMN: BOOK DNA / TASTE MAP */}
        <div className="lg:col-span-5 p-6 sm:p-7 bg-[#FFFDF9] border-b lg:border-b-0 lg:border-r border-[#E5D7C2] flex flex-col justify-between text-left">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F8E4DE] text-[#8F1738] font-mono text-[10px] font-bold uppercase tracking-[0.18em] mb-3">
              <PiCompassBold className="text-xs" />
              <span>Book DNA &bull; Taste Map</span>
            </span>

            <h2 className="font-serif text-2xl font-bold text-[#30221C] leading-tight">
              {dnaProfile.archetype.title}
            </h2>
            <p className="text-xs font-serif italic text-[#6E5F53] mt-1 leading-relaxed">
              {dnaProfile.archetype.desc}
            </p>

            {/* Hexagonal Radar SVG */}
            <div className="my-4 flex items-center justify-center">
              <svg viewBox="0 0 260 236" className="w-full max-w-[260px] h-auto select-none">
                {radarGeometry.rings.map((pts, i) => (
                  <polygon
                    key={i}
                    points={pts}
                    fill="none"
                    stroke="#E5D7C2"
                    strokeWidth={i === 2 ? '1.5' : '1'}
                    strokeDasharray={i < 2 ? '3 3' : undefined}
                  />
                ))}

                {DNA_AXES.map((_, i) => {
                  const outer = radarGeometry.pointAt(i, 1);
                  return (
                    <line
                      key={i}
                      x1={radarGeometry.cx}
                      y1={radarGeometry.cy}
                      x2={outer.x}
                      y2={outer.y}
                      stroke="#EFE5D6"
                      strokeWidth="1"
                    />
                  );
                })}

                <polygon
                  points={radarGeometry.polygon}
                  fill="rgba(143, 23, 56, 0.2)"
                  stroke="#8F1738"
                  strokeWidth="2"
                />

                {radarGeometry.dataPoints.map((p, i) => (
                  <circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r="3.5"
                    fill="#8F1738"
                    stroke="#FFFDF9"
                    strokeWidth="1.5"
                  />
                ))}

                {radarGeometry.labels.map((l) => (
                  <text
                    key={l.key}
                    x={l.x}
                    y={l.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontFamily="sans-serif"
                    fontSize="9.5"
                    fontWeight="600"
                    fill="#5C4A42"
                  >
                    {l.label}
                  </text>
                ))}
              </svg>
            </div>
          </div>

          <div className="pt-3 border-t border-[#EFE5D6] flex items-center justify-between text-[11px] font-mono text-[#7A6C60]">
            <span>
              {dnaProfile.basedOnShelf
                ? `Synced from ${readingList.length} shelf books`
                : 'Catalog baseline (save books to personalize)'}
            </span>
            <span className="text-[#8F1738] font-bold">
              {dnaProfile.topKeys.join(' + ')}
            </span>
          </div>
        </div>

        {/* RIGHT COLUMN: READING ROULETTE */}
        <div className="lg:col-span-7 p-6 sm:p-7 bg-[#FAF5EC] flex flex-col justify-between text-left">
          <div>
            <div className="flex items-center justify-between gap-2 pr-8 mb-3">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8F1738] font-bold block">
                  Serendipity Wheel
                </span>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#30221C]">
                  Reading Roulette
                </h3>
              </div>
            </div>

            {/* Filter Pills: Pace + Mood */}
            <div className="space-y-2 mb-5">
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { id: 'any', label: 'Any Length' },
                  { id: 'quick', label: 'Quick (<250p)' },
                  { id: 'weekend', label: 'Weekend (250–400p)' },
                  { id: 'deep', label: 'Deep Dive (400p+)' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPaceFilter(p.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer border ${
                      paceFilter === p.id
                        ? 'bg-[#30221C] text-[#FAF5EC] border-[#30221C]'
                        : 'bg-[#FFFDF9] text-[#5C4A42] border-[#E5D7C2] hover:border-[#D2AD76]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { id: 'dna', label: '✦ Match My DNA' },
                  { id: 'wildcard', label: 'Wildcard' },
                  { id: 'Fiction', label: 'Fiction' },
                  { id: 'Sci-Fi', label: 'Sci-Fi' },
                  { id: 'Philosophy', label: 'Philosophy' },
                  { id: 'Classic', label: 'Classic' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMoodFilter(m.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer border ${
                      moodFilter === m.id
                        ? 'bg-[#8F1738] text-[#FAF5EC] border-[#8F1738]'
                        : 'bg-[#FFFDF9] text-[#5C4A42] border-[#E5D7C2] hover:border-[#D2AD76]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Wheel + Result Split */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              {/* Animated SVG Roulette Wheel */}
              <div className="sm:col-span-5 flex flex-col items-center">
                <div className="relative w-40 h-40">
                  {/* Top Brass Pointer */}
                  <div
                    className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[7px] border-r-[7px] border-t-[12px] border-l-transparent border-r-transparent border-t-[#D2AD76] drop-shadow"
                    aria-hidden="true"
                  />

                  <svg
                    viewBox="0 0 160 160"
                    className="w-full h-full drop-shadow-md"
                    style={{
                      transform: `rotate(${wheelAngle}deg)`,
                      transition: 'transform 1.15s cubic-bezier(0.12, 0.85, 0.2, 1)',
                    }}
                  >
                    {WHEEL_COLORS.map((color, idx) => {
                      const a0 = (idx * 45 * Math.PI) / 180;
                      const a1 = ((idx + 1) * 45 * Math.PI) / 180;
                      const x1 = 80 + 74 * Math.cos(a0);
                      const y1 = 80 + 74 * Math.sin(a0);
                      const x2 = 80 + 74 * Math.cos(a1);
                      const y2 = 80 + 74 * Math.sin(a1);
                      return (
                        <path
                          key={idx}
                          d={`M 80 80 L ${x1} ${y1} A 74 74 0 0 1 ${x2} ${y2} Z`}
                          fill={color}
                          stroke="#D2AD76"
                          strokeWidth="1"
                        />
                      );
                    })}
                    <circle cx="80" cy="80" r="18" fill="#FFFDF9" stroke="#D2AD76" strokeWidth="2.5" />
                  </svg>

                  <button
                    type="button"
                    onClick={handleSpin}
                    disabled={isSpinning || loadingCatalog}
                    aria-label="Spin reading roulette"
                    className="absolute inset-0 m-auto w-9 h-9 rounded-full bg-[#8F1738] hover:bg-[#5B1028] text-white flex items-center justify-center shadow-sm cursor-pointer transition-transform active:scale-90"
                  >
                    <PiArrowsClockwiseBold className={`text-sm ${isSpinning ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSpin}
                  disabled={isSpinning || loadingCatalog}
                  className="mt-3 h-9 px-5 rounded-full bg-[#8F1738] hover:bg-[#5B1028] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer transition-all active:scale-95"
                >
                  <PiSparkleBold className="text-xs text-[#D2AD76]" />
                  <span>{isSpinning ? 'Spinning...' : 'Spin Wheel'}</span>
                </button>
              </div>

              {/* Picked Book Card */}
              <div className="sm:col-span-7">
                {loadingCatalog ? (
                  <div className="p-6 rounded-2xl bg-[#FFFDF9] border border-[#E5D7C2] text-center text-xs font-serif italic text-[#7A6C60]">
                    Loading sanctuary catalog...
                  </div>
                ) : pickedBook ? (
                  <div className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#E5D7C2] shadow-sm space-y-3">
                    <div className="flex gap-3.5">
                      <div className="w-16 h-24 rounded-xl overflow-hidden bg-[#E5D7C2] flex-shrink-0 shadow-xs">
                        {pickedCover && (
                          <img
                            src={pickedCover}
                            alt={pickedBook.title}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F8E4DE] text-[#8F1738] font-mono text-[10px] font-bold">
                          {dnaMatchScore}% DNA Match
                        </span>
                        <h4 className="font-serif text-base font-bold text-[#30221C] leading-snug line-clamp-2 mt-1">
                          {pickedBook.title}
                        </h4>
                        <p className="text-xs text-[#6E5F53] truncate mt-0.5">
                          by {pickedBook.author}
                        </p>
                        <div className="flex items-center gap-2 text-[10.5px] font-mono text-[#7A6C60] mt-1">
                          <span>{pickedBook.category || 'Fiction'}</span>
                          <span>&bull;</span>
                          <span>{pickedBook.pageCount ? `${pickedBook.pageCount}p` : 'Classic'}</span>
                          {pickedBook.averageRating > 0 && (
                            <>
                              <span>&bull;</span>
                              <span className="inline-flex items-center gap-0.5 text-[#30221C] font-semibold">
                                <PiStarFill className="text-[#D2AD76] text-[10px]" />
                                {pickedBook.averageRating.toFixed(1)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-[#EFE5D6] flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          navigate(`/read/${pickedBook._id}`);
                        }}
                        className="h-8 px-3.5 rounded-full bg-[#8F1738] hover:bg-[#5B1028] text-white text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <PiBookOpenBold className="text-xs" />
                        <span>Read Now</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          navigate(`/books/details/${pickedBook._id}`);
                        }}
                        className="h-8 px-3 rounded-full bg-[#FAF5EC] hover:bg-[#F3EBDD] border border-[#E5D7C2] text-[#30221C] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <span>Details</span>
                        <PiArrowRightBold className="text-[10px]" />
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleBook(pickedBook)}
                        className={`h-8 px-3 rounded-full border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                          isSaved
                            ? 'bg-[#F8E4DE] text-[#8F1738] border-[#8F1738]/25'
                            : 'bg-[#FFFDF9] text-[#5C4A42] border-[#E5D7C2] hover:border-[#D2AD76]'
                        }`}
                      >
                        {isSaved ? (
                          <>
                            <PiBookmarkSimpleFill className="text-xs" />
                            <span>Saved</span>
                          </>
                        ) : (
                          <>
                            <PiBookmarkSimpleBold className="text-xs" />
                            <span>Save</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default BookDnaRouletteModal;
