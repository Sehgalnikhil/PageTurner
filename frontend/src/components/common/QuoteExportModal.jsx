import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { PiXBold, PiDownloadSimpleBold, PiSparkleBold } from 'react-icons/pi';

const CARD_THEMES = [
  { id: 'ivory', label: 'Ivory', bg: '#FAF5EC', text: '#30221C', accent: '#8F1738', muted: '#7A6C60' },
  { id: 'burgundy', label: 'Burgundy', bg: '#5B1028', text: '#FAF5EC', accent: '#D2AD76', muted: '#E6DAD0' },
  { id: 'midnight', label: 'Midnight', bg: '#161014', text: '#FAF5EC', accent: '#D2AD76', muted: '#B8ACA0' },
];

const QuoteExportModal = ({
  isOpen,
  onClose,
  quote = '',
  bookTitle = 'PageTurner',
  author = 'Sanctuary Archive',
  subtitle = 'PAGETURNER ARCHIVAL EDITION',
}) => {
  const [selectedTheme, setSelectedTheme] = useState(CARD_THEMES[0]);
  const [customQuote, setCustomQuote] = useState(quote);
  const [downloaded, setDownloaded] = useState(false);
  const canvasRef = useRef(null);

  if (!isOpen) return null;

  const activeQuote = customQuote || quote || 'A room without books is like a body without a soul.';

  const handleExportPng = () => {
    const canvas = canvasRef.current || document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = selectedTheme.bg;
    ctx.fillRect(0, 0, 1080, 1920);

    // Subtle border frame
    ctx.strokeStyle = selectedTheme.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(56, 56, 968, 1808);
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(72, 72, 936, 1776);
    ctx.globalAlpha = 1;

    // Eyebrow
    ctx.fillStyle = selectedTheme.accent;
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(subtitle.toUpperCase(), 540, 230);

    // Giant quote mark
    ctx.font = 'italic 160px Georgia, serif';
    ctx.globalAlpha = 0.25;
    ctx.fillText('“', 540, 470);
    ctx.globalAlpha = 1;

    // Word-wrap quote text
    ctx.fillStyle = selectedTheme.text;
    ctx.font = 'italic 54px Georgia, serif';
    const words = activeQuote.split(/\s+/);
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 820) {
        lines.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);

    const startY = Math.max(620, 900 - (lines.length * 76) / 2);
    lines.slice(0, 10).forEach((l, idx) => {
      ctx.fillText(l, 540, startY + idx * 78);
    });

    // Divider line
    const divY = startY + Math.min(lines.length, 10) * 78 + 80;
    ctx.strokeStyle = selectedTheme.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(420, divY);
    ctx.lineTo(660, divY);
    ctx.stroke();

    // Book title & author
    ctx.fillStyle = selectedTheme.text;
    ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText(bookTitle, 540, divY + 85);

    ctx.fillStyle = selectedTheme.muted;
    ctx.font = 'italic 32px Georgia, serif';
    ctx.fillText(`by ${author}`, 540, divY + 135);

    // Footer stamp
    ctx.fillStyle = selectedTheme.accent;
    ctx.font = 'bold 24px monospace';
    ctx.fillText('PAGETURNER.SANCTUARY', 540, 1740);

    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `PageTurner_${bookTitle.replace(/\s+/g, '_')}_Story.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2000);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Export Quote Story Card"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-3xl bg-[#FAF5EC] border border-[#DFCBB5] shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12"
      >
        {/* Controls */}
        <div className="md:col-span-6 p-6 bg-[#FFFDF9] border-b md:border-b-0 md:border-r border-[#E5D7C2] flex flex-col justify-between text-left">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F8E4DE] text-[#8F1738] text-[10px] font-mono font-bold uppercase tracking-wider">
                <PiSparkleBold />
                <span>Story Card Studio</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="w-7 h-7 rounded-full bg-[#F3EBDD] text-[#5C4A42] hover:text-[#8F1738] flex items-center justify-center cursor-pointer"
              >
                <PiXBold className="text-xs" />
              </button>
            </div>

            <h3 className="font-serif text-xl font-bold text-[#30221C]">
              Export 1080&times;1920 Quote Card
            </h3>
            <p className="text-xs text-[#6E5F53] font-serif italic mt-1 mb-4">
              Shareable vertical story card for Instagram, Pinterest, or your journal.
            </p>

            <label className="block text-[10px] font-mono uppercase tracking-wider font-bold text-[#6E5F53] mb-1">
              Quote / Highlight
            </label>
            <textarea
              rows={4}
              value={customQuote}
              onChange={(e) => setCustomQuote(e.target.value)}
              placeholder={activeQuote}
              className="w-full p-3 rounded-xl border border-[#DFCBB5] bg-[#FAF5EC] text-xs font-serif italic text-[#30221C] focus:outline-none focus:border-[#8F1738] mb-4"
            />

            <label className="block text-[10px] font-mono uppercase tracking-wider font-bold text-[#6E5F53] mb-1.5">
              Card Theme
            </label>
            <div className="grid grid-cols-3 gap-2">
              {CARD_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTheme(t)}
                  className={`py-2 px-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    selectedTheme.id === t.id
                      ? 'border-[#8F1738] ring-1 ring-[#8F1738]/25 font-bold'
                      : 'border-[#E5D7C2] opacity-80'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full border border-black/15" style={{ backgroundColor: t.bg }} />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportPng}
            className="mt-6 w-full h-10 rounded-full bg-[#8F1738] hover:bg-[#5B1028] text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <PiDownloadSimpleBold className="text-sm" />
            <span>{downloaded ? 'Saved 1080×1920 PNG!' : 'Download Story PNG'}</span>
          </button>
        </div>

        {/* Live Vertical Story Preview */}
        <div className="md:col-span-6 p-6 bg-[#EFE6D8] flex items-center justify-center">
          <div
            className="w-[210px] aspect-[9/16] rounded-2xl p-5 flex flex-col justify-between text-center shadow-xl border"
            style={{
              backgroundColor: selectedTheme.bg,
              color: selectedTheme.text,
              borderColor: selectedTheme.accent,
            }}
          >
            <span
              className="text-[8px] font-mono uppercase tracking-[0.2em] font-bold"
              style={{ color: selectedTheme.accent }}
            >
              {subtitle}
            </span>

            <div className="my-auto py-3">
              <span className="font-serif text-3xl leading-none opacity-30 block" style={{ color: selectedTheme.accent }}>
                “
              </span>
              <p className="font-serif italic text-xs leading-relaxed line-clamp-6">
                {activeQuote}
              </p>
            </div>

            <div className="pt-3 border-t" style={{ borderColor: `${selectedTheme.accent}40` }}>
              <p className="font-serif font-bold text-xs truncate">{bookTitle}</p>
              <p className="font-serif italic text-[10px] opacity-80 truncate">by {author}</p>
            </div>
          </div>
          <canvas ref={canvasRef} className="hidden" />
        </div>
      </div>
    </div>,
    document.body
  );
};

export default QuoteExportModal;
