import React from 'react';
import { Link } from 'react-router-dom';
import {
  PiCameraBold,
  PiMoonFill,
  PiPenNibBold,
  PiColumnsBold,
  PiSparkleBold,
  PiBookOpenBold,
  PiFlameBold,
  PiClockBold,
  PiIdentificationCardBold,
} from 'react-icons/pi';

const LEVEL_TITLES = [
  'Sanctuary Initiate',
  'Page Wanderer',
  'Quiet Scholar',
  'The Attentive Reader',
  'The Scholarly Sage',
  'Master Archivist',
];

const PersonalReadingIdentityCard = ({
  user,
  userAvatar,
  readerName,
  passportXP = 0,
  userStats = null,
  claimedDailyXP = false,
  onClaimDailyXP,
  onOpenPassportDossier,
  onChangeAvatar,
}) => {
  const level = userStats?.sanctuaryLevel || Math.floor(passportXP / 300) + 1;
  const levelTitle = LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.max(0, level - 1))];
  const nextLevelThreshold = level * 300;
  const currentLevelFloor = (level - 1) * 300;
  const xpPercent = Math.min(
    100,
    Math.max(4, Math.round(((passportXP - currentLevelFloor) / Math.max(1, nextLevelThreshold - currentLevelFloor)) * 100))
  );

  const memberId =
    userStats?.memberId ||
    (user?._id ? `PT-${String(user._id).slice(-5).toUpperCase()}` : 'GUEST');

  const booksFinished = userStats?.booksFinished ?? 0;
  const readingGoal = userStats?.readingGoal ?? user?.readingGoal ?? 24;
  const goalPct = readingGoal > 0 ? Math.min(100, Math.round((booksFinished / readingGoal) * 100)) : 0;
  const activeDays = userStats?.activeDays ?? (user ? 1 : 0);
  const totalMinutes = userStats?.totalMinutes ?? 0;
  const badges = userStats?.badges || user?.badges || ['Night Owl', 'Scribe', 'Classics'];

  if (!user) {
    return (
      <div className="editorial-card-hover rounded-3xl bg-gradient-to-b from-[#FAF6EE] via-[#FFFDF9] to-[#F8E2DF]/40 border border-[#E5D7C2] p-5 shadow-[0_6px_24px_rgba(48,35,31,0.04)] text-left space-y-3">
        <div className="flex items-center gap-2 pb-2.5 border-b border-[#E5D7C2]/80">
          <PiIdentificationCardBold className="text-base text-[#8F1738]" />
          <span className="font-serif font-bold text-xs uppercase tracking-wider text-[#30231F]">
            Reader Passport
          </span>
        </div>
        <p className="text-xs font-serif italic text-[#7B695F] leading-relaxed">
          Sign in to unlock your live Reader Passport, Sanctuary XP, personal reading shelf sync, and Poste Restante mailbox.
        </p>
        <Link
          to="/login"
          className="foil-sheen w-full py-2.5 rounded-full bg-gradient-to-r from-[#8F1738] to-[#570D25] text-[#FAF6EE] text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs"
        >
          <span>Sign In to Sanctuary</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="editorial-card-hover rounded-3xl bg-gradient-to-b from-[#FAF6EE] via-[#FFFDF9] to-[#F8E2DF]/40 border border-[#E5D7C2] p-5 shadow-[0_6px_24px_rgba(48,35,31,0.04)] relative overflow-hidden text-left">
      <div className="flex items-center justify-between pb-3 mb-3.5 border-b border-[#E5D7C2]/80">
        <div className="flex items-center gap-1.5 text-xs">
          <PiIdentificationCardBold className="text-base text-[#8F1738]" />
          <span className="font-serif font-bold text-xs uppercase tracking-wider text-[#30231F]">
            Reader Identity
          </span>
        </div>
        <span className="font-mono text-[10px] text-[#8F1738] bg-[#F8E2DF]/70 px-2 py-0.5 rounded-full font-semibold tracking-wider">
          {memberId}
        </span>
      </div>

      {/* Avatar & Reader Identity */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative w-14 h-14 rounded-full overflow-hidden border-2 border-[#E9DDCC] shadow-inner bg-[#2C231E] group/pfp flex-shrink-0">
          <img
            src={userAvatar}
            alt={readerName}
            className="w-full h-full object-cover group-hover/pfp:scale-105 transition-transform"
          />
          <button
            type="button"
            onClick={onChangeAvatar}
            title="Update Profile Picture"
            className="absolute inset-0 bg-black/60 opacity-0 group-hover/pfp:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] cursor-pointer"
          >
            <PiCameraBold className="text-sm text-[#F7D8A4]" />
          </button>
        </div>

        <div className="min-w-0 flex-1">
          <h4 className="font-serif font-bold text-base text-[#32221D] leading-tight truncate">
            {readerName}
          </h4>
          <span className="text-[11px] font-mono text-[#827363] block truncate">
            @{user.username?.toLowerCase().replace(/\s+/g, '_')}
          </span>
          <button
            type="button"
            onClick={onChangeAvatar}
            className="text-[10px] font-mono text-[#812638] hover:underline mt-0.5 inline-flex items-center gap-1 cursor-pointer"
          >
            <PiCameraBold className="text-[11px]" />
            <span>Edit Avatar</span>
          </button>
        </div>
      </div>

      {/* Earned Badges */}
      <div className="flex flex-wrap gap-1.5 mb-4">
        {badges.slice(0, 3).map((b, i) => (
          <span
            key={b}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F7F2E9] text-[#32221D] text-[10px] font-sans font-medium border border-[#E9DDCC]"
          >
            {i === 0 ? (
              <PiMoonFill className="text-[#812638] text-[10px]" />
            ) : i === 1 ? (
              <PiPenNibBold className="text-[#812638] text-[10px]" />
            ) : (
              <PiColumnsBold className="text-[#B18A51] text-[10px]" />
            )}
            <span>{b}</span>
          </span>
        ))}
      </div>

      {/* Literary Level & Live XP Station */}
      <div className="p-3 rounded-xl bg-[#F7F2E9]/70 border border-[#E9DDCC] mb-4">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="font-serif font-bold text-xs text-[#32221D]">
            Lv. {level} &bull; {levelTitle}
          </span>
          <span className="font-mono text-[10.5px] font-bold text-[#812638]">
            {xpPercent}%
          </span>
        </div>

        <div className="w-full h-2 rounded-full bg-[#E9DDCC] overflow-hidden my-1.5">
          <div
            className="h-full bg-gradient-to-r from-[#812638] to-[#B18A51] rounded-full transition-all duration-500"
            style={{ width: `${xpPercent}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[10px] font-mono text-[#827363]">
          <span>{passportXP.toLocaleString()} / {nextLevelThreshold.toLocaleString()} XP</span>
          <span>Next: Lv. {level + 1}</span>
        </div>

        <button
          type="button"
          onClick={onClaimDailyXP}
          disabled={claimedDailyXP}
          className={`foil-sheen anim-spring-press w-full mt-2.5 py-2 rounded-full text-[11px] font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            claimedDailyXP
              ? 'bg-[#E5D7C2]/60 text-[#7B695F] cursor-not-allowed'
              : 'bg-gradient-to-r from-[#8F1738] to-[#570D25] text-[#FAF6EE] shadow-xs'
          }`}
        >
          <PiSparkleBold className="text-xs text-[#C6A36A]" />
          <span>{claimedDailyXP ? 'Daily XP Claimed ✓' : 'Claim Daily Sanctuary XP (+25 XP)'}</span>
        </button>
      </div>

      {/* Live Reading Goals & Stats from MongoDB */}
      <div className="space-y-2.5 mb-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#827363] flex items-center gap-1.5">
            <PiBookOpenBold className="text-xs text-[#812638]" />
            <span>{new Date().getFullYear()} Reading Goal</span>
          </span>
          <span className="font-mono font-semibold text-[#32221D]">
            {booksFinished} of {readingGoal} ({goalPct}%)
          </span>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-[#827363] flex items-center gap-1.5">
            <PiFlameBold className="text-xs text-[#D97706]" />
            <span>Active Days</span>
          </span>
          <span className="font-mono font-semibold text-[#D97706]">
            {activeDays} {activeDays === 1 ? 'day' : 'days'} logged
          </span>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-[#827363] flex items-center gap-1.5">
            <PiClockBold className="text-xs text-[#2D5A3C]" />
            <span>Time in Reader</span>
          </span>
          <span className="font-mono font-semibold text-[#2D5A3C]">
            {totalMinutes.toLocaleString()} min
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenPassportDossier}
        className="w-full py-2 rounded-xl border border-[#E9DDCC] hover:border-[#812638]/50 bg-[#FFFCF6] hover:bg-[#F7F2E9] text-[#32221D] hover:text-[#812638] text-xs font-serif font-medium transition-colors cursor-pointer text-center"
      >
        View Full Reader Passport &rarr;
      </button>
    </div>
  );
};

export default PersonalReadingIdentityCard;
