import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  PiSparkleBold,
  PiCheckBold,
  PiArrowRightBold,
  PiXBold,
  PiBookOpenBold,
  PiFeatherBold,
  PiCrownBold,
  PiPlanetBold,
  PiCompassBold,
  PiQuotesBold,
  PiLightbulbBold,
  PiCoffeeBold,
  PiMoonStarsBold,
  PiBooksBold,
  PiPauseBold,
  PiPlayBold,
} from 'react-icons/pi';

const TASTE_GENRES = [
  {
    id: 'Fiction',
    label: 'Literary Fiction',
    desc: 'Character-driven worlds & prose',
    icon: PiFeatherBold,
    tint: 'from-[#F8E4DE]/60 to-[#FFFDF9]',
  },
  {
    id: 'Classic',
    label: 'Timeless Classics',
    desc: 'Gothic, Victorian & enduring canons',
    icon: PiCrownBold,
    tint: 'from-[#F4EBD9]/70 to-[#FFFDF9]',
  },
  {
    id: 'Sci-Fi',
    label: 'Sci-Fi & Speculative',
    desc: 'Dystopias & cosmic curiosity',
    icon: PiPlanetBold,
    tint: 'from-[#E6ECEB]/70 to-[#FFFDF9]',
  },
  {
    id: 'Philosophy',
    label: 'Philosophy & Essays',
    desc: 'Stoicism, meaning & quiet clarity',
    icon: PiCompassBold,
    tint: 'from-[#EFE6D8]/70 to-[#FFFDF9]',
  },
  {
    id: 'Biography',
    label: 'Memoir & Biography',
    desc: 'Lived stories & personal journeys',
    icon: PiQuotesBold,
    tint: 'from-[#F3E3E6]/70 to-[#FFFDF9]',
  },
  {
    id: 'Non-Fiction',
    label: 'Ideas & Craft',
    desc: 'History, psychology & deep work',
    icon: PiLightbulbBold,
    tint: 'from-[#EAE7DF]/70 to-[#FFFDF9]',
  },
];

const PACES = [
  {
    id: 'slow',
    label: 'Slow & Contemplative',
    desc: '15–20 pages a night with tea',
    icon: PiCoffeeBold,
    bars: 1,
  },
  {
    id: 'steady',
    label: 'Steady Daily Ritual',
    desc: '1–2 chapters every evening',
    icon: PiMoonStarsBold,
    bars: 2,
  },
  {
    id: 'voracious',
    label: 'Voracious Scholar',
    desc: 'Multiple books open at once',
    icon: PiBooksBold,
    bars: 3,
  },
];

const GOALS = [
  { count: 12, tag: '1 / month' },
  { count: 24, tag: '2 / month' },
  { count: 36, tag: '3 / month' },
  { count: 52, tag: '1 / week' },
];

const TOTAL_SECONDS = 10;

