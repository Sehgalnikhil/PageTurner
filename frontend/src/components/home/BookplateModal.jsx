import { useState, useRef, useContext } from 'react';
import {
  PiXBold,
  PiDownloadSimpleBold,
  PiPrinterBold,
  PiCheckBold,
  PiTagBold,
  PiSparkleBold,
  PiMoonStarsBold,
  PiFlowerLotusBold,
  PiCrownBold,
} from 'react-icons/pi';
import { AuthContext } from '../../context/AuthContext';

const MOTIFS = [
  {
    id: 'victorian',
    name: 'Victorian',
    subtitle: 'Botanical & Codex',
    icon: PiFlowerLotusBold,
  },
  {
    id: 'celestial',
    name: 'Celestial',
    subtitle: 'Moon & Stars',
    icon: PiMoonStarsBold,
  },
  {
    id: 'art-deco',
    name: 'Art Deco',
    subtitle: '1920s Sunburst',
    icon: PiCrownBold,
  },
];

const INK_COLORS = [
  { id: 'burgundy', name: 'Burgundy', hex: '#7B1826' },
  { id: 'sepia', name: 'Sepia', hex: '#4A3728' },
  { id: 'prussian', name: 'Prussian', hex: '#1B2E3D' },
  { id: 'forest', name: 'Forest', hex: '#1E3A2B' },
];

const PAPER_STOCKS = [
  { id: 'ivory', name: 'Ivory Cotton', bg: '#FAF5EC' },
  { id: 'vellum', name: 'Warm Vellum', bg: '#F2E5CF' },
  { id: 'blush', name: 'Rose Parchment', bg: '#F9ECEA' },
];

const MOTTO_PRESETS = [
  'Ex Libris',
  'From the Private Library of',
  'To Read is to Inhabit Another Soul',
  'Words Once Read Remain Forever',
];

