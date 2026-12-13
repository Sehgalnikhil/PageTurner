import { useCallback, useContext, useState, useEffect, useId, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  PiBooksBold,
  PiPlusBold,
  PiSignOutBold,
  PiFileArrowDownBold,
  PiListBold,
  PiXBold,
  PiMagnifyingGlassBold,
  PiSpeakerHighBold,
  PiCloudRainBold,
  PiFlameBold,
  PiClockBold,
  PiCompassBold,
  PiStackBold,
  PiBookOpenBold,
  PiCrownBold,
  PiSparkleBold,
  PiArrowRightBold,
  PiCaretDownBold,
  PiHouseBold,
  PiColumnsBold,
  PiSunBold,
  PiMoonBold,
  PiIdentificationCardBold,
} from 'react-icons/pi';
import { AuthContext } from '../context/AuthContext';
import { ReadingListContext } from '../context/ReadingListContext';
import { useTheme } from '../context/ThemeContext';
import { adminService, bookService } from '../services/api';
import { startAmbientSound, stopAmbientSound } from '../utils/soundEffects';
import { useLiveStream } from '../utils/liveEvents';
import ScrollProgress from './layout/ScrollProgress';
import CommandKModal from './common/CommandKModal';
import ReaderPassportModal from './ReaderPassportModal';
import AtmosphereDrawer from './common/AtmosphereDrawer';

import BookplateModal from './home/BookplateModal';
import BlindDateModal from './home/BlindDateModal';

const soundscapes = {
  off: { label: 'Soundscape', icon: PiSpeakerHighBold },
  rain: { label: 'Rain', icon: PiCloudRainBold },
  fireplace: { label: 'Hearth', icon: PiFlameBold },
  clock: { label: 'Clock', icon: PiClockBold },
};

