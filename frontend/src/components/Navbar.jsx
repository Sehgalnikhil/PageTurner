import React, { useContext, useState, useEffect } from 'react';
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
  PiTagBold,
  PiCompassBold,
  PiStackBold,
  PiBookOpenBold,
  PiCrownBold,
  PiSparkleBold,
  PiArrowRightBold,
  PiFeatherBold,
  PiBellBold,
  PiCaretDownBold,
  PiHouseBold,
  PiColumnsBold,
} from 'react-icons/pi';
import { AuthContext } from '../context/AuthContext';
import { ReadingListContext } from '../context/ReadingListContext';
import { adminService, bookService } from '../services/api';
import { startAmbientSound, stopAmbientSound } from '../utils/soundEffects';
import { useLiveStream } from '../utils/liveEvents';
import CommandKModal from './common/CommandKModal';
import BookplateModal from './home/BookplateModal';
import ReaderPassportModal from './ReaderPassportModal';
import AtmosphereDrawer from './common/AtmosphereDrawer';

const Navbar = ({ totalBooks = 0 }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showCommandK, setShowCommandK] = useState(false);
  const [showBookplate, setShowBookplate] = useState(false);
  const [showPassport, setShowPassport] = useState(false);
  const [showAtmosphereDrawer, setShowAtmosphereDrawer] = useState(false);
  const [ambientSound, setAmbientSound] = useState('off'); // 'off' | 'rain' | 'fireplace' | 'clock'
  const [announcement, setAnnouncement] = useState(null);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  const { user, logout, isAdmin } = useContext(AuthContext);
  const { count: bookmarkCount, setIsDrawerOpen } = useContext(ReadingListContext);
  const location = useLocation();

  // Real-time SSE connection & live announcement sync
  const { status: liveStatus, activeReaders } = useLiveStream({
    'announcement:updated': (payload) => {
      if (payload?.announcement) {
        setAnnouncement(payload.announcement);
        setAnnouncementDismissed(false);
      }
    },
  });

  // Scroll Progress Tracking for Editorial Reading Journey Bar
  useEffect(() => {
    const handleScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollable > 0) {
        setScrollProgress(Math.min(1, Math.max(0, window.scrollY / scrollable)));
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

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

  const handleCycleAmbient = () => {
    if (ambientSound === 'off') {
      startAmbientSound('rain', 0.25);
      setAmbientSound('rain');
    } else if (ambientSound === 'rain') {
      startAmbientSound('fireplace', 0.35);
      setAmbientSound('fireplace');
    } else if (ambientSound === 'fireplace') {
      startAmbientSound('clock', 0.35);
      setAmbientSound('clock');
    } else {
      stopAmbientSound();
      setAmbientSound('off');
    }
  };

  const isDiscoverActive = location.pathname === '/';

  return (
    <>
      {/* 0. SITE-WIDE BROADCAST BANNER (CURATOR ANNOUNCEMENTS) */}
      {announcement?.active && !announcementDismissed && (
        <div
          className={`w-full py-2 px-4 text-xs flex items-center justify-between relative transition-all duration-300 z-50 ${announcement.tone === 'burgundy'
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

      <header className="sticky top-0 z-40 bg-[#F7F3EC]/95 backdrop-blur-md border-b border-[#E8DED1] transition-colors duration-150 w-full">
        <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6">
          <div className="flex items-center justify-between h-[68px] sm:h-[72px] gap-2 lg:gap-3">

            {/* 1. BRAND & NAVIGATION (LEFT CLUSTER) */}
            <div className="flex items-center gap-2 lg:gap-3 flex-shrink-0">
              <Link to="/" className="group flex items-center py-0.5 flex-shrink-0" title="PageTurner — Return to Sanctuary">
                {/* Official Full PageTurner Logo Artwork & Typography */}
                <img
                  src="/images/pageturner-full-transparent.png"
                  alt="PageTurner"
                  className="h-[44px] sm:h-[48px] w-auto object-contain transition-transform duration-300 group-hover:scale-105 filter drop-shadow-[0_2px_8px_rgba(60,30,15,0.12)]"
                />
              </Link>

              {/* NAVIGATION ROW */}
              <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1 flex-shrink-0" aria-label="Main Navigation">
                {/* Discover with soft pill background */}
                <Link
                  to="/"
                  className={`text-[12.5px] xl:text-[13px] font-sans whitespace-nowrap transition-all duration-150 px-2.5 xl:px-3 py-1.5 rounded-full flex items-center gap-1.5 ${isDiscoverActive
                    ? 'bg-[#EAE0D2] text-[#2C1E18] font-semibold border border-[#D5C4B0] shadow-sm'
                    : 'text-[#5C4F46] hover:text-[#8D263B] hover:bg-[#8D263B]/5 font-medium'
                    }`}
                >
                  <PiHouseBold className="text-xs text-[#8D263B] flex-shrink-0" />
                  <span>Discover</span>
                </Link>

                {/* My Shelf with real live crimson pill count indicator */}
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(true)}
                  className="text-[12.5px] xl:text-[13px] font-sans font-medium whitespace-nowrap text-[#5C4F46] hover:text-[#8D263B] transition-colors flex items-center gap-1.5 cursor-pointer py-1.5 px-2.5 rounded-full hover:bg-[#8D263B]/5 group/shelf"
                  title="Open My Personal Reading Shelf"
                >
                  <span>My Shelf</span>
                  <span
                    className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono font-bold flex items-center justify-center shadow-xs transition-colors ${
                      bookmarkCount > 0
                        ? 'bg-[#7D1D2D] text-white'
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
                  className="text-[12.5px] xl:text-[13px] font-sans font-medium whitespace-nowrap text-[#5C4F46] hover:text-[#8D263B] transition-colors py-1.5 px-2.5 rounded-full hover:bg-[#8D263B]/5 cursor-pointer"
                  title="Explore 6 Curated Atmospheric Anthologies"
                >
                  Collections
                </button>

                {/* Bookplates */}
                <button
                  type="button"
                  onClick={() => setShowBookplate(true)}
                  className="hidden 2xl:inline-flex text-[13px] font-sans font-medium whitespace-nowrap text-[#5C4F46] hover:text-[#8D263B] transition-colors py-1.5 px-2.5 rounded-full hover:bg-[#8D263B]/5 cursor-pointer"
                  title="Create Custom Vintage Ex-Libris Bookplates"
                >
                  Bookplates
                </button>

                {/* Community (The Readers' Salon) */}
                <Link
                  to="/community"
                  state={{ fromNavbar: true, triggerTimestamp: Date.now() }}
                  className={`text-[12.5px] xl:text-[13px] font-sans whitespace-nowrap py-1.5 px-2.5 rounded-full flex items-center gap-1.5 transition-colors ${location.pathname === '/community'
                    ? 'text-[#8D263B] font-semibold bg-[#8D263B]/5'
                    : 'text-[#5C4F46] hover:text-[#8D263B] hover:bg-[#8D263B]/5 font-medium'
                    }`}
                >
                  <PiColumnsBold className="text-xs text-[#8D263B] flex-shrink-0" />
                  <span>The Salon</span>
                </Link>

                <Link
                  to="/pricing"
                  className={`anim-spring-press anim-ink-underline text-[12.5px] xl:text-[13px] font-sans whitespace-nowrap py-1.5 px-2.5 xl:px-3 rounded-full flex items-center gap-1 transition-all ${location.pathname === '/pricing'
                    ? 'anim-wax-halo text-[#8F1738] font-semibold bg-[#F8E2DF] border border-[#8F1738]/20 shadow-2xs'
                    : 'text-[#8F1738] hover:bg-[#F8E2DF]/70 font-semibold'
                    }`}
                >
                  <span>✦ Patron</span>
                </Link>

                {/* Admin Curator Desk Link */}
                {isAdmin && (
                  <Link
                    to="/admin"
                    className={`text-[12.5px] xl:text-[13px] font-sans whitespace-nowrap transition-colors flex items-center gap-1.5 py-1.5 px-2.5 rounded-full ${location.pathname === '/admin'
                      ? 'text-[#8D263B] font-semibold bg-[#8D263B]/5'
                      : 'text-[#9E7A3E] hover:text-[#8D263B] hover:bg-[#8D263B]/5 font-medium'
                      }`}
                    title="Curator Studio & Admin Desk"
                  >
                    <PiCrownBold className="text-xs text-[#C6A16B] flex-shrink-0" />
                    <span className="hidden xl:inline">Curator</span>
                  </Link>
                )}
              </nav>
            </div>

            {/* 2. RIGHT TOOLBAR: SEARCH, VIBES, + ADD BOOK, PROFILE */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">

              {/* Desktop Omnisearch Capsule */}
              <div className="hidden md:flex items-center">
                <button
                  type="button"
                  onClick={() => setShowCommandK(true)}
                  title="Omnisearch (⌘K)"
                  className="h-9 w-[140px] xl:w-[165px] 2xl:w-[180px] rounded-full border border-[#DFCBB5] bg-[#FFFDF9] hover:border-[#C6A16B] hover:bg-[#FAF6EE] px-3 flex items-center justify-between text-left transition-all duration-200 cursor-pointer shadow-xs group"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <PiMagnifyingGlassBold className="text-[#81766D] group-hover:text-[#8D263B] text-[13px] flex-shrink-0 transition-colors" />
                    <span className="text-[12px] text-[#81766D] group-hover:text-[#302A27] font-sans font-normal truncate transition-colors">
                      Search books...
                    </span>
                  </div>
                  <kbd className="px-1.5 py-0.5 rounded-full bg-[#EFE8DC] border border-[#DFCBB5] text-[10px] font-mono text-[#7A6C60] font-semibold flex-shrink-0 ml-1">
                    ⌘K
                  </kbd>
                </button>
              </div>

              {/* Optional Search icon on small screens where search input is hidden */}
              <button
                type="button"
                onClick={() => setShowCommandK(true)}
                title="Omnisearch (⌘K)"
                className="md:hidden h-9 w-9 rounded-full border border-[#DFCBB5] bg-[#FFFDF9] hover:bg-[#FAF6EE] flex items-center justify-center text-[#5C4F46] hover:text-[#8D263B] transition-colors cursor-pointer shadow-xs"
                aria-label="Search catalog"
              >
                <PiMagnifyingGlassBold className="text-sm" />
              </button>

              {/* Atmospheric Soundscape: Vibes Button */}
              {user && (
                <button
                  type="button"
                  onClick={handleCycleAmbient}
                  title={`Atmospheric Soundscape: ${ambientSound === 'off' ? 'Off (Click to play)' : ambientSound.charAt(0).toUpperCase() + ambientSound.slice(1)}`}
                  className={`hidden sm:flex items-center gap-1.5 h-9 px-2.5 xl:px-3 rounded-full border transition-all duration-200 cursor-pointer shadow-xs flex-shrink-0 text-[12px] font-sans font-medium whitespace-nowrap ${ambientSound !== 'off'
                    ? 'border-[#8D263B] bg-[#8D263B]/10 text-[#8D263B]'
                    : 'border-[#DFCBB5] bg-[#FFFDF9] hover:bg-[#FAF6EE] hover:border-[#C6A16B] text-[#5C4F46] hover:text-[#2C1E18]'
                    }`}
                >
                  {ambientSound === 'rain' ? (
                    <>
                      <PiCloudRainBold className="text-sm text-[#8D263B]" />
                      <span className="capitalize">Rain</span>
                      <span className="flex items-end gap-[2px] ml-0.5 h-3" aria-hidden="true">
                        <span className="w-[2px] h-2 bg-[#8D263B] rounded-full animate-[pulse_0.8s_ease-in-out_infinite]" />
                        <span className="w-[2px] h-3 bg-[#8D263B] rounded-full animate-[pulse_0.6s_ease-in-out_infinite_0.15s]" />
                        <span className="w-[2px] h-1.5 bg-[#8D263B] rounded-full animate-[pulse_1s_ease-in-out_infinite_0.3s]" />
                      </span>
                    </>
                  ) : ambientSound === 'fireplace' ? (
                    <>
                      <PiFlameBold className="text-sm text-[#8D263B]" />
                      <span className="capitalize">Hearth</span>
                      <span className="flex items-end gap-[2px] ml-0.5 h-3" aria-hidden="true">
                        <span className="w-[2px] h-2 bg-[#8D263B] rounded-full animate-[pulse_0.8s_ease-in-out_infinite]" />
                        <span className="w-[2px] h-3 bg-[#8D263B] rounded-full animate-[pulse_0.6s_ease-in-out_infinite_0.15s]" />
                        <span className="w-[2px] h-1.5 bg-[#8D263B] rounded-full animate-[pulse_1s_ease-in-out_infinite_0.3s]" />
                      </span>
                    </>
                  ) : ambientSound === 'clock' ? (
                    <>
                      <PiClockBold className="text-sm text-[#8D263B]" />
                      <span className="capitalize">Clock</span>
                      <span className="flex items-end gap-[2px] ml-0.5 h-3" aria-hidden="true">
                        <span className="w-[2px] h-2 bg-[#8D263B] rounded-full animate-[pulse_0.8s_ease-in-out_infinite]" />
                        <span className="w-[2px] h-3 bg-[#8D263B] rounded-full animate-[pulse_0.6s_ease-in-out_infinite_0.15s]" />
                        <span className="w-[2px] h-1.5 bg-[#8D263B] rounded-full animate-[pulse_1s_ease-in-out_infinite_0.3s]" />
                      </span>
                    </>
                  ) : (
                    <>
                      <PiSpeakerHighBold className="text-sm text-[#7A6C60] group-hover:text-[#2C1E18]" />
                      <span className="hidden 2xl:inline">Vibes</span>
                    </>
                  )}
                </button>
              )}

              {/* + Add Book Primary CTA */}
              {user && (
                <Link
                  to="/books/create"
                  className="h-9 px-3 xl:px-3.5 rounded-full bg-[#8D263B] hover:bg-[#731D2E] active:scale-[0.98] text-[#FFFDF9] text-[12px] xl:text-[13px] font-sans font-semibold flex items-center gap-1.5 flex-shrink-0 whitespace-nowrap shadow-xs hover:shadow-sm transition-all duration-200 group/addbtn"
                >
                  <PiPlusBold className="text-xs transition-transform duration-300 group-hover/addbtn:rotate-90" />
                  <span className="tracking-wide">Add<span className="hidden xl:inline"> Book</span></span>
                </Link>
              )}

              {/* User Profile with Avatar, Name & Down Caret */}
              {user ? (
                <div className="flex items-center gap-1 pl-1 border-l border-[#DFCBB5]">
                  <button
                    type="button"
                    onClick={() => setShowPassport(true)}
                    title="View Reader Passport & Profile"
                    className="h-9 px-2 rounded-full hover:bg-[#8D263B]/5 transition-colors group cursor-pointer flex items-center gap-2 text-left"
                  >
                    {user.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.username}
                        className="w-7 h-7 rounded-full object-cover ring-1 ring-[#C59B63]/60 shadow-xs group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-[#F0E9DE] text-[#67202F] font-sans font-semibold text-xs flex items-center justify-center flex-shrink-0 border border-[#DFCBB5]">
                        {user.username ? user.username.charAt(0).toUpperCase() : 'N'}
                      </div>
                    )}

                    <span className="hidden sm:inline text-[12px] lg:text-[13px] font-sans font-medium text-[#2C1E18] truncate max-w-[95px] group-hover:text-[#8D263B] transition-colors">
                      {user.username}
                    </span>
                    <PiCaretDownBold className="text-[10px] text-[#81766D] group-hover:text-[#2C1E18] transition-colors" />
                  </button>

                  <button
                    onClick={logout}
                    title="Sign out"
                    className="w-8 h-8 rounded-full text-[#81766D] hover:text-[#8D263B] hover:bg-[#8D263B]/5 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <PiSignOutBold className="text-xs" />
                  </button>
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
                className="lg:hidden p-1.5 rounded-lg text-[#302A27] hover:bg-[#8D263B]/5 transition-colors cursor-pointer"
              >
                {mobileMenuOpen ? <PiXBold className="text-lg" /> : <PiListBold className="text-lg" />}
              </button>
            </div>
          </div>
        </div>

        {/* MOBILE & TABLET SLIDE-DOWN DRAWER */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E8DED1] bg-[#F7F3EC] px-5 py-4 transition-all animate-fade-in">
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

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowBookplate(true);
                }}
                className="px-4 py-2.5 rounded-full text-xs font-medium text-[#302A27] hover:bg-[#8D263B]/5 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
              >
                <PiTagBold className="text-base text-[#81766D]" />
                <span>Bookplates</span>
              </button>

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
        <div
          className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#E8DED1]/40 overflow-hidden pointer-events-none"
          aria-hidden="true"
        >
          <div
            className="scroll-progress-bar h-full bg-gradient-to-r from-[#8D263B] via-[#C6A16B] to-[#7D1D2D] origin-left shadow-[0_0_8px_rgba(198,161,107,0.4)] transition-[transform] duration-75"
            style={{ transform: `scaleX(${scrollProgress})` }}
          />
        </div>
      </header>

      {/* Command-K Omnisearch Palette Modal */}
      <CommandKModal
        isOpen={showCommandK}
        onClose={() => setShowCommandK(false)}
        onOpenBookplate={() => setShowBookplate(true)}
      />

      {/* Custom Vintage Ex Libris Bookplate Generator Modal */}
      <BookplateModal isOpen={showBookplate} onClose={() => setShowBookplate(false)} />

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