const OnboardingTastingModal = ({ isOpen, onClose, onComplete }) => {
  const [step, setStep] = useState(1);
  const [selectedGenres, setSelectedGenres] = useState(['Fiction']);
  const [pace, setPace] = useState('steady');
  const [goal, setGoal] = useState(24);
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS);
  const [timerPaused, setTimerPaused] = useState(false);

  const handleFinish = useCallback(() => {
    try {
      localStorage.setItem('pt_onboarding_done', 'true');
      localStorage.setItem('pt_reading_goal', String(goal));
      localStorage.setItem(
        'pt_onboarding_prefs',
        JSON.stringify({ genres: selectedGenres, pace, goal })
      );
    } catch {
      /* ignore storage errors */
    }
    if (onComplete) {
      onComplete({ genres: selectedGenres, pace, goal });
    }
    onClose();
  }, [goal, selectedGenres, pace, onComplete, onClose]);

  // Reset countdown whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setSecondsLeft(TOTAL_SECONDS);
      setTimerPaused(false);
    }
  }, [isOpen]);

  // Live 10-second countdown interval
  useEffect(() => {
    if (!isOpen || timerPaused) return;
    if (secondsLeft <= 0) {
      handleFinish();
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, timerPaused, secondsLeft, handleFinish]);

  if (!isOpen) return null;

  const toggleGenre = (id) => {
    setSelectedGenres((prev) => {
      if (prev.includes(id)) return prev.length > 1 ? prev.filter((g) => g !== id) : prev;
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const progressOffset = circumference * (1 - secondsLeft / TOTAL_SECONDS);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A120E]/65 backdrop-blur-md animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Personalize your reading sanctuary"
    >
      <div className="w-full max-w-3xl rounded-[28px] bg-[#FAF5EC] border border-[#DFCBB5] shadow-[0_32px_90px_-20px_rgba(24,14,10,0.55)] overflow-hidden relative flex flex-col md:flex-row">
        {/* Close / Skip Button */}
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.setItem('pt_onboarding_done', 'true');
            } catch {
              /* ignore */
            }
            onClose();
          }}
          aria-label="Skip personalization"
          className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-[#FFFDF9]/90 border border-[#E5D7C2] text-[#6E5F53] hover:text-[#8F1738] hover:border-[#8F1738]/40 flex items-center justify-center cursor-pointer transition-colors shadow-sm"
        >
          <PiXBold className="text-xs" />
        </button>

        {/* Left Editorial Dark Card Sidebar */}
        <aside className="w-full md:w-[248px] flex-shrink-0 bg-gradient-to-br from-[#281816] via-[#351721] to-[#1E1311] text-[#FAF5EC] p-6 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-[#8F1738]/25 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-12 -left-12 w-36 h-36 rounded-full bg-[#D2AD76]/15 blur-2xl pointer-events-none" />

          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[#F6D5C9] text-[10px] font-mono font-bold uppercase tracking-widest">
              <PiSparkleBold className="text-[#E6B87D]" />
              <span>Tasting Menu</span>
            </span>

            {/* 3-Step Segmented Bar */}
            <div className="mt-5 flex items-center gap-1.5">
              {[1, 2, 3].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStep(idx)}
                  aria-label={`Go to step ${idx}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === step
                      ? 'flex-[2] bg-[#E6B87D]'
                      : idx < step
                      ? 'flex-1 bg-[#8F1738]'
                      : 'flex-1 bg-white/20 hover:bg-white/35'
                  }`}
                />
              ))}
            </div>
            <p className="mt-2 text-[10px] font-mono uppercase tracking-widest text-[#D8C7B8]/80">
              Step 0{step} of 03
            </p>

            {/* Live Tasting Preview Summary */}
            <div className="mt-6 pt-5 border-t border-white/10 space-y-3 hidden md:block">
              <p className="text-[10px] font-mono uppercase tracking-widest text-[#E6B87D]">
                Your Curated Blend
              </p>
              <div className="flex flex-wrap gap-1.5">
                {selectedGenres.map((g) => (
                  <span
                    key={g}
                    className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-medium text-[#FAF5EC]"
                  >
                    {g}
                  </span>
                ))}
              </div>
              <div className="text-[11px] text-[#D8C7B8] flex items-center justify-between pt-1">
                <span className="opacity-75">Pace</span>
                <span className="font-medium capitalize text-[#FAF5EC]">{pace}</span>
              </div>
              <div className="text-[11px] text-[#D8C7B8] flex items-center justify-between">
                <span className="opacity-75">Annual Goal</span>
                <span className="font-medium text-[#FAF5EC]">{goal} books</span>
              </div>
            </div>
          </div>

          {/* Live 10-Second Countdown Ring */}
          <div className="relative z-10 mt-5 md:mt-6 pt-4 border-t border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="relative w-10 h-10 flex items-center justify-center">
                <svg className="w-10 h-10 -rotate-90" viewBox="0 0 40 40">
                  <circle
                    cx="20"
                    cy="20"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="20"
                    cy="20"
                    r={radius}
                    fill="none"
                    stroke="#E6B87D"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={progressOffset}
                    className="transition-[stroke-dashoffset] duration-700 ease-linear"
                  />
                </svg>
                <span className="absolute text-[11px] font-mono font-bold text-[#FAF5EC]">
                  {secondsLeft}s
                </span>
              </div>
              <div className="leading-tight">
                <span className="block text-[10px] font-mono uppercase tracking-wider text-[#E6B87D]">
                  {timerPaused ? 'Paused' : 'Quick Start'}
                </span>
                <span className="block text-[11px] text-[#D8C7B8]">
                  {timerPaused ? 'Take your time' : `Entering in ${secondsLeft}s`}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setTimerPaused((p) => !p)}
              title={timerPaused ? 'Resume 10s timer' : 'Pause 10s timer'}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-[#FAF5EC] cursor-pointer transition-colors"
            >
              {timerPaused ? <PiPlayBold className="text-[10px]" /> : <PiPauseBold className="text-[10px]" />}
            </button>
          </div>
        </aside>

        {/* Right Interactive Studio Panel */}
        <div className="flex-1 p-6 sm:p-8 flex flex-col justify-between text-left bg-[#FAF5EC]">
          <div>
            {step === 1 && (
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8F1738] font-bold">
                  01 &bull; Genre Palette
                </p>
                <h2 className="font-serif text-2xl sm:text-[26px] font-bold text-[#30221C] mt-1 leading-tight">
                  What stories pull you in?
                </h2>
                <p className="text-xs text-[#6E5F53] font-serif italic mt-1 mb-5">
                  Pick up to 3 genres to tune your Discover shelf &amp; Blind Date clues.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {TASTE_GENRES.map((g) => {
                    const active = selectedGenres.includes(g.id);
                    const Icon = g.icon;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => toggleGenre(g.id)}
                        className={`group p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 bg-gradient-to-br ${g.tint} ${
                          active
                            ? 'border-[#8F1738] ring-2 ring-[#8F1738]/15 shadow-sm -translate-y-0.5'
                            : 'border-[#E5D7C2] hover:border-[#C9A87C] hover:-translate-y-0.5'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
                            active
                              ? 'bg-[#8F1738] text-white'
                              : 'bg-[#FFFDF9] border border-[#E5D7C2] text-[#8F1738]'
                          }`}
                        >
                          <Icon className="text-sm" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="font-serif text-sm font-bold text-[#30221C] block leading-snug">
                            {g.label}
                          </span>
                          <span className="text-[11px] text-[#6E5F53] font-serif italic block truncate">
                            {g.desc}
                          </span>
                        </div>
                        {active && (
                          <span className="w-5 h-5 rounded-full bg-[#8F1738] text-white flex items-center justify-center flex-shrink-0 mt-0.5">
                            <PiCheckBold className="text-[10px]" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8F1738] font-bold">
                  02 &bull; Reading Rhythm
                </p>
                <h2 className="font-serif text-2xl sm:text-[26px] font-bold text-[#30221C] mt-1 leading-tight">
                  Choose your reading pace
                </h2>
                <p className="text-xs text-[#6E5F53] font-serif italic mt-1 mb-5">
                  We&rsquo;ll match parlour sprints and daily rituals to your rhythm.
                </p>

                <div className="space-y-3">
                  {PACES.map((p) => {
                    const active = pace === p.id;
                    const Icon = p.icon;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPace(p.id)}
                        className={`w-full p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          active
                            ? 'bg-[#FFFDF9] border-[#8F1738] ring-2 ring-[#8F1738]/15 shadow-sm'
                            : 'bg-[#FFFDF9]/75 border-[#E5D7C2] hover:border-[#C9A87C]'
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                              active
                                ? 'bg-[#8F1738] text-white'
                                : 'bg-[#F8E4DE]/60 text-[#8F1738]'
                            }`}
                          >
                            <Icon className="text-base" />
                          </div>
                          <div>
                            <span className="font-serif text-sm font-bold text-[#30221C] block">
                              {p.label}
                            </span>
                            <span className="text-xs text-[#6E5F53] font-serif italic">
                              {p.desc}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3].map((dot) => (
                            <span
                              key={dot}
                              className={`w-1.5 h-3.5 rounded-full ${
                                dot <= p.bars
                                  ? active
                                    ? 'bg-[#8F1738]'
                                    : 'bg-[#C9A87C]'
                                  : 'bg-[#E5D7C2]'
                              }`}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8F1738] font-bold">
                  03 &bull; Annual Ritual
                </p>
                <h2 className="font-serif text-2xl sm:text-[26px] font-bold text-[#30221C] mt-1 leading-tight">
                  Set your {new Date().getFullYear()} reading goal
                </h2>
                <p className="text-xs text-[#6E5F53] font-serif italic mt-1 mb-5">
                  Tracked live around your navbar avatar ring as you finish books.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {GOALS.map((g) => {
                    const active = goal === g.count;
                    return (
                      <button
                        key={g.count}
                        type="button"
                        onClick={() => setGoal(g.count)}
                        className={`py-5 px-3 rounded-2xl border text-center transition-all cursor-pointer relative overflow-hidden ${
                          active
                            ? 'bg-gradient-to-b from-[#8F1738] to-[#5B1028] text-white border-[#8F1738] shadow-lg -translate-y-0.5'
                            : 'bg-[#FFFDF9] text-[#30221C] border-[#E5D7C2] hover:border-[#C9A87C]'
                        }`}
                      >
                        <PiBookOpenBold
                          className={`mx-auto text-lg mb-1.5 ${
                            active ? 'text-[#E6B87D]' : 'text-[#8F1738]/75'
                          }`}
                        />
                        <span className="font-serif text-3xl font-bold block leading-none">
                          {g.count}
                        </span>
                        <span className="text-[10px] font-mono uppercase tracking-wider opacity-80 block mt-1.5">
                          Books / yr
                        </span>
                        <span
                          className={`inline-block mt-2 px-2 py-0.5 rounded-full text-[9px] font-mono ${
                            active ? 'bg-white/15 text-[#FAF5EC]' : 'bg-[#F4EBD9] text-[#6E5F53]'
                          }`}
                        >
                          {g.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Navigation Bar */}
          <div className="mt-7 pt-4 border-t border-[#E5D7C2] flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="px-4 py-2 rounded-full text-xs font-medium text-[#6E5F53] hover:text-[#30221C] hover:bg-[#E5D7C2]/30 cursor-pointer transition-colors"
              >
                &larr; Back
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="text-[11px] font-mono text-[#8C7A6B] hover:text-[#30221C] cursor-pointer transition-colors"
              >
                Skip for now
              </button>
            )}

            <div className="flex items-center gap-2">
              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className="h-10 px-6 rounded-full bg-[#8F1738] hover:bg-[#5B1028] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-sm transition-colors"
                >
                  <span>Continue</span>
                  <PiArrowRightBold className="text-xs" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinish}
                  className="h-10 px-6 rounded-full bg-[#8F1738] hover:bg-[#5B1028] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-md transition-colors"
                >
                  <span>Enter Sanctuary</span>
                  <PiCheckBold className="text-xs" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default OnboardingTastingModal;
