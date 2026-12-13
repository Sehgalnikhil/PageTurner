import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PiArrowSquareOut, PiBookmarkSimple, PiChatCircle, PiHeart, PiPencilSimple, PiTrash } from 'react-icons/pi';
import { useSnackbar } from 'notistack';
import { AuthContext } from '../../context/AuthContext';
import { useSiteSettings } from '../../context/useSiteSettings';
import { communityService } from '../../services/api';
import { useLiveStream } from '../../utils/liveEvents';
import { CommunityAvatar, CommunityDialog, CommunityState } from './CommunityUI';
import { dateLabel, errorMessage, includesReader, postKey, readerHandle, roomKey, useCommunityResource } from './communityData';

function DiscussionCard({ post, user, focused, onAction, readOnly }) {
  const location = useLocation();
  const { enqueueSnackbar } = useSnackbar();
  const [repliesOpen, setRepliesOpen] = useState(focused);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const id = postKey(post);
  const canDelete = user && (user.role === 'admin' || post.author === user.username || post.handle === readerHandle(user.username));
  const replies = post.commentsList || [];

  const action = async (type, text) => {
    setBusy(true);
    try {
      return await onAction(type, id, text);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="comm-post" id={`discussion-${id}`}>
      <header className="comm-post-header">
        <CommunityAvatar name={post.author} image={post.avatar} />
        <div>
          <Link className="comm-author" to={`/reader/${encodeURIComponent(post.handle || readerHandle(post.author))}`}>{post.author}</Link>
          <div className="comm-post-meta">
            <time dateTime={post.createdAt}>{dateLabel(post.createdAt)}</time>
            {post.parlourSlug !== 'common-room' && <Link to={`/community/parlour/${post.parlourSlug}`}>{post.parlourTitle}</Link>}
          </div>
        </div>
        <span className="comm-tag">{post.tag || 'Discussion'}</span>
      </header>
      {post.quote && <blockquote>{post.quote}{post.quoteAuthor && <cite>{post.quoteAuthor}</cite>}</blockquote>}
      <p className="comm-post-body">{post.content}</p>
      <footer className="comm-post-actions">
        <button type="button" disabled={busy || readOnly} aria-label={`Like discussion (${post.likes || 0})`} aria-pressed={includesReader(post.likedBy, user)} onClick={() => action('like')}>
          <PiHeart /> {post.likes || 0}
        </button>
        <button type="button" aria-expanded={repliesOpen} onClick={() => setRepliesOpen(!repliesOpen)}><PiChatCircle /> {replies.length} {replies.length === 1 ? 'reply' : 'replies'}</button>
        <button type="button" disabled={busy || readOnly} aria-pressed={includesReader(post.bookmarkedBy, user)} onClick={() => action('save')}><PiBookmarkSimple /> Save</button>
        <button type="button" onClick={async () => {
          const url = new URL(location.pathname, window.location.origin);
          url.searchParams.set('post', id);
          try {
            await navigator.clipboard.writeText(url.toString());
            enqueueSnackbar('Discussion link copied.', { variant: 'success' });
          } catch {
            enqueueSnackbar('Could not copy the discussion link.', { variant: 'error' });
          }
        }}><PiArrowSquareOut /> Share</button>
        {canDelete && <button type="button" aria-label="Delete discussion" onClick={() => setConfirmDelete(true)}><PiTrash /></button>}
      </footer>
      {repliesOpen && (
        <section className="comm-replies" aria-label="Replies">
          {!replies.length && <p className="comm-muted">No replies yet.</p>}
          {replies.map((item) => (
            <div className="comm-reply" key={postKey(item)}>
              <CommunityAvatar name={item.author} image={item.avatar} />
              <div><strong>{item.author}</strong><p>{item.text}</p></div>
            </div>
          ))}
          {user ? (
            <form className="comm-reply-form" onSubmit={async (event) => {
              event.preventDefault();
              if (reply.trim() && await action('reply', reply.trim())) setReply('');
            }}>
              <textarea aria-label="Write a reply" placeholder="Write a reply…" rows={2} value={reply} maxLength={2000} onChange={(event) => setReply(event.target.value)} />
              <button type="submit" className="comm-primary" disabled={busy || readOnly || !reply.trim()}>Reply</button>
            </form>
          ) : <Link to="/login" state={{ from: { pathname: location.pathname + location.search } }}>Sign in to reply</Link>}
        </section>
      )}
      {confirmDelete && (
        <CommunityDialog title="Delete this discussion?" onClose={() => setConfirmDelete(false)}>
          <p>This will also remove its replies.</p>
          <div className="comm-dialog-actions">
            <button type="button" onClick={() => setConfirmDelete(false)}>Cancel</button>
            <button type="button" className="comm-danger" disabled={busy} onClick={async () => {
              if (await action('delete')) setConfirmDelete(false);
            }}>Delete discussion</button>
          </div>
        </CommunityDialog>
      )}
    </article>
  );
}

export default function CommunityDiscussions({ room = '', rooms = [], saved = false, focusedId = '', compose = false, onCloseComposer }) {
  const { communityReadOnly } = useSiteSettings();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { enqueueSnackbar } = useSnackbar();
  const [query, setQuery] = useState('');
  const [filterRoom, setFilterRoom] = useState('');
  const [sort, setSort] = useState('recent');
  const [localCompose, setLocalCompose] = useState(false);
  const [destination, setDestination] = useState(room || 'common-room');
  const [content, setContent] = useState('');
  const [quote, setQuote] = useState('');
  const [quoteAuthor, setQuoteAuthor] = useState('');
  const [extra, setExtra] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const firstLoad = useRef(true);
  const load = useCallback(() => communityService.getPosts(room ? { parlourSlug: room } : {}), [room]);
  const { data, status, refresh, setData } = useCommunityResource(load, []);
  const posts = data || [];
  const live = useLiveStream({
    connected: () => { if (!firstLoad.current) refresh(true); firstLoad.current = false; },
    'post:created': (post) => { if (!room || post?.parlourSlug === room) refresh(true); },
    'post:liked': () => refresh(true),
    'post:commented': () => refresh(true),
    'post:deleted': () => refresh(true),
  });

  useEffect(() => {
    if (focusedId && status === 'ready') {
      document.getElementById(`discussion-${focusedId}`)?.scrollIntoView({ block: 'start' });
    }
  }, [focusedId, status]);

  const signIn = () => navigate('/login', { state: { from: { pathname: location.pathname + location.search } } });
  const closeComposer = () => { setLocalCompose(false); onCloseComposer?.(); };

  const mutate = async (type, id, text) => {
    if (!user) { signIn(); return false; }
    try {
      if (type === 'like') await communityService.toggleLikePost(id);
      if (type === 'save') await communityService.toggleBookmarkPost(id);
      if (type === 'reply') await communityService.addComment(id, { text });
      if (type === 'delete') {
        await communityService.deletePost(id);
        setData((current) => current.filter((post) => postKey(post) !== id));
      }
      await refresh(true);
      return true;
    } catch (error) {
      enqueueSnackbar(errorMessage(error, 'Could not update this discussion. Try again.'), { variant: 'error' });
      return false;
    }
  };

  const publish = async (event) => {
    event.preventDefault();
    if (!user) { signIn(); return; }
    if (!content.trim()) return;
    setPublishing(true);
    try {
      const { data: post } = await communityService.createPost({
        parlourSlug: room || destination, content, quote, quoteAuthor,
      });
      setData((current) => [post, ...current.filter((item) => postKey(item) !== postKey(post))]);
      setContent('');
      setQuote('');
      setQuoteAuthor('');
      setExtra(false);
      setQuery('');
      setFilterRoom('');
      setSort('recent');
      closeComposer();
      enqueueSnackbar('Discussion posted.', { variant: 'success' });
      await refresh(true);
    } catch (error) {
      enqueueSnackbar(errorMessage(error, 'Could not publish your discussion.'), { variant: 'error' });
    } finally {
      setPublishing(false);
    }
  };

  const needle = query.trim().toLowerCase();
  const visible = posts.filter((post) => (
    (!saved || includesReader(post.bookmarkedBy, user)) &&
    (!focusedId || postKey(post) === focusedId) &&
    (!filterRoom || post.parlourSlug === filterRoom) &&
    (!needle || [post.content, post.author, post.quote, post.parlourTitle].some((value) => value?.toLowerCase().includes(needle)))
  )).sort((a, b) => {
    if (sort === 'liked') return (b.likes || 0) - (a.likes || 0);
    if (sort === 'replies') return (b.commentsList?.length || 0) - (a.commentsList?.length || 0);
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  return (
    <section className="comm-discussions">
      <div className="comm-section-heading">
        <div>
          <h2>{saved ? 'Saved discussions' : focusedId ? 'Discussion' : 'Discussions'}</h2>
          {live.status === 'live' && !saved && <small className="comm-live">Live updates</small>}
        </div>
        {!saved && !focusedId && <button className="comm-primary" type="button" disabled={communityReadOnly} onClick={() => user ? setLocalCompose(true) : signIn()}><PiPencilSimple /> New post</button>}
        {focusedId && <Link to={location.pathname}>All discussions</Link>}
      </div>
      {!focusedId && (!saved || user) && (
        <div className="comm-controls comm-discussion-controls">
          <input type="search" aria-label="Search discussions" placeholder="Search discussions…" value={query} onChange={(event) => setQuery(event.target.value)} />
          {!room && <select aria-label="Filter by room" value={filterRoom} onChange={(event) => setFilterRoom(event.target.value)}>
            <option value="">All rooms</option><option value="common-room">Common room</option>
            {rooms.map((item) => <option key={roomKey(item)} value={roomKey(item)}>{item.title}</option>)}
          </select>}
          <select aria-label="Sort discussions" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="recent">Latest</option><option value="liked">Most liked</option><option value="replies">Most replies</option>
          </select>
        </div>
      )}
      {saved && !user ? <div className="comm-state"><button type="button" onClick={signIn}>Sign in to see saved discussions</button></div> : (
        <>
          <CommunityState status={status} retry={refresh} />
          {status === 'ready' && !visible.length && <div className="comm-state">
            {focusedId ? 'This discussion is unavailable.' : needle || filterRoom ? 'No discussions match your filters.' : saved ? 'You have no saved discussions yet.' : 'Start the first discussion.'}
          </div>}
          {visible.map((post) => <DiscussionCard key={postKey(post)} post={post} focused={Boolean(focusedId)} user={user} onAction={mutate} readOnly={communityReadOnly} />)}
        </>
      )}
      {(localCompose || compose) && user && (
        <CommunityDialog title="New discussion" onClose={closeComposer}>
          <form className="comm-form" onSubmit={publish}>
            {!room && <label>Post to<select value={destination} onChange={(event) => setDestination(event.target.value)}>
              <option value="common-room">Common room</option>
              {rooms.map((item) => <option key={roomKey(item)} value={roomKey(item)}>{item.title}</option>)}
            </select></label>}
            <label>Discussion<textarea autoFocus required rows={5} maxLength={4000} value={content} onChange={(event) => setContent(event.target.value)} placeholder="What are you reading or thinking about?" /></label>
            <button type="button" aria-expanded={extra} onClick={() => setExtra(!extra)}>{extra ? 'Hide quotation fields' : 'Add a quotation'}</button>
            {extra && <><label>Quotation<textarea rows={2} maxLength={600} value={quote} onChange={(event) => setQuote(event.target.value)} /></label>
              <label>Quote author<input maxLength={120} value={quoteAuthor} onChange={(event) => setQuoteAuthor(event.target.value)} /></label></>}
            <div className="comm-dialog-actions"><button type="button" onClick={closeComposer}>Cancel</button><button type="submit" className="comm-primary" disabled={publishing || communityReadOnly || !content.trim()}>{publishing ? 'Posting…' : 'Publish discussion'}</button></div>
          </form>
        </CommunityDialog>
      )}
    </section>
  );
}
