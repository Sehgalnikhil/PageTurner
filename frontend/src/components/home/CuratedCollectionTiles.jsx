import React, { useRef } from 'react';
import { PiXBold, PiArrowRightBold, PiCaretLeftBold, PiCaretRightBold, PiPlusBold, PiCaretRight, PiSparkleBold } from 'react-icons/pi';
import { Link } from 'react-router-dom';

// 6 Distinct, high-quality, authentic curated atmospheric collections with clean photography
export const COLLECTIONS_DATA = [
  {
    id: 'dark-academia',
    motif: '🌙',
    vol: 'I',
    title: 'Dark Academia',
    subtitle: 'Gothic obsession & intellectual desire.',
    keywords: ['secret history', 'dorian', 'villains', 'babel', 'crime and punishment', 'frankenstein'],
    fallbackCategory: 'Fiction',
    theme: 'dark',
    bgImage: '/images/atmospheres/clean_dark_academia.jpg',
  },
  {
    id: 'mind-bending',
    motif: '☀️',
    vol: 'II',
    title: 'Mind-Bending Fiction',
    subtitle: 'Dystopias & cosmic curiosity.',
    keywords: ['dune', '1984', 'brave new world', 'fahrenheit', 'klara', 'solitude'],
    fallbackCategory: 'Sci-Fi',
    theme: 'dark',
    bgImage: '/images/atmospheres/clean_mind_bending.jpg',
  },
  {
    id: 'ideas-startups',
    motif: '📚',
    vol: 'III',
    title: 'Ideas & Startups',
    subtitle: 'Business, creativity & world-building ideas.',
    keywords: ['zero to one', 'hard thing', 'startup', 'atomic habits', 'steve jobs', 'thinking, fast', 'good to great'],
    fallbackCategory: 'Non-Fiction',
    theme: 'dark',
    bgImage: '/images/atmospheres/clean_ideas_startups.jpg',
  },
  {
    id: 'perspective-shifts',
    motif: '⛰️',
    vol: 'IV',
    title: 'Perspective Shifts',
    subtitle: 'Philosophy & human experience.',
    keywords: ['meditations', 'meaning', 'sapiens', 'mockingbird', 'metamorphosis', 'thinking'],
    fallbackCategory: 'Non-Fiction',
    theme: 'dark',
    bgImage: '/images/atmospheres/clean_perspective_shifts.jpg',
  },
  {
    id: 'late-night',
    motif: '🛏️',
    vol: 'V',
    title: 'Late-Night Reads',
    subtitle: 'Page-turners read past midnight.',
    keywords: ['great gatsby', 'shadow of the wind', 'norwegian wood', 'bell jar', 'stoner', 'kafka on the shore'],
    fallbackCategory: 'Fiction',
    theme: 'dark',
    bgImage: '/images/atmospheres/clean_late_night.jpg',
  },
  {
    id: 'personal-growth',
    motif: '🖋️',
    vol: 'VI',
    title: 'Personal Growth & Craft',
    subtitle: 'Habits, mastery & clearer thinking.',
    keywords: ['atomic habits', 'deep work', 'grit', 'mastery', 'alchemist', 'craft', 'art of'],
    fallbackCategory: 'Non-Fiction',
    theme: 'dark',
    bgImage: '/images/atmospheres/clean_personal_growth.jpg',
  },
];

