import { useState, useEffect, useContext, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { PiBookOpenBold, PiXBold, PiArrowRightBold } from 'react-icons/pi';
import { ReadingListContext } from '../../context/ReadingListContext';
import { getBookCoverUrl } from '../../utils/imageHelper';

const ContinueReadingDock = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { readingList } = useContext(ReadingListContext);
  const [lastRead, setLastRead] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  const loadLastRead = useCallback(() => {
    try {
      const raw = localStorage.getItem('pt_last_read');
      if (raw) {
        setLastRead(JSON.parse(raw));
        return;
      }
    } catch { /* ignore storage parse errors */ }

    const active = Array.isArray(readingList)
      ? readingList.find((b) => b.readingStatus === 'currently-reading' || b.status === 'currently-reading')
      : null;

    if (active) {
      setLastRead({
        bookId: active._id,
        title: active.title,
        author: active.author,
        image: active.image,
        isbn: active.isbn,
        page: 1,
        percentage: active.progress || 15,
      });
    }
  }, [readingList]);

  useEffect(() => {
    loadLastRead();
    const onUpdate = () => {
      setDismissed(false);
      loadLastRead();
    };
    window.addEventListener('pt:last-read-updated', onUpdate);
    return () => window.removeEventListener('pt:last-read-updated', onUpdate);
  }, [loadLastRead]);

  // Hide inside the Reader itself or if dismissed/empty
  if (dismissed || !lastRead?.bookId || location.pathname.startsWith('/read/')) {
    return null;
  }

  const cover = getBookCoverUrl(lastRead.image, lastRead.title, lastRead.isbn);

  return (
    <div className="fixed bottom-5 right-5 z-40 max-w-[310px] sm:max-w-[330px] animate-fade-in">
      <div className="rounded-2xl bg-[#FFFDF9]/95 backdrop-blur-md border border-[#DFCBB5] shadow-[0_16px_40px_rgba(32,20,12,0.18)] p-2.5 pr-3 flex items-center gap-3">
        <div className="w-10 h-14 rounded-lg overflow-hidden bg-[#E8DED1] flex-shrink-0 shadow-xs">
          {cover ? (
            <img src={cover} alt={lastRead.title} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-[#8F1738] text-[#FAF5EC] flex items-center justify-center">
              <PiBookOpenBold className="text-sm" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 text-left">
          <span className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#8F1738] font-bold block">
            Continue Reading &bull; {lastRead.percentage || 0}%
          </span>
          <p className="font-serif font-bold text-xs text-[#30221C] truncate">
            {lastRead.title}
          </p>
          <div className="w-full h-1 rounded-full bg-[#EFE5D6] overflow-hidden mt-1.5">
            <div
              className="h-full bg-[#8F1738] rounded-full"
              style={{ width: `${Math.max(8, lastRead.percentage || 0)}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate(`/read/${lastRead.bookId}`)}
          className="h-8 px-3 rounded-full bg-[#8F1738] hover:bg-[#5B1028] text-[#FAF5EC] text-[11px] font-semibold flex items-center gap-1 flex-shrink-0 cursor-pointer transition-colors"
        >
          <span>Resume</span>
          <PiArrowRightBold className="text-[10px]" />
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss continue reading dock"
          className="p-1 text-[#8C7A6B] hover:text-[#30221C] cursor-pointer flex-shrink-0"
        >
          <PiXBold className="text-xs" />
        </button>
      </div>
    </div>
  );
};

export default ContinueReadingDock;
