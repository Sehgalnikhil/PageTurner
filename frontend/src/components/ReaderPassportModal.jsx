import { useState, useContext } from 'react';
import {
  PiXBold,
  PiCopyBold,
  PiBookOpenBold,
  PiCameraBold,
  PiFileArrowDownBold,
  PiSignOutBold,
  PiCheckBold,
  PiCoffeeBold,
  PiMoonBold,
  PiPenNibBold,
  PiSealCheckBold,
  PiArrowRightBold,
} from 'react-icons/pi';
import ChangeAvatarModal from './common/ChangeAvatarModal';
import { AuthContext } from '../context/AuthContext';
import { ReadingListContext } from '../context/ReadingListContext';
import { bookService } from '../services/api';
import { useSnackbar } from 'notistack';
import { playPaperUnwrap, playRevealChime } from '../utils/soundEffects';

const DISTINCTIONS = [
  { icon: PiCoffeeBold, title: 'Founding Reader', desc: 'Original sanctuary member' },
  { icon: PiMoonBold, title: 'Nocturnal Hours', desc: 'Active late-night reading' },
  { icon: PiPenNibBold, title: 'Marginalia Scribe', desc: 'Curated notes & passages' },
  { icon: PiSealCheckBold, title: 'Blind Date Reader', desc: 'Mystery edition explorer' },
];