const CuratedCollectionTiles = ({
  selectedMood,
  onSelectMood,
  onClearMood,
  totalBooks = 21,
}) => {
  const carouselRef = useRef(null);

  const scrollLeft = () => {
    if (carouselRef.current) {
      carouselRef.current.scrollBy({ left: -320, behavior: 'smooth' });
    }
  };

  const scrollRight = () => {
    if (carouselRef.current) {
      carouselRef.current.scrollBy({ left: 320, behavior: 'smooth' });
    }
  };

  return (
    <section id="curated-collections" className="mb-12 scroll-mt-24 scroll-reveal-section">
      {/* 1. EDITORIAL SECTION HEADER */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[#8D263B] font-bold mb-1">
            <span>🌿</span>
            <span>Curated Moodboards</span>
          </span>
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <h2 className="font-serif text-2xl sm:text-[28px] font-bold text-[#2A1E17] tracking-tight">
              Curated Atmospheres
            </h2>
            <span className="text-xs sm:text-sm text-[#7A6C60] font-serif italic">
              Select a reading mood to filter the sanctuary
            </span>
          </div>
        </div>

        {/* Action Controls Group */}
        <div className="flex items-center gap-2 flex-wrap">
          {selectedMood && (
            <button
              type="button"
              onClick={onClearMood}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#8D263B]/10 text-[#8D263B] hover:bg-[#8D263B]/20 text-xs font-medium transition-colors shadow-2xs cursor-pointer"
            >
              <span>Reset &ldquo;{selectedMood.title}&rdquo;</span>
              <PiXBold className="text-xs" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('discovery-catalog');
              el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="h-8 px-3.5 rounded-full bg-[#FFFDF9] border border-[#DFCBB5] text-xs font-serif text-[#302A27] flex items-center gap-1.5 shadow-2xs cursor-pointer hover:border-[#8D263B]/50 hover:bg-[#FAF8F5] transition-colors"
            title="Jump to full book catalog"
          >
            <span className="font-medium text-[#2C1E18]">
              Explore {totalBooks} {totalBooks === 1 ? 'work' : 'works'}
            </span>
            <PiArrowRightBold className="text-[10px] text-[#8D263B] rotate-90" />
          </button>

          <Link
            to="/books/create"
            className="h-8 px-4 rounded-full bg-gradient-to-r from-[#7D1D2D] to-[#6B1829] hover:from-[#8D263B] hover:to-[#7B1D30] text-[#FFFDF9] text-xs font-medium flex items-center gap-1.5 transition-all shadow-[0_2px_8px_rgba(125,29,45,0.25)] hover:shadow-[0_4px_12px_rgba(125,29,45,0.35)] group"
          >
            <PiPlusBold className="text-xs transition-transform duration-300 group-hover:rotate-90" />
            <span>Add Story</span>
          </Link>

          <div className="flex lg:hidden items-center gap-1.5 ml-1">
            <button
              type="button"
              onClick={scrollLeft}
              aria-label="Previous atmospheric collections"
              className="w-8 h-8 rounded-full bg-[#FFFDF9] hover:bg-[#F7F3EC] border border-[#DFCBB5] flex items-center justify-center text-xs text-[#302A27] hover:text-[#8D263B] shadow-2xs transition-colors cursor-pointer"
            >
              <PiCaretLeftBold />
            </button>
            <button
              type="button"
              onClick={scrollRight}
              aria-label="Next atmospheric collections"
              className="w-8 h-8 rounded-full bg-[#FFFDF9] hover:bg-[#F7F3EC] border border-[#DFCBB5] flex items-center justify-center text-xs text-[#302A27] hover:text-[#8D263B] shadow-2xs transition-colors cursor-pointer"
            >
              <PiCaretRightBold />
            </button>
          </div>
        </div>
      </div>

      {/* 2. FRAMED GALLERY LOOKBOOK CARDS: Clean Photography + Warm Vellum Caption Plate */}
      <div
        ref={carouselRef}
        className="stagger-grid flex lg:grid lg:grid-cols-6 gap-3.5 sm:gap-4 overflow-x-auto lg:overflow-x-visible pb-3 lg:pb-0 scroll-smooth snap-x snap-mandatory scrollbar-none"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {COLLECTIONS_DATA.map((col, idx) => {
          const isSelected = selectedMood?.id === col.id;

          return (
            <button
              key={col.id}
              type="button"
              onClick={() => onSelectMood(col)}
              style={{ '--stagger-index': idx }}
              className={`group text-left rounded-3xl p-2 flex flex-col justify-between transition-all duration-300 ease-out border w-[235px] sm:w-[245px] lg:w-auto flex-shrink-0 snap-start cursor-pointer ${
                isSelected
                  ? 'bg-[#FDF6EE] border-[#8D263B] ring-2 ring-[#8D263B]/25 -translate-y-1.5 shadow-[0_16px_34px_rgba(141,38,59,0.18)]'
                  : 'bg-[#FFFDF9] border-[#E5D7C2] shadow-[0_4px_16px_rgba(48,35,31,0.05)] hover:-translate-y-1.5 hover:border-[#C6A16B] hover:shadow-[0_14px_28px_rgba(48,35,31,0.12)] active:translate-y-0'
              }`}
            >
              {/* Top Framed Photo Window (Unobstructed Artwork) */}
              <div className="relative w-full h-[142px] sm:h-[152px] rounded-2xl overflow-hidden bg-[#261B15]">
                <img
                  src={col.bgImage}
                  alt={col.title}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-108"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/15 pointer-events-none" />

                {/* Corner Volume Stamp */}
                <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFFDF9]/90 backdrop-blur-sm border border-[#E5D7C2] text-[10px] font-mono font-bold text-[#30231F] shadow-xs">
                  <span className="leading-none">{col.motif}</span>
                  <span>Vol. {col.vol}</span>
                </span>

                {isSelected && (
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#8D263B] text-[#FFFDF9] font-mono text-[9px] font-bold uppercase tracking-wider shadow-sm">
                    Active
                  </span>
                )}
              </div>

              {/* Bottom Vellum Editorial Caption Plate */}
              <div className="px-2 pt-3 pb-1.5 flex-1 flex flex-col justify-between">
                <div>
                  <h3
                    className={`font-serif text-[16px] font-bold leading-snug line-clamp-1 transition-colors ${
                      isSelected
                        ? 'text-[#8D263B]'
                        : 'text-[#2A1E17] group-hover:text-[#8D263B]'
                    }`}
                  >
                    {col.title}
                  </h3>
                  <p className="text-[11.5px] leading-snug line-clamp-2 font-serif italic text-[#6E5F53] mt-1">
                    {col.subtitle}
                  </p>
                </div>

                <div className="mt-3 pt-2 border-t border-[#EFE5D6] flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#8C7A6B] font-semibold">
                    {col.fallbackCategory}
                  </span>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] transition-all duration-300 ${
                      isSelected
                        ? 'bg-[#8D263B] text-white'
                        : 'bg-[#F3EBDD] text-[#5C4A42] group-hover:bg-[#8D263B] group-hover:text-white group-hover:translate-x-0.5'
                    }`}
                  >
                    <PiArrowRightBold />
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default CuratedCollectionTiles;
