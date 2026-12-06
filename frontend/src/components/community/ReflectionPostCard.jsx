import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PiHeartBold,
  PiHeartFill,
  PiChatCircleBold,
  PiBookmarkSimpleBold,
  PiBookmarkSimpleFill,
  PiShareNetworkBold,
  PiBookOpenBold,
  PiPaperPlaneRightBold,
  PiTrashBold,
  PiQuotesBold,
} from 'react-icons/pi';

const ReflectionPostCard = ({
  post,
  user,
  userAvatar,
  readerName,
  onLike,
  onBookmark,
  onShare,
  onAddComment,
  onOpenExcerpt,
  onEnterParlour,
  onDelete,
}) => {
  const navigate = useNavigate();
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');

  const handleCommentSubmit = (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(post.id || post._id, commentText.trim());
    setCommentText('');
  };

  const isAuthorCurrentUser =
    post.author === readerName || post.author === user?.username || post.handle === user?.username;

  return (
    <article className="editorial-card-hover rounded-3xl bg-[#FFFDF9] border border-[#E5D7C2] p-5 sm:p-6 shadow-[0_4px_20px_rgba(48,35,31,0.035)] hover:border-[#C6A36A]/70 text-left relative overflow-hidden">
      {/* 1. Author Row & Associated Parlour */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={isAuthorCurrentUser ? userAvatar : post.avatar || '/images/eleanor-avatar.jpg'}
            alt={post.author}
            onClick={() => post.handle && navigate(`/reader/${post.handle}`)}
            className="w-10 h-10 rounded-full object-cover border-2 border-[#E5D7C2] shadow-2xs flex-shrink-0 cursor-pointer hover:border-[#8F1738] transition-all"
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => post.handle && navigate(`/reader/${post.handle}`)}
                className="font-serif font-bold text-sm sm:text-[15px] text-[#30231F] hover:text-[#8F1738] cursor-pointer transition-colors"
              >
                {post.author}
              </button>
              <span className="text-[11.5px] font-mono text-[#7B695F]">@{post.handle}</span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#7B695F] mt-0.5 flex-wrap">
              <span>{post.time || 'Recently'}</span>
              <span>&bull;</span>
              <button
                type="button"
                onClick={() => post.parlourSlug && onEnterParlour(post.parlourSlug)}
                className="px-2 py-0.5 rounded-full bg-[#F8E2DF]/70 text-[#8F1738] font-semibold text-[10.5px] hover:bg-[#F8E2DF] cursor-pointer transition-colors"
              >
                {post.parlourTitle || post.parlour || 'The Salon'}
              </button>
            </div>
          </div>
        </div>

        {/* Post Options / Delete / Share */}
        <div className="flex items-center gap-1 flex-shrink-0">
          {(isAuthorCurrentUser || user?.role === 'admin') && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(post.id || post._id)}
              className="anim-spring-press p-2 text-[#7B695F] hover:text-[#8F1738] rounded-full hover:bg-[#F8E2DF]/60 transition-colors cursor-pointer"
              title="Delete reflection"
            >
              <PiTrashBold className="text-sm" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onShare(post)}
            className="anim-spring-press p-2 text-[#7B695F] hover:text-[#30231F] rounded-full hover:bg-[#F3EBDD] transition-colors cursor-pointer"
            title="Share reflection link"
          >
            <PiShareNetworkBold className="text-sm" />
          </button>
        </div>
      </div>

      {/* 2. Letterpress Quotation Inset (When present) */}
      {post.quote && (
        <div
          onClick={() => onOpenExcerpt && onOpenExcerpt(post)}
          className="my-4 p-4 rounded-2xl bg-gradient-to-br from-[#FAF6EE] to-[#F3EBDD]/80 border border-[#E5D7C2] border-l-4 border-l-[#8F1738] hover:border-[#C6A36A] transition-all flex items-center justify-between gap-4 cursor-pointer group/quote"
          title="Click to read excerpt in full"
        >
          <div className="flex-1 min-w-0">
            <PiQuotesBold className="text-sm text-[#C6A36A] mb-1" />
            <blockquote className="font-serif italic text-xs sm:text-[14px] text-[#30231F] leading-relaxed group-hover/quote:text-[#8F1738] transition-colors">
              {post.quote}
            </blockquote>
            <div className="flex items-center gap-3 mt-2.5">
              <span className="font-serif text-[11.5px] text-[#7B695F]">
                — {post.quoteAuthor || 'Author'}
              </span>
              <span className="text-[11px] text-[#8F1738] font-semibold inline-flex items-center gap-1 group-hover/quote:underline">
                <PiBookOpenBold className="text-xs" />
                <span>Read Excerpt</span>
              </span>
            </div>
          </div>

          {post.quoteImg && (
            <div className="w-20 sm:w-24 h-16 rounded-xl overflow-hidden border border-[#E5D7C2] flex-shrink-0 shadow-2xs">
              <img
                src={post.quoteImg}
                alt="Book spread"
                className="anim-cover-zoom w-full h-full object-cover"
              />
            </div>
          )}
        </div>
      )}

      {/* 3. Reflection Narrative Text */}
      <p className="text-xs sm:text-[13.5px] text-[#30231F] leading-relaxed mb-4 font-sans">
        {post.content}
      </p>

      {/* 4. Action Controls Bar */}
      <div className="pt-3 border-t border-[#E5D7C2]/75 flex items-center justify-between text-xs text-[#7B695F]">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onLike(post.id || post._id)}
            className={`anim-spring-press flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-colors cursor-pointer ${post.liked
                ? 'bg-[#F8E2DF] text-[#8F1738] font-bold'
                : 'hover:bg-[#F3EBDD] hover:text-[#8F1738]'
              }`}
          >
            {post.liked ? (
              <PiHeartFill className="text-sm text-[#8F1738] animate-jelly-pop" />
            ) : (
              <PiHeartBold className="text-sm" />
            )}
            <span>{post.likes || 0}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowComments((prev) => !prev)}
            className={`anim-spring-press flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-colors cursor-pointer ${showComments
                ? 'bg-[#F3EBDD] text-[#8F1738] font-bold'
                : 'hover:bg-[#F3EBDD] hover:text-[#30231F]'
              }`}
          >
            <PiChatCircleBold className="text-sm" />
            <span>{post.commentsCount || post.commentsList?.length || 0}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onBookmark(post.id || post._id)}
          className={`anim-spring-press p-1.5 rounded-full transition-colors cursor-pointer ${post.bookmarked
              ? 'bg-[#F8E2DF]/70 text-[#8F1738]'
              : 'hover:bg-[#F3EBDD] hover:text-[#8F1738]'
            }`}
          title={post.bookmarked ? 'Saved to marginalia' : 'Save reflection'}
        >
          {post.bookmarked ? (
            <PiBookmarkSimpleFill className="text-sm text-[#8F1738]" />
          ) : (
            <PiBookmarkSimpleBold className="text-sm" />
          )}
        </button>
      </div>

      {/* 5. Expandable Comment Thread */}
      {showComments && (
        <div className="mt-4 pt-3.5 border-t border-[#E5D7C2]/70 space-y-3 animate-fadeIn">
          {post.commentsList && post.commentsList.length > 0 ? (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {post.commentsList.map((c, idx) => (
                <div
                  key={c.id || c._id || idx}
                  className="p-3 rounded-2xl bg-[#FAF6EE] border border-[#E5D7C2]/70 text-xs flex items-start gap-2.5"
                >
                  <img
                    src={c.avatar || '/images/eleanor-avatar.jpg'}
                    alt={c.author}
                    className="w-6 h-6 rounded-full object-cover border border-[#E5D7C2] flex-shrink-0 mt-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="font-serif font-bold text-xs text-[#30231F]">{c.author}</span>
                      <span className="text-[10px] font-mono text-[#7B695F]">{c.time || 'Recently'}</span>
                    </div>
                    <p className="text-[#30231F] leading-snug font-sans">{c.text}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-[#7B695F] italic font-serif">
              No marginalia inscribed yet. Be the first to share a thought.
            </p>
          )}

          <form onSubmit={handleCommentSubmit} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Inscribe a thoughtful response..."
              className="flex-1 px-4 py-2 rounded-full border border-[#E5D7C2] bg-[#FAF6EE] focus:bg-white text-xs text-[#30231F] focus:outline-none focus:border-[#8F1738] shadow-2xs"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="anim-spring-press px-4 py-2 rounded-full bg-[#8F1738] hover:bg-[#570D25] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer shadow-2xs flex items-center gap-1"
            >
              <PiPaperPlaneRightBold className="text-xs" />
            </button>
          </form>
        </div>
      )}
    </article>
  );
};

export default ReflectionPostCard;