const BookplateModal = ({ isOpen, onClose }) => {
  const { user } = useContext(AuthContext);
  const [ownerName, setOwnerName] = useState(user?.username || 'A Discerning Reader');
  const [motif, setMotif] = useState('victorian');
  const [inkColor, setInkColor] = useState(INK_COLORS[0]);
  const [paperStock, setPaperStock] = useState(PAPER_STOCKS[0]);
  const [motto, setMotto] = useState(MOTTO_PRESETS[0]);
  const [copied, setCopied] = useState(false);
  const svgRef = useRef(null);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svgData = new XMLSerializer().serializeToString(svgEl);
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1600;
    const ctx = canvas.getContext('2d');

    const img = new Image();
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      ctx.drawImage(img, 0, 0, 1200, 1600);
      URL.revokeObjectURL(url);
      const pngUrl = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.href = pngUrl;
      downloadLink.download = `Ex_Libris_${(ownerName || 'Reader').replace(/\s+/g, '_')}.png`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    };
    img.src = url;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#140E0A]/60 backdrop-blur-sm animate-fade-in overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Custom Bookplate Generator"
      onClick={onClose}
    >
      <div
        className="library-dialog-panel relative w-full max-w-[920px] bg-[#FAF6EE] rounded-3xl shadow-[0_28px_80px_rgba(20,14,10,0.4)] border border-[#DFCBB5] overflow-hidden my-4 flex flex-col lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Atelier Controls */}
        <div className="w-full lg:w-[52%] p-6 sm:p-7 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#E5D7C2] bg-[#FFFDF9]">
          <div>
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F8E2DF] text-[#8D263B] font-mono text-[10px] font-bold uppercase tracking-[0.18em]">
                <PiTagBold className="text-xs" />
                <span>Ex Libris Atelier</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close bookplate studio"
                className="w-8 h-8 rounded-full bg-[#F5EDE1] hover:bg-[#8D263B] text-[#6E5F53] hover:text-white border border-[#E2D4C0] flex items-center justify-center transition-colors cursor-pointer"
              >
                <PiXBold className="text-xs" />
              </button>
            </div>

            <h3 className="font-serif text-2xl font-bold text-[#2A1E17] tracking-tight leading-snug">
              Custom Bookplate Generator
            </h3>
            <p className="text-xs text-[#6E5F53] font-serif italic mt-1 mb-5">
              Design and export bespoke 3&times;4 archival library plates for your collection.
            </p>

            <div className="space-y-4">
              {/* Reader Name */}
              <div>
                <label className="block text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#6E5F53] mb-1.5">
                  Library Owner
                </label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  maxLength={32}
                  placeholder="Enter your name"
                  className="w-full h-10 px-3.5 rounded-xl border border-[#DFCBB5] bg-[#FAF6EE] text-[#2A1E17] font-serif text-sm focus:outline-none focus:ring-2 focus:ring-[#8D263B]/20 focus:border-[#8D263B]"
                />
              </div>

              {/* Motto / Inscription */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#6E5F53]">
                    Header Inscription
                  </label>
                  <span className="text-[10px] font-mono text-[#8C7A6B]">Preset or custom</span>
                </div>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {MOTTO_PRESETS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMotto(m)}
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-serif transition-all cursor-pointer border ${
                        motto === m
                          ? 'bg-[#8D263B] text-white border-[#8D263B]'
                          : 'bg-[#FAF6EE] text-[#5C4A42] border-[#E5D7C2] hover:border-[#C6A16B]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={motto}
                  onChange={(e) => setMotto(e.target.value)}
                  maxLength={44}
                  className="w-full h-9 px-3 rounded-xl border border-[#DFCBB5] bg-[#FAF6EE] text-[#2A1E17] font-serif italic text-xs focus:outline-none focus:ring-2 focus:ring-[#8D263B]/20 focus:border-[#8D263B]"
                />
              </div>

              {/* 3-Column Visual Motif Selector */}
              <div>
                <label className="block text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#6E5F53] mb-1.5">
                  Engraving Motif
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {MOTIFS.map((item) => {
                    const Icon = item.icon;
                    const active = motif === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setMotif(item.id)}
                        className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                          active
                            ? 'border-[#8D263B] bg-[#FDF6EE] ring-1 ring-[#8D263B]/25 shadow-2xs'
                            : 'border-[#E5D7C2] bg-[#FAF6EE]/60 hover:border-[#C6A16B]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                              active ? 'bg-[#8D263B] text-white' : 'bg-[#F3EBDD] text-[#6E5F53]'
                            }`}
                          >
                            <Icon />
                          </span>
                          {active && <PiCheckBold className="text-[#8D263B] text-[11px]" />}
                        </div>
                        <span className="font-serif text-xs font-bold text-[#2A1E17] block">
                          {item.name}
                        </span>
                        <span className="text-[10px] text-[#7A6C60] font-serif italic block leading-tight mt-0.5">
                          {item.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ink & Paper Stock Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#6E5F53] mb-1.5">
                    Archival Ink
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {INK_COLORS.map((color) => (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => setInkColor(color)}
                        title={color.name}
                        className={`h-9 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer ${
                          inkColor.id === color.id
                            ? 'border-[#2A1E17] bg-[#FAF6EE] ring-2 ring-[#8D263B]/15'
                            : 'border-[#E5D7C2] bg-[#FFFDF9] hover:border-[#C6A16B]'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-black/10"
                          style={{ backgroundColor: color.hex }}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#6E5F53] mb-1.5">
                    Paper Stock
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {PAPER_STOCKS.map((stock) => (
                      <button
                        key={stock.id}
                        type="button"
                        onClick={() => setPaperStock(stock)}
                        title={stock.name}
                        className={`h-9 px-2 rounded-xl border text-[10px] font-mono flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          paperStock.id === stock.id
                            ? 'border-[#8D263B] bg-[#FDF6EE] font-bold text-[#2A1E17]'
                            : 'border-[#E5D7C2] bg-[#FFFDF9] text-[#6E5F53] hover:border-[#C6A16B]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-[#D5C2AA] flex-shrink-0"
                          style={{ backgroundColor: stock.bg }}
                        />
                        <span className="truncate">{stock.name.split(' ')[0]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-5 mt-5 border-t border-[#E5D7C2] flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownload}
              className="flex-1 h-10 inline-flex items-center justify-center gap-2 px-4 rounded-full bg-gradient-to-r from-[#8D263B] to-[#6B1829] hover:from-[#9E2B42] hover:to-[#7B1D30] text-white font-sans font-semibold text-xs shadow-[0_6px_18px_rgba(141,38,59,0.28)] transition-all cursor-pointer active:scale-95"
            >
              <PiDownloadSimpleBold className="text-sm" />
              <span>{copied ? 'Downloaded PNG!' : 'Export High-Res PNG'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="h-10 inline-flex items-center justify-center gap-2 px-4 rounded-full border border-[#DFCBB5] bg-[#FAF6EE] hover:bg-[#F3EBDD] text-[#2A1E17] font-sans font-semibold text-xs transition-all cursor-pointer active:scale-95"
              title="Print standard 3x4 sheet"
            >
              <PiPrinterBold className="text-sm text-[#8D263B]" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Right Live Atelier Desk Preview */}
        <div
          className="w-full lg:w-[48%] p-6 sm:p-8 bg-[#EDE3D3] flex flex-col items-center justify-center relative overflow-hidden"
          style={{
            backgroundImage:
              'radial-gradient(rgba(141,38,59,0.06) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        >
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFDF9]/85 border border-[#DFCBB5] text-[10px] font-mono uppercase tracking-[0.18em] text-[#6E5F53] font-bold mb-4 shadow-2xs">
            <PiSparkleBold className="text-[#8D263B]" />
            <span>Live Archival Plate</span>
          </span>

          {/* Scaled Printable Sheet */}
          <div
            id="printable-bookplate-sheet"
            className="w-[265px] sm:w-[295px] aspect-[300/420] rounded-2xl shadow-[0_24px_50px_rgba(32,20,12,0.24)] p-4 border border-[#D5C2AA] relative flex items-center justify-center select-none transition-transform duration-300 hover:-translate-y-1"
            style={{ backgroundColor: paperStock.bg, color: inkColor.hex }}
          >
            {/* SVG Rendered Bookplate */}
            <svg
              ref={svgRef}
              viewBox="0 0 300 420"
              className="w-full h-full"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect width="300" height="420" fill={paperStock.bg} />

              {/* Decorative Outer Border */}
              <rect
                x="14"
                y="14"
                width="272"
                height="392"
                fill="none"
                stroke={inkColor.hex}
                strokeWidth="2.5"
              />
              <rect
                x="20"
                y="20"
                width="260"
                height="380"
                fill="none"
                stroke={inkColor.hex}
                strokeWidth="1"
                opacity="0.55"
              />

              {/* Motif-Specific Ornaments */}
              {motif === 'victorian' && (
                <>
                  <circle cx="28" cy="28" r="3.5" fill={inkColor.hex} />
                  <circle cx="272" cy="28" r="3.5" fill={inkColor.hex} />
                  <circle cx="28" cy="392" r="3.5" fill={inkColor.hex} />
                  <circle cx="272" cy="392" r="3.5" fill={inkColor.hex} />
                  <path
                    d="M 65 46 Q 150 30 235 46 Q 150 40 65 46 Z"
                    fill={inkColor.hex}
                    opacity="0.8"
                  />
                  {/* Central Open Book Engraving */}
                  <g transform="translate(110, 74)">
                    <path
                      d="M 5 35 Q 20 20 40 25 Q 40 55 5 65 Z"
                      fill="none"
                      stroke={inkColor.hex}
                      strokeWidth="2"
                    />
                    <path
                      d="M 75 35 Q 60 20 40 25 Q 40 55 75 65 Z"
                      fill="none"
                      stroke={inkColor.hex}
                      strokeWidth="2"
                    />
                    <line x1="40" y1="25" x2="40" y2="55" stroke={inkColor.hex} strokeWidth="2" />
                  </g>
                </>
              )}

              {motif === 'celestial' && (
                <>
                  <path
                    d="M 150 48 A 14 14 0 0 0 162 72 A 17 17 0 1 1 150 48 Z"
                    fill={inkColor.hex}
                  />
                  <polygon points="115,58 118,64 124,65 119,69 120,75 115,72 110,75 111,69 106,65 112,64" fill={inkColor.hex} />
                  <polygon points="185,58 188,64 194,65 189,69 190,75 185,72 180,75 181,69 176,65 182,64" fill={inkColor.hex} />
                  <circle cx="150" cy="118" r="24" fill="none" stroke={inkColor.hex} strokeWidth="1.25" strokeDasharray="3 3" opacity="0.7" />
                </>
              )}

              {motif === 'art-deco' && (
                <>
                  <path
                    d="M 150 38 L 150 76 M 128 42 L 145 74 M 172 42 L 155 74 M 108 50 L 140 76 M 192 50 L 160 76"
                    stroke={inkColor.hex}
                    strokeWidth="1.5"
                  />
                  <line x1="44" y1="82" x2="256" y2="82" stroke={inkColor.hex} strokeWidth="2" />
                  <line x1="64" y1="87" x2="236" y2="87" stroke={inkColor.hex} strokeWidth="1" />
                </>
              )}

              {/* Motto Header (Auto-scaled for long inscriptions) */}
              <text
                x="150"
                y="186"
                textAnchor="middle"
                fontFamily="Playfair Display, Georgia, serif"
                fontSize={motto.length > 26 ? '8.5' : motto.length > 16 ? '10.5' : '12.5'}
                letterSpacing={motto.length > 22 ? '1.8' : '3'}
                fill={inkColor.hex}
                fontStyle="italic"
              >
                {(motto || 'Ex Libris').toUpperCase()}
              </text>

              {/* Reader's Name in Bold Elegant Serif */}
              <text
                x="150"
                y="230"
                textAnchor="middle"
                fontFamily="Playfair Display, Georgia, serif"
                fontSize={ownerName.length > 22 ? '16' : '20'}
                fontWeight="bold"
                letterSpacing="1"
                fill={inkColor.hex}
              >
                {ownerName || 'A Discerning Reader'}
              </text>

              {/* Divider Filigree */}
              <line x1="88" y1="252" x2="212" y2="252" stroke={inkColor.hex} strokeWidth="1" />
              <polygon points="150,248 154,252 150,256 146,252" fill={inkColor.hex} />

              {/* Bottom Inscription & Monogram */}
              <text
                x="150"
                y="304"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
                fontSize="8.5"
                letterSpacing="2.8"
                fill={inkColor.hex}
                opacity="0.82"
              >
                PAGETURNER ARCHIVAL PRESS
              </text>

              <text
                x="150"
                y="326"
                textAnchor="middle"
                fontFamily="Georgia, serif"
                fontSize="9.5"
                fontStyle="italic"
                fill={inkColor.hex}
                opacity="0.72"
              >
                &ldquo;A room without books is like a body without a soul.&rdquo;
              </text>

              <text
                x="150"
                y="368"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
                fontSize="8"
                letterSpacing="3.5"
                fill={inkColor.hex}
                opacity="0.55"
              >
                N° {new Date().getFullYear()} &bull; PRIVATE LIBRARY
              </text>
            </svg>
          </div>

          <p className="text-[11px] font-mono text-[#6E5F53] mt-4 text-center">
            3&times;4 in Archival Plate &bull; 1200&times;1600 PNG Export
          </p>
        </div>
      </div>
    </div>
  );
};

export default BookplateModal;
