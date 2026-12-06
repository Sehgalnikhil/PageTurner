import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PiSparkleBold,
  PiBookOpenBold,
  PiClockBold,
  PiPenNibBold,
  PiFeatherBold,
  PiShareNetworkBold,
  PiCaretLeftBold,
  PiCaretRightBold,
  PiArrowLeftBold,
} from 'react-icons/pi';
import { useSnackbar } from 'notistack';
import Navbar from '../components/Navbar';
import Footer from '../components/layout/Footer';
import { communityService } from '../services/api';
import { AuthContext } from '../context/AuthContext';
import { playPageFlipSound, playRevealChime } from '../utils/soundEffects';

const Wrapped = () => {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { enqueueSnackbar } = useSnackbar();

  const [wrapped, setWrapped] = useState(null);
  const [loading, setLoading] = useState(true);
  const [slideIndex, setSlideIndex] = useState(0);
  const year = new Date().getFullYear();

  useEffect(() => {
    let mounted = true;
    communityService
      .getWrapped(year)
      .then((res) => {
        if (mounted) {
          setWrapped(res.data);
          playRevealChime();
        }
      })
      .catch(() => {
        if (mounted) {
          setWrapped({
            year,
            username: user?.username || 'Sanctuary Reader',
            persona: 'Your Story Begins',
            personaDesc: 'Open any volume in the Sanctuary Reader or inscribe reflections to build your live literary archive.',
            booksFinished: 0,
            booksInProgress: 0,
            pagesTurned: 0,
            readingHours: 0,
            highlightsCount: 0,
            reflectionsCount: 0,
            topGenres: [],
            favoriteHighlight: null,
            sanctuaryXp: user?.sanctuaryXp || 0,
          });
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [year]);

  const slides = wrapped
    ? [
        {
          eyebrow: `PageTurner Wrapped • ${wrapped.year}`,
          title: `Your Literary Year, ${wrapped.username}`,
          accent: wrapped.persona,
          body: wrapped.personaDesc,
          stat: `${wrapped.sanctuaryXp} Sanctuary XP`,
          icon: PiSparkleBold,
        },
        {
          eyebrow: 'Pages & Hours',
          title: `${wrapped.booksFinished} Volumes Completed`,
          accent: `${wrapped.pagesTurned.toLocaleString()} Pages Turned`,
          body: `You spent ${wrapped.readingHours} quiet hours immersed in stories, with ${wrapped.booksInProgress} volumes currently open on your desk.`,
          stat: `${wrapped.readingHours}h Total Reading`,
          icon: PiBookOpenBold,
        },
        {
          eyebrow: 'Atmospheres & Genres',
          title: `Most Drawn to ${wrapped.topGenres?.[0]?.genre || 'Classics'}`,
          accent: wrapped.topGenres?.map((g) => g.genre).join(' · ') || 'Fiction · Classics',
          body: 'Your shelf reveals a taste for enduring prose, layered characters, and worlds worth lingering inside.',
          stat: `${wrapped.topGenres?.length || 3} Core Canons`,
          icon: PiClockBold,
        },
        {
          eyebrow: 'Marginalia & Salon Voice',
          title: `${wrapped.highlightsCount} Passages Preserved`,
          accent: `${wrapped.reflectionsCount} Salon Reflections Shared`,
          body: wrapped.favoriteHighlight
            ? `A line that stayed with you: ${wrapped.favoriteHighlight}`
            : 'Every highlight and margin note added texture to the PageTurner community.',
          stat: 'Scribe & Curator',
          icon: PiPenNibBold,
        },
      ]
    : [];

  const currentSlide = slides[slideIndex];
  const SlideIcon = currentSlide?.icon || PiSparkleBold;

  const handleShare = () => {
    const summary = `My ${year} PageTurner Wrapped: ${wrapped?.persona} • ${wrapped?.booksFinished} books finished, ${wrapped?.pagesTurned} pages turned!`;
    navigator.clipboard?.writeText(summary);
    enqueueSnackbar('Copied your PageTurner Wrapped summary to clipboard!', { variant: 'success' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F2E9] text-[#32221D]">
      <Navbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-10 flex flex-col items-center justify-center">
        <div className="w-full flex items-center justify-between mb-5">
          <button
            type="button"
            onClick={() => navigate('/community')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#827363] hover:text-[#812638] cursor-pointer"
          >
            <PiArrowLeftBold />
            <span>Back to Salon</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="px-4 py-1.5 rounded-full bg-[#FFFCF6] border border-[#E9DDCC] hover:border-[#812638] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <PiShareNetworkBold className="text-[#812638]" />
            <span>Share Wrapped</span>
          </button>
        </div>

        {loading || !currentSlide ? (
          <div className="w-full p-16 rounded-3xl bg-[#FFFCF6] border border-[#E9DDCC] text-center font-serif italic text-[#827363]">
            Compiling your {year} reading archive...
          </div>
        ) : (
          <div className="w-full rounded-3xl bg-[#FFFCF6] border-2 border-[#E9DDCC] shadow-[0_18px_50px_rgba(50,34,29,0.08)] p-8 sm:p-12 text-center relative overflow-hidden">
            {/* Slide Progress Dots */}
            <div className="flex items-center justify-center gap-2 mb-8">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    playPageFlipSound();
                    setSlideIndex(idx);
                  }}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === slideIndex ? 'w-8 bg-[#812638]' : 'w-2 bg-[#E9DDCC]'
                  }`}
                />
              ))}
            </div>

            <div className="w-14 h-14 rounded-full bg-[#812638]/10 text-[#812638] flex items-center justify-center mx-auto mb-5">
              <SlideIcon className="text-2xl" />
            </div>

            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#B18A51] font-bold block mb-2">
              {currentSlide.eyebrow}
            </span>

            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#32221D] leading-tight">
              {currentSlide.title}
            </h1>

            <p className="font-serif italic text-xl sm:text-2xl text-[#812638] mt-3">
              {currentSlide.accent}
            </p>

            <p className="text-sm text-[#63554A] max-w-lg mx-auto mt-5 leading-relaxed">
              {currentSlide.body}
            </p>

            <div className="mt-7 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#F7F2E9] border border-[#E9DDCC] font-mono text-xs font-semibold text-[#32221D]">
              <PiFeatherBold className="text-[#812638]" />
              <span>{currentSlide.stat}</span>
            </div>

            {/* Slide Navigation */}
            <div className="mt-10 pt-6 border-t border-[#E9DDCC] flex items-center justify-between">
              <button
                type="button"
                disabled={slideIndex === 0}
                onClick={() => {
                  playPageFlipSound();
                  setSlideIndex((i) => Math.max(0, i - 1));
                }}
                className="px-4 py-2 rounded-full border border-[#E9DDCC] disabled:opacity-35 text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <PiCaretLeftBold />
                <span>Previous</span>
              </button>

              <span className="font-mono text-[11px] text-[#827363]">
                {slideIndex + 1} / {slides.length}
              </span>

              <button
                type="button"
                onClick={() => {
                  playPageFlipSound();
                  setSlideIndex((i) => (i + 1) % slides.length);
                }}
                className="px-5 py-2 rounded-full bg-[#812638] hover:bg-[#6A1F2E] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <span>{slideIndex === slides.length - 1 ? 'Replay' : 'Next'}</span>
                <PiCaretRightBold />
              </button>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default Wrapped;