const ReaderPassportModal = ({ isOpen, onClose, user }) => {
  const { enqueueSnackbar } = useSnackbar();
  const { logout } = useContext(AuthContext);
  const { readingList = [], setIsDrawerOpen } = useContext(ReadingListContext) || {};

  const [showChangeAvatar, setShowChangeAvatar] = useState(false);
  const [readingGoal, setReadingGoal] = useState(() => {
    try {
      return Number(localStorage.getItem('pageTurner_readingGoal')) || 24;
    } catch {
      return 24;
    }
  });
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [tempGoal, setTempGoal] = useState(readingGoal);

  if (!isOpen) return null;

  const activeUser = user || {
    username: 'Kindred Reader',
    email: 'reader@pageturner.io',
    role: 'reader',
  };

  let hash = 0;
  const name = activeUser.username || 'Reader';
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const passportNumber = `PT-${(Math.abs(hash) % 90000) + 10000}`;

  const finishedCount = readingList.filter(
    (b) => b.readingStatus === 'finished' || b.progress === 100
  ).length;
  const readingNowCount = readingList.filter(
    (b) => b.readingStatus === 'reading' && b.progress !== 100
  ).length;
  const inShelfCount = readingList.length;

  const copyToClipboard = (text, label) => {
    playPaperUnwrap();
    navigator.clipboard?.writeText(text);
    enqueueSnackbar(`${label} copied.`, { variant: 'info', autoHideDuration: 1800 });
  };

  const handleSaveGoal = () => {
    const val = Number(tempGoal);
    if (val > 0 && val <= 365) {
      setReadingGoal(val);
      localStorage.setItem('pageTurner_readingGoal', String(val));
      setIsEditingGoal(false);
      enqueueSnackbar(`Reading goal updated to ${val} books.`, { variant: 'success' });
    }
  };

  const goalPercent = Math.min(100, Math.round((finishedCount / readingGoal) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1F18]/65 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="passport-title"
        className="w-full max-w-2xl rounded-2xl bg-[#F7F4EC] border border-[#DDD4C1] shadow-[0_28px_80px_-20px_rgba(10,25,18,0.45)] overflow-hidden text-[#1C1917] flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Library Member Card Header */}
        <div className="bg-[#163A2E] text-[#F7F4EC] px-6 py-5 sm:px-7 sm:py-6 relative">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="flex flex-col items-center flex-shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playPaperUnwrap();
                    setShowChangeAvatar(true);
                  }}
                  className="w-16 h-16 rounded-xl overflow-hidden ring-1 ring-white/25 bg-[#102B22] relative group cursor-pointer"
                  title="Update portrait"
                >
                  <img
                    src={
                      activeUser.avatar ||
                      'https://images.unsplash.com/photo-1544717305-2782549b5136?w=200&auto=format&fit=crop&q=80'
                    }
                    alt={activeUser.username}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <PiCameraBold className="text-white text-sm" />
                  </span>
                </button>
              </div>

              <div className="min-w-0 text-left">
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#B8CEC3]">
                  Library Card &bull; {activeUser.role === 'admin' ? 'Chief Curator' : 'Member'}
                </p>
                <h3
                  id="passport-title"
                  className="font-serif text-2xl font-bold text-white leading-tight truncate mt-0.5"
                >
                  {activeUser.username}
                </h3>
                <p className="text-xs text-[#D5E2DB] truncate mt-0.5">
                  {activeUser.email || 'reader@pageturner.io'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => copyToClipboard(passportNumber, 'Library card ID')}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-mono text-[#E7EFEA] cursor-pointer transition-colors"
                title="Copy card ID"
              >
                <span>{passportNumber}</span>
                <PiCopyBold className="text-[11px] opacity-80" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-[#E7EFEA] flex items-center justify-center cursor-pointer transition-colors"
              >
                <PiXBold className="text-xs" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Editorial Ledger Body */}
        <div className="p-6 sm:p-7 space-y-6 overflow-y-auto text-left">
          {/* Typographic Ledger Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E3DAC6] rounded-xl bg-[#FDFBF6] border border-[#E3DAC6]">
            <button
              type="button"
              onClick={() => {
                onClose();
                setIsDrawerOpen?.(true);
              }}
              className="p-4 text-left hover:bg-[#F3EFE4] transition-colors cursor-pointer rounded-tl-xl sm:rounded-l-xl"
            >
              <span className="block text-[10px] font-mono uppercase tracking-wider text-[#6E6659]">
                In Shelf
              </span>
              <span className="mt-1 block font-serif text-2xl font-bold text-[#1C1917]">
                {inShelfCount}
              </span>
            </button>

            <div className="p-4">
              <span className="block text-[10px] font-mono uppercase tracking-wider text-[#6E6659]">
                Reading Now
              </span>
              <span className="mt-1 block font-serif text-2xl font-bold text-[#1C1917]">
                {readingNowCount}
              </span>
            </div>

            <div className="p-4">
              <span className="block text-[10px] font-mono uppercase tracking-wider text-[#6E6659]">
                Completed
              </span>
              <span className="mt-1 block font-serif text-2xl font-bold text-[#163A2E]">
                {finishedCount}
              </span>
            </div>

            <div className="p-4">
              <span className="block text-[10px] font-mono uppercase tracking-wider text-[#6E6659]">
                Card Number
              </span>
              <span className="mt-1.5 block font-mono text-sm font-semibold text-[#1C1917]">
                {passportNumber}
              </span>
            </div>
          </div>

          {/* 2026 Reading Goal */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-mono uppercase tracking-wider text-[#5C5549] font-semibold">
                {new Date().getFullYear()} Reading Goal
              </span>

              {isEditingGoal ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={tempGoal}
                    onChange={(e) => setTempGoal(e.target.value)}
                    className="w-16 px-2 py-1 rounded-md bg-white border border-[#CFC5B1] text-xs font-mono text-center focus:outline-none focus:border-[#163A2E]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveGoal}
                    className="px-2.5 py-1 rounded-md bg-[#163A2E] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <PiCheckBold className="text-[10px]" />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingGoal(false)}
                    className="px-2 py-1 text-[11px] text-[#6E6659] hover:text-[#1C1917] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setTempGoal(readingGoal);
                    setIsEditingGoal(true);
                  }}
                  className="text-xs font-mono text-[#163A2E] hover:underline cursor-pointer"
                >
                  {finishedCount} / {readingGoal} books ({goalPercent}%) &middot; Edit
                </button>
              )}
            </div>

            <div className="w-full h-2 rounded-full bg-[#E5DEC9] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#163A2E] transition-all duration-500"
                style={{ width: `${Math.max(goalPercent > 0 ? 4 : 0, goalPercent)}%` }}
              />
            </div>
          </div>

          {/* Clean 2x2 Reader Distinctions */}
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[#5C5549] font-semibold mb-2.5">
              Distinctions
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {DISTINCTIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="px-3.5 py-3 rounded-xl bg-[#FDFBF6] border border-[#E3DAC6] flex items-center gap-3"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#EAF0EC] text-[#163A2E] flex items-center justify-center flex-shrink-0">
                      <Icon className="text-sm" />
                    </div>
                    <div className="min-w-0">
                      <span className="block font-serif text-sm font-semibold text-[#1C1917] leading-tight">
                        {item.title}
                      </span>
                      <span className="block text-[11px] text-[#6E6659] mt-0.5">
                        {item.desc}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-[#E3DAC6] flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <a
                href={bookService.getExportCsvUrl()}
                download
                onClick={() => playRevealChime()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FDFBF6] hover:bg-[#EFEADF] text-[#1C1917] border border-[#D8CEBA] text-xs font-medium transition-colors cursor-pointer"
              >
                <PiFileArrowDownBold className="text-sm text-[#163A2E]" />
                <span>Export CSV</span>
              </a>

              {user && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    logout();
                    enqueueSnackbar('Signed out.', { variant: 'info' });
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#6E6659] hover:text-[#1C1917] transition-colors cursor-pointer"
                >
                  <PiSignOutBold className="text-sm" />
                  <span>Sign out</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                setIsDrawerOpen?.(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#163A2E] hover:bg-[#102B22] text-white text-xs font-medium transition-colors cursor-pointer"
            >
              <PiBookOpenBold className="text-sm" />
              <span>Open My Shelf</span>
              <PiArrowRightBold className="text-xs" />
            </button>
          </div>
        </div>
      </div>

      <ChangeAvatarModal
        isOpen={showChangeAvatar}
        onClose={() => setShowChangeAvatar(false)}
      />
    </div>
  );
};

export default ReaderPassportModal;