const Navbar = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showCommandK, setShowCommandK] = useState(false);
  const [showBookplate, setShowBookplate] = useState(false);
  const [showSurprise, setShowSurprise] = useState(false);
  const closeCommandK = useCallback(() => setShowCommandK(false), []);
  const [showPassport, setShowPassport] = useState(false);
  const [showAtmosphereDrawer, setShowAtmosphereDrawer] = useState(false);
  const [ambientSound, setAmbientSound] = useState('off'); // 'off' | 'rain' | 'fireplace' | 'clock'
  const [announcement, setAnnouncement] = useState(null);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const { user, logout, isAdmin } = useContext(AuthContext);
  const { count: bookmarkCount, readingList, setIsDrawerOpen } = useContext(ReadingListContext);
  const { theme, cycleTheme } = useTheme();
  const location = useLocation();
  const accountPanelId = useId();
  const accountButton = useRef(null);
  const sound = soundscapes[ambientSound];
  const SoundIcon = sound.icon;
  const ThemeIcon = theme === 'midnight' ? PiMoonBold : theme === 'candlelight' ? PiFlameBold : PiSunBold;
  const searchShortcut = /Mac|iPad|iPhone/.test(navigator.userAgent) ? '⌘ K' : 'Ctrl K';

  const readingGoal = user?.readingGoal || Number(localStorage.getItem('pt_reading_goal')) || 24;
  const finishedCount = Array.isArray(readingList)
    ? readingList.filter((b) => b.status === 'finished').length
    : 0;
  const goalPct = Math.min(1, Math.max(0, finishedCount / Math.max(1, readingGoal)));
  const ringCircumference = 2 * Math.PI * 15;
  const ringOffset = ringCircumference * (1 - goalPct);

  // Real-time SSE connection & live announcement sync
  useLiveStream({
    'announcement:updated': (payload) => {
      if (payload?.announcement) {
        setAnnouncement(payload.announcement);
        setAnnouncementDismissed(false);
      }
    },
  });

  // Load public broadcast banner
  useEffect(() => {
    adminService
      .getPublicAnnouncement()
      .then((res) => {
        if (res?.data?.announcement?.active) {
          setAnnouncement(res.data.announcement);
        }
      })
      .catch(() => { });
  }, []);

  // Global Command-K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key?.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandK((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const onStop = () => setAmbientSound('off');
    const onDocClick = () => setAccountMenuOpen(false);
    window.addEventListener('pt:ambient-stopped', onStop);
    if (accountMenuOpen) window.addEventListener('click', onDocClick);
    return () => {
      window.removeEventListener('pt:ambient-stopped', onStop);
      window.removeEventListener('click', onDocClick);
    };
  }, [accountMenuOpen]);

  const handleCycleAmbient = () => {
    let next = 'off';
    if (ambientSound === 'off') {
      next = 'rain';
      startAmbientSound('rain', 0.25);
    } else if (ambientSound === 'rain') {
      next = 'fireplace';
      startAmbientSound('fireplace', 0.35);
    } else if (ambientSound === 'fireplace') {
      next = 'clock';
      startAmbientSound('clock', 0.35);
    } else {
      next = 'off';
      stopAmbientSound();
    }
    setAmbientSound(next);
    window.dispatchEvent(new CustomEvent('pt:ambient-changed', { detail: { vibe: next } }));
  };

  const isDiscoverActive = location.pathname === '/';

  return (
    <>
      {/* 0. SITE-WIDE BROADCAST BANNER (CURATOR ANNOUNCEMENTS) */}
      {announcement?.active && !announcementDismissed && (
        <div
          data-tone={announcement.tone}
          className={`site-announcement w-full py-2 px-4 text-xs flex items-center justify-between relative transition-all duration-300 z-50 ${announcement.tone === 'burgundy'
            ? 'bg-gradient-to-r from-[#570D25] via-[#8F1738] to-[#570D25] text-[#FAF6EE] border-b border-[#570D25]/50 shadow-xs'
            : announcement.tone === 'amber'
              ? 'bg-[#FAF5ED] text-[#302A27] border-b border-[#E8DED1] shadow-2xs'
              : 'bg-gradient-to-r from-[#141118] via-[#1E1924] to-[#141118] text-[#EDE4D8] border-b border-[#352D3C] shadow-xs'
            }`}
        >
          <div className="flex-1 flex items-center justify-center gap-2 sm:gap-2.5 text-center min-w-0 px-2">
            <PiSparkleBold
              className={`text-[11px] flex-shrink-0 ${announcement.tone === 'amber' ? 'text-[#8D263B]' : 'text-[#C6A16B]'
                }`}
            />

            {announcement.badge && <span className="site-announcement-badge">{announcement.badge}</span>}
            {/* Primary Announcement Message */}
            <span className="font-serif font-normal text-xs sm:text-[13px] tracking-wide truncate">
              {announcement.text}
            </span>

            {/* Secondary Italic Subtext & Star Separator */}
            {announcement.subtext && (
              <span className="hidden md:inline-flex items-center gap-2">
                <span
                  className={`text-[9px] select-none ${announcement.tone === 'amber' ? 'text-[#8D263B]/60' : 'text-[#C6A16B]'
                    }`}
                >
                  ✦
                </span>
                <span
                  className={`font-serif italic text-[11.5px] sm:text-[12px] truncate ${announcement.tone === 'amber' ? 'text-[#81766D]' : 'text-[#FAF5ED]/85'
                    }`}
                >
                  {announcement.subtext}
                </span>
              </span>
            )}

            {/* Optional Callout / Explore action */}
            {announcement.link && (
              <a
                href={announcement.link}
                className={`hidden lg:inline-flex items-center gap-1 text-[11px] font-sans font-medium underline underline-offset-4 ml-1 transition-colors ${announcement.tone === 'amber'
                  ? 'text-[#8D263B] hover:text-[#67202F]'
                  : 'text-[#C6A16B] hover:text-white'
                  }`}
              >
                <span>Read More</span>
                <PiArrowRightBold className="text-[9px]" />
              </a>
            )}
          </div>

          {/* Dismiss Button */}
          <button
            type="button"
            onClick={() => setAnnouncementDismissed(true)}
            className={`w-5 h-5 rounded-full flex items-center justify-center transition-all cursor-pointer flex-shrink-0 ${announcement.tone === 'amber'
              ? 'text-[#81766D] hover:text-[#302A27] hover:bg-black/5'
              : 'text-white/60 hover:text-white hover:bg-white/15'
              }`}
            title="Dismiss notification"
          >
            <PiXBold className="text-[10px]" />
          </button>
        </div>
      )}

      <header className="site-nav sticky top-0 z-40 w-full transition-all duration-200 bg-[#FAF5EC]/80 backdrop-blur-xl border-b border-[#E5D7C2]/80 shadow-[0_8px_28px_rgba(48,34,28,0.06),inset_0_1px_0_rgba(255,253,249,0.8)]">
        <div className="nav-frame w-full mx-auto">
          <div className="flex items-center justify-between h-[68px] sm:h-[74px] gap-2 lg:gap-3">

            {/* 1. BRAND & NAVIGATION (LEFT CLUSTER) */}
            <div className="flex items-center gap-2 lg:gap-3 xl:gap-4 flex-shrink-0">
              <Link to="/" className="library-brand" aria-label="PageTurner home">
                <span><PiBookOpenBold aria-hidden="true" /></span>
                PageTurner
              </Link>

              {/* WARM FROSTED GLASS NAVIGATION CAPSULE */}
              <nav
                className="hidden lg:flex items-center gap-0.5 xl:gap-1 flex-shrink-0 px-1.5 py-1 rounded-full bg-[#FFFDF9]/70 backdrop-blur-md border border-[#E5D7C2]/80 shadow-[inset_0_1px_0_rgba(255,253,249,0.9),0_2px_10px_rgba(48,34,28,0.04)]"
                aria-label="Main Navigation"
              >
                {/* Discover with soft blush pill background matching editorial guide */}
                <Link
                  to="/"
                  className={`anim-pill-bounce text-[12.5px] xl:text-[13px] font-sans whitespace-nowrap transition-all duration-150 px-3 xl:px-3.5 py-1.5 rounded-full flex items-center gap-1.5 ${isDiscoverActive
                    ? 'bg-[#F8E4DE] text-[#8F1738] font-semibold border border-[#8F1738]/15 shadow-2xs'
                    : 'text-[#5C4F46] hover:text-[#8F1738] hover:bg-[#F8E4DE]/50 font-medium'
                    }`}
                >
                  <PiHouseBold className="text-xs text-[#8F1738] flex-shrink-0" />
                  <span>Discover</span>
                </Link>

                {/* My Shelf with crimson pill count indicator */}
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(true)}
                  className="text-[12.5px] xl:text-[13px] font-sans font-medium whitespace-nowrap text-[#5C4F46] hover:text-[#8F1738] transition-colors flex items-center gap-1.5 cursor-pointer py-1.5 px-2.5 rounded-full hover:bg-[#F8E4DE]/50 group/shelf"
                  title="Open My Personal Reading Shelf"
                >
                  <span>My Shelf</span>
                  <span
                    key={bookmarkCount}
                    className={`anim-counter-pop min-w-[18px] h-[18px] px-1.5 rounded-full text-[10px] font-mono font-bold flex items-center justify-center shadow-2xs transition-colors ${bookmarkCount > 0
                      ? 'bg-[#8F1738] text-white'
                      : 'bg-[#EAE0D2] text-[#6E5F53]'
                      }`}
                  >
                    {bookmarkCount}
                  </span>
                </button>

                {/* Collections — Opens Curated Atmospheric Anthologies Drawer */}
                <button
                  type="button"
                  onClick={() => setShowAtmosphereDrawer(true)}
                  className="anim-ink-underline text-[12.5px] xl:text-[13px] font-sans font-medium whitespace-nowrap text-[#5C4F46] hover:text-[#8F1738] transition-colors py-1.5 px-2.5 rounded-full hover:bg-[#F8E4DE]/50 cursor-pointer"
                  title="Explore 6 Curated Atmospheric Anthologies"
                >
                  Collections
                </button>

                {/* Book DNA & Reading Roulette */}
                <Link
                  to="/book-dna"
                  className={`anim-ink-underline hidden xl:inline-flex items-center gap-1.5 text-[12.5px] xl:text-[13px] font-sans whitespace-nowrap transition-colors py-1.5 px-2.5 rounded-full ${location.pathname === '/book-dna'
                    ? 'text-[#8F1738] font-semibold bg-[#F8E4DE]'
                    : 'font-medium text-[#5C4F46] hover:text-[#8F1738] hover:bg-[#F8E4DE]/50'
                    }`}
                  title="Explore Your Book DNA & Spin Reading Roulette"
                >
                  <PiCompassBold className="text-xs text-[#8F1738]" />
                  <span>Book DNA</span>
                </Link>

                {/* Community (The Readers' Salon) */}
                <Link
                  to="/community"
                  className={`text-[12.5px] xl:text-[13px] font-sans whitespace-nowrap py-1.5 px-2.5 rounded-full flex items-center gap-1.5 transition-colors ${location.pathname === '/community'
                    ? 'text-[#8F1738] font-semibold bg-[#F8E4DE]'
                    : 'text-[#5C4F46] hover:text-[#8F1738] hover:bg-[#F8E4DE]/50 font-medium'
                    }`}
                >
                  <PiColumnsBold className="text-xs text-[#8F1738] flex-shrink-0" />
                  <span>Community</span>
                </Link>

                <Link
                  to="/pricing"
                  className={`anim-spring-press text-[12.5px] xl:text-[13px] font-sans whitespace-nowrap py-1.5 px-3 rounded-full flex items-center gap-1 transition-all ${location.pathname === '/pricing'
                    ? 'bg-[#8F1738] text-[#FAF5EC] font-semibold shadow-xs'
                    : 'bg-[#F8E4DE] text-[#8F1738] hover:bg-[#F2D4CC] font-semibold'
                    }`}
                >
                  <span>Membership</span>
                </Link>

                {/* Admin Curator Desk Link */}
                {isAdmin && (
                  <Link
                    to="/admin"
                    className={`text-[12.5px] xl:text-[13px] font-sans whitespace-nowrap transition-colors flex items-center gap-1.5 py-1.5 px-2.5 rounded-full ${location.pathname === '/admin'
                      ? 'text-[#8F1738] font-semibold bg-[#F8E4DE]'
                      : 'text-[#6E5F53] hover:text-[#8F1738] hover:bg-[#F8E4DE]/50 font-medium'
                      }`}
                    data-admin-shortcut="true"
                    title="Curator Studio & Admin Desk"
                  >
                    <PiCrownBold className="text-xs text-[#D2AD76] flex-shrink-0" />
                    <span className="hidden 2xl:inline">Curator Desk</span>
                    <span className="hidden xl:inline 2xl:hidden">Curator</span>
                  </Link>
                )}
              </nav>
            </div>

            <div className="nav-tools">
              <button type="button" className="nav-tool nav-search" onClick={() => setShowCommandK(true)}
                title={`Search catalog (${searchShortcut})`} aria-label="Search catalog" aria-keyshortcuts="Meta+K Control+K">
                <PiMagnifyingGlassBold aria-hidden="true" />
                <span>Search library</span>
                <kbd aria-hidden="true">{searchShortcut}</kbd>
              </button>
              <div className="nav-preferences" role="group" aria-label="Reading preferences">
                {user && <button type="button" className="nav-tool nav-sound" data-playing={ambientSound !== 'off'}
                  onClick={handleCycleAmbient} title={ambientSound === 'off' ? 'Cycle soundscape (off)' : `Cycle soundscape (${sound.label})`}
                  aria-label={`Cycle soundscape, current: ${ambientSound === 'off' ? 'off' : sound.label}`}>
                  <SoundIcon aria-hidden="true" />
                  <span>{sound.label}</span>
                  {ambientSound !== 'off' && <i aria-hidden="true" />}
                </button>}
                <button type="button" className="nav-tool nav-theme" onClick={cycleTheme}
                  title={`Reading theme: ${theme}`} aria-label={`Switch reading theme (current: ${theme})`}>
                  <ThemeIcon aria-hidden="true" />
                </button>
              </div>
              {user && <Link to="/books/create" className="nav-tool nav-add site-nav-add-book" aria-label="Add book" title="Add book">
                <PiPlusBold aria-hidden="true" /><span>Add book</span>
              </Link>}
              {user ? (
                <div
                  className="nav-account"
                  onKeyDown={(event) => {
                    if (event.key === 'Escape' && accountMenuOpen) {
                      setAccountMenuOpen(false);
                      accountButton.current?.focus();
                    }
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((p) => !p)}
                    ref={accountButton}
                    aria-label={`Account for ${user.username}`}
                    aria-expanded={accountMenuOpen}
                    aria-controls={accountMenuOpen ? accountPanelId : undefined}
                    className="nav-tool nav-account-trigger"
                  >
                    <div className="nav-avatar">
                      <svg className="nav-avatar-ring" viewBox="0 0 36 36" aria-hidden="true">
                        <circle
                          cx="18"
                          cy="18"
                          r="15"
                          fill="none"
                          stroke="var(--library-line)"
                          strokeWidth="2.5"
                        />
                        <circle
                          cx="18"
                          cy="18"
                          r="15"
                          fill="none"
                          stroke="#39876e"
                          strokeWidth="2.5"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                          strokeLinecap="round"
                          className="transition-all duration-500"
                        />
                      </svg>
                      {user.avatar ? (
                        <img
                          src={user.avatar}
                          alt=""
                          className="nav-avatar-photo"
                        />
                      ) : (
                        <div className="nav-avatar-initial" aria-hidden="true">
                          {user.username ? user.username.charAt(0).toUpperCase() : 'N'}
                        </div>
                      )}
                    </div>

                    <span className="nav-account-name">
                      {user.username}
                    </span>
                    <PiCaretDownBold className="nav-account-chevron" aria-hidden="true" />
                  </button>

                  {accountMenuOpen && (
                    <div className="nav-account-panel" id={accountPanelId}>
                      <div className="nav-account-summary">
                        <p className="nav-account-heading">
                          {user.username}
                        </p>
                        <p className="nav-account-goal">
                          Reading goal · {finishedCount} of {readingGoal} books
                        </p>
                        <progress value={Math.min(finishedCount, readingGoal)} max={readingGoal} aria-label="Reading goal progress" />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setShowPassport(true);
                        }}
                        className="nav-account-action"
                      >
                        <PiIdentificationCardBold aria-hidden="true" />
                        <span>Reader Passport</span>
                      </button>

                      <Link
                        to="/lists"
                        onClick={() => setAccountMenuOpen(false)}
                        className="nav-account-action"
                      >
                        <PiBooksBold aria-hidden="true" />
                        <span>My Reading Lists</span>
                      </Link>

                      <Link to="/reading-desk" onClick={() => setAccountMenuOpen(false)} className="nav-account-action">
                        <PiBookOpenBold aria-hidden="true" /> Reading Desk
                      </Link>

                      <Link
                        to="/wrapped"
                        onClick={() => setAccountMenuOpen(false)}
                        className="nav-account-action"
                      >
                        <PiSparkleBold aria-hidden="true" />
                        <span>Reading Wrapped</span>
                      </Link>

                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setAccountMenuOpen(false)}
                          className="nav-account-action"
                        >
                          <PiCrownBold aria-hidden="true" />
                          <span>Curator Desk</span>
                        </Link>
                      )}

                      <div className="nav-account-divider" />

                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          logout();
                        }}
                        className="nav-account-action nav-sign-out"
                      >
                        <PiSignOutBold aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-2 pl-1.5 border-l border-[#E8DED1]">
                  <Link
                    to="/login"
                    className="px-2.5 py-1 text-xs font-medium text-[#302A27] hover:text-[#8D263B] transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="h-8 px-4 flex items-center gap-1.5 rounded-full bg-[#7D1D2D] hover:bg-[#631422] text-[#FFFDFA] text-xs font-medium transition-all shadow-sm active:scale-95"
                  >
                    <span>Join</span>
                    <PiArrowRightBold className="text-xs" />
                  </Link>
                </div>
              )}

              {/* Mobile Menu Toggle */}
              <button
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
                aria-controls={mobileMenuOpen ? 'mobile-menu' : undefined}
                className="site-nav-toggle lg:hidden p-1.5 rounded-lg text-[#302A27] hover:bg-[#8D263B]/5 transition-colors cursor-pointer"
              >
                {mobileMenuOpen ? <PiXBold className="text-lg" /> : <PiListBold className="text-lg" />}
              </button>
            </div>
          </div>
        </div>

        {/* MOBILE & TABLET SLIDE-DOWN DRAWER */}
        {mobileMenuOpen && (
          <div id="mobile-menu" className="site-nav-mobile lg:hidden border-t border-[#E8DED1] bg-[#F7F3EC] px-5 py-4 transition-all animate-fade-in">
            <nav className="flex flex-col gap-1.5">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className={`px-4 py-2 rounded-full text-xs font-medium flex items-center justify-between ${isDiscoverActive
                  ? 'text-[#8D263B] bg-[#8D263B]/10 font-semibold'
                  : 'text-[#302A27] hover:bg-[#8D263B]/5'
                  }`}
              >
                <div className="flex items-center gap-2.5">
                  <PiCompassBold className="text-base text-[#8D263B]" />
                  <span>Discover</span>
                </div>
                {isDiscoverActive && <span className="w-1.5 h-1.5 rounded-full bg-[#8D263B]" />}
              </Link>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsDrawerOpen(true);
                }}
                className="px-4 py-2 rounded-full text-xs font-medium text-[#302A27] hover:bg-[#8D263B]/5 text-left flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <PiBookOpenBold className="text-base text-[#81766D]" />
                  <span>My Shelf</span>
                </div>
                {bookmarkCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#8D263B] text-white text-[10px] font-mono font-medium">
                    {bookmarkCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowAtmosphereDrawer(true);
                }}
                className="w-full px-4 py-2.5 rounded-full text-xs font-medium text-[#302A27] hover:bg-[#8D263B]/5 flex items-center gap-2.5 transition-colors cursor-pointer text-left"
              >
                <PiStackBold className="text-base text-[#81766D]" />
                <span>Collections &amp; Atmospheres</span>
              </button>

              <Link to="/pricing" onClick={() => setMobileMenuOpen(false)}
                aria-current={location.pathname === '/pricing' ? 'page' : undefined}
                className="site-mobile-link">
                <PiCrownBold aria-hidden="true" /> Membership
              </Link>
              {user && <Link to="/books/create" onClick={() => setMobileMenuOpen(false)}
                className="site-mobile-link sm:hidden">
                <PiPlusBold aria-hidden="true" /> Add a book
              </Link>}

              <Link
                to="/book-dna"
                onClick={() => setMobileMenuOpen(false)}
                className={`px-4 py-2.5 rounded-full text-xs font-medium flex items-center gap-2.5 transition-colors ${location.pathname === '/book-dna'
                  ? 'bg-[#F8E4DE] text-[#8F1738] font-semibold'
                  : 'text-[#302A27] hover:bg-[#8D263B]/5'
                  }`}
              >
                <PiCompassBold className="text-base text-[#8F1738]" />
                <span>Book DNA &amp; Roulette</span>
              </Link>

              <button
                type="button"
                onClick={handleCycleAmbient}
                className="px-4 py-2.5 rounded-full text-xs font-medium text-[#302A27] hover:bg-[#8D263B]/5 text-left flex items-center justify-between cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <PiSpeakerHighBold className="text-base text-[#81766D]" />
                  <span>Soundscape</span>
                </div>
                <span className="capitalize font-mono text-[11px] text-[#8D263B] font-semibold">
                  {ambientSound}
                </span>
              </button>

              <a
                href={bookService.getExportCsvUrl()}
                download
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-2.5 rounded-full text-xs font-medium text-[#302A27] hover:bg-[#8D263B]/5 flex items-center gap-2.5 transition-colors"
              >
                <PiFileArrowDownBold className="text-base text-[#81766D]" />
                <span>Export Catalog (CSV)</span>
              </a>

              {user ? (
                <div className="pt-3 mt-2 border-t border-[#E8DED1]">
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full text-left px-3.5 py-2.5 rounded-full text-xs font-medium text-[#8D263B] hover:bg-[#8D263B]/10 flex items-center justify-between mb-2 border border-[#8D263B]/30 bg-[#FFFDFA] shadow-2xs"
                    >
                      <div className="flex items-center gap-2">
                        <PiCrownBold className="text-base text-[#C6A16B]" />
                        <span>Curator Desk &amp; Admin Studio</span>
                      </div>
                      <span className="text-[10px] font-mono uppercase bg-[#C6A16B]/20 text-[#67202F] px-2 py-0.5 rounded-full font-medium">
                        ADMIN
                      </span>
                    </Link>
                  )}

                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setShowPassport(true);
                    }}
                    className="w-full text-left px-3.5 py-2 rounded-full text-xs font-medium text-[#8D263B] hover:bg-[#8D263B]/10 flex items-center gap-2 mb-2.5 border border-[#8D263B]/20 bg-[#FFFDFA] cursor-pointer"
                  >
                    <span>✉️</span>
                    <span>Reader Passport &amp; Welcome Email</span>
                  </button>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#F0E9DE] border border-[#E8DED1] text-[#67202F] font-serif font-semibold text-xs flex items-center justify-center">
                        {user.username ? user.username.charAt(0).toUpperCase() : 'A'}
                      </div>
                      <div>
                        <span className="text-xs font-medium text-[#302A27] block leading-none">
                          {user.username}
                        </span>
                        <span className="text-[9px] uppercase font-mono font-medium tracking-wider text-[#C6A16B] mt-0.5 block">
                          {isAdmin ? 'ADMIN' : 'READER'}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setMobileMenuOpen(false);
                        logout();
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-[#8D263B] hover:bg-[#8D263B]/10 rounded-full cursor-pointer transition-colors"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-3 mt-2 border-t border-[#E8DED1] grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 text-center text-xs font-medium rounded-full border border-[#E8DED1] bg-[#FFFDFA] text-[#302A27]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 text-center text-xs font-medium rounded-full bg-[#8D263B] hover:bg-[#67202F] text-[#FFFDFA]"
                  >
                    Join
                  </Link>
                </div>
              )}
            </nav>
          </div>
        )}

        {/* Editorial Reading Journey Progress Bar (Scroll-driven animation with CSS + reactive fallback) */}
        <ScrollProgress />
      </header>

      {/* Command-K Omnisearch Palette Modal */}
      <CommandKModal
        isOpen={showCommandK}
        onClose={closeCommandK}
        onOpenBookplate={() => setShowBookplate(true)}
        onOpenSurprise={() => setShowSurprise(true)}
      />

      {showBookplate && <BookplateModal isOpen onClose={() => setShowBookplate(false)} />}
      {showSurprise && <BlindDateModal isOpen onClose={() => setShowSurprise(false)} />}

      {/* Official Reader Passport & Welcome Package Modal */}
      <ReaderPassportModal isOpen={showPassport} onClose={() => setShowPassport(false)} user={user} />

      {/* Curated Atmospheric Anthologies Drawer */}
      <AtmosphereDrawer
        isOpen={showAtmosphereDrawer}
        onClose={() => setShowAtmosphereDrawer(false)}
      />
    </>
  );
};

export default Navbar;
