import React from 'react';
import {
  PiMagnifyingGlassBold,
  PiFeatherBold,
  PiPlusBold,
  PiXBold,
  PiEnvelopeSimpleBold,
} from 'react-icons/pi';

const CommunityDiscoveryHeader = ({
  searchQuery = '',
  onSearchChange,
  onOpenCompose,
  onOpenCreateParlour,
  onOpenLetters,
  activeReadersCount = 1,
  totalReadersCount = 0,
}) => {
  return (
    <header className="anim-cascade-in mb-6 rounded-3xl bg-gradient-to-br from-[#FAF6EE] via-[#FFFDF9] to-[#F8E2DF]/55 border border-[#E5D7C2] p-6 sm:p-8 shadow-[0_10px_34px_rgba(48,35,31,0.05)] relative overflow-hidden text-left">
      <div className="anim-candle-breath absolute -top-16 -right-16 w-72 h-72 rounded-full bg-radial from-[#C6A36A]/18 via-transparent to-transparent pointer-events-none" />
      <div className="anim-candle-breath absolute -bottom-20 -left-12 w-64 h-64 rounded-full bg-radial from-[#8F1738]/8 via-transparent to-transparent pointer-events-none [animation-delay:1.8s]" />
      <span aria-hidden="true" className="anim-mote-drift absolute top-7 right-1/3 w-1.5 h-1.5 rounded-full bg-[#C6A36A]/55 pointer-events-none" />
      <span aria-hidden="true" className="anim-mote-drift absolute bottom-8 right-1/4 w-2 h-2 rounded-full bg-[#8F1738]/25 pointer-events-none [animation-delay:2.2s]" />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
        <div className="max-w-xl">
          <div className="flex items-center gap-2.5 flex-wrap mb-2.5">
            <span className="h-[1px] w-6 bg-[#C6A36A]" />
            <span className="text-[10px] font-mono uppercase tracking-[0.22em] font-bold text-[#8F1738]">
              The Readers’ Salon &bull; Sanctuary
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#2D5A3C] bg-[#2D5A3C]/10 border border-[#2D5A3C]/20 px-2.5 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2D5A3C] animate-pulse" />
              {activeReadersCount} Online Now
            </span>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl lg:text-[38px] font-bold text-[#30231F] tracking-tight leading-[1.12]">
            Find your{' '}
            <span className="anim-gold-shimmer italic font-normal">literary people.</span>
          </h1>

          <p className="font-serif italic text-xs sm:text-[14.5px] text-[#7B695F] mt-2 leading-relaxed">
            A gathering place for readers, thoughtful conversations and stories worth sharing.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onOpenCompose}
            className="foil-sheen anim-spring-press h-10 px-5 rounded-full bg-gradient-to-r from-[#8F1738] to-[#570D25] hover:from-[#9E1C40] hover:to-[#66112C] text-[#FAF6EE] text-xs sm:text-[13px] font-semibold tracking-wide flex items-center gap-2 shadow-[0_6px_18px_rgba(143,23,56,0.3)] cursor-pointer flex-shrink-0"
          >
            <PiFeatherBold className="text-sm text-[#C6A36A]" />
            <span>Share a Reflection</span>
          </button>

          <button
            type="button"
            onClick={onOpenCreateParlour}
            className="anim-spring-press h-10 px-4 rounded-full bg-[#FFFDF9] hover:bg-[#F3EBDD] text-[#30231F] text-xs sm:text-[13px] font-medium border border-[#E5D7C2] hover:border-[#C6A36A] flex items-center gap-1.5 shadow-2xs cursor-pointer flex-shrink-0"
          >
            <PiPlusBold className="text-xs text-[#8F1738]" />
            <span>Create a Parlour</span>
          </button>

          <button
            type="button"
            onClick={onOpenLetters}
            title="Open your Literary Mailbox & Dispatched Letters"
            className="anim-spring-press h-10 px-4 rounded-full bg-[#F8E2DF]/70 hover:bg-[#F8E2DF] text-[#8F1738] text-xs sm:text-[13px] font-semibold border border-[#8F1738]/20 flex items-center gap-1.5 shadow-2xs cursor-pointer flex-shrink-0"
          >
            <PiEnvelopeSimpleBold className="text-sm" />
            <span className="hidden sm:inline">Poste Restante</span>
          </button>
        </div>
      </div>

      <div className="relative z-10 mt-5 pt-4 border-t border-[#E5D7C2]/80 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 group/search">
          <PiMagnifyingGlassBold className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-[#7B695F] group-focus-within/search:text-[#8F1738] transition-colors pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search books, parlours, readers and conversations..."
            className="w-full h-11 pl-11 pr-10 rounded-full bg-[#FFFDF9] border border-[#E5D7C2] hover:border-[#C6A36A] focus:border-[#8F1738] text-xs sm:text-[13px] text-[#30231F] placeholder-[#7B695F]/75 focus:outline-none focus:ring-2 focus:ring-[#8F1738]/15 transition-all shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#7B695F] hover:text-[#30231F] rounded-full cursor-pointer"
              aria-label="Clear search"
            >
              <PiXBold className="text-xs" />
            </button>
          )}
        </div>

        <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-mono text-[#7B695F] px-3 py-1.5 rounded-full bg-[#F3EBDD]/70 border border-[#E5D7C2] flex-shrink-0">
          <span>
            {totalReadersCount} {totalReadersCount === 1 ? 'Kindred Reader' : 'Kindred Readers'}
          </span>
        </span>
      </div>
    </header>
  );
};

export default CommunityDiscoveryHeader;
