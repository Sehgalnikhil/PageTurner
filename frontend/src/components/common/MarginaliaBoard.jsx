import { useContext, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PiEnvelope, PiPlus } from 'react-icons/pi';
import { useSnackbar } from 'notistack';
import { AuthContext } from '../../context/AuthContext';
import { communityService } from '../../services/api';
import { useLiveStream } from '../../utils/liveEvents';
import { CommunityAvatar, CommunityDialog, CommunityState } from '../community/CommunityUI';
import { dateLabel, errorMessage, postKey } from '../community/communityData';
import { useCommunityResource } from '../community/communityData';

const REACTIONS = ['profound', 'poetic', 'provocative'];

export default function MarginaliaBoard({ onOpenLetterModal }) {
  const { user } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const state = useCommunityResource(communityService.getMarginalia, []);
  const [query, setQuery] = useState('');
  const [writing, setWriting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState('');
  const signIn = () => navigate('/login', { state: { from: { pathname: location.pathname + location.search } } });
  useLiveStream({ 'marginalia:created': () => state.refresh(true), 'marginalia:reacted': () => state.refresh(true) });
  const needle = query.trim().toLowerCase();
  const visible = state.data.filter((item) => [item.bookTitle, item.author, item.annotation, item.quote].some((value) => value?.toLowerCase().includes(needle)));

  return (
    <section>
      <div className="comm-section-heading"><h2>Marginalia</h2>
        <button type="button" className="comm-primary" onClick={() => user ? setWriting(true) : signIn()}><PiPlus /> Share a note</button>
      </div>
      <div className="comm-controls"><input aria-label="Search marginalia" placeholder="Search books, quotes, and notes…" type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      <CommunityState status={state.status} retry={state.refresh} />
      {state.status === 'ready' && !visible.length && <div className="comm-state">No notes match this view.</div>}
      {visible.map((item) => (
        <article className="comm-post" key={postKey(item)}>
          <header className="comm-post-header">
            <CommunityAvatar name={item.author} image={item.authorAvatar} />
            <div><Link className="comm-author" to={`/reader/${encodeURIComponent(item.authorHandle)}`}>{item.author}</Link>
              <p className="comm-post-meta">{dateLabel(item.createdAt)}</p></div>
            <span className="comm-tag">{item.bookTitle}</span>
          </header>
          <blockquote>{item.quote}
            {(item.bookAuthor || item.chapter) && <cite>{[item.bookAuthor, item.chapter].filter(Boolean).join(' · ')}</cite>}
          </blockquote>
          <p className="comm-post-body">{item.annotation}</p>
          <footer className="comm-post-actions">
            {REACTIONS.map((reaction) => <button type="button" disabled={pending === postKey(item)} key={reaction}
              aria-pressed={Boolean(user && item.waxReactions?.[reaction]?.includes(String(user._id || user.id)))}
              onClick={async () => {
                if (!user) { signIn(); return; }
                setPending(postKey(item));
                try {
                  await communityService.reactMarginalia(postKey(item), reaction);
                  await state.refresh(true);
                } catch (error) {
                  enqueueSnackbar(errorMessage(error, 'Could not save the reaction.'), { variant: 'error' });
                } finally {
                  setPending('');
                }
              }}>{reaction[0].toUpperCase() + reaction.slice(1)} · {item.waxReactions?.[reaction]?.length || 0}</button>)}
            {user && item.authorHandle && item.author !== user.username && <button type="button" onClick={() => onOpenLetterModal?.(item.authorHandle, `Your note on ${item.bookTitle}`)}><PiEnvelope /> Message</button>}
          </footer>
        </article>
      ))}
      {writing && <CommunityDialog title="Share a reading note" onClose={() => setWriting(false)}>
        <form className="comm-form" onSubmit={async (event) => {
          event.preventDefault();
          setSaving(true);
          try {
            await communityService.createMarginalia(Object.fromEntries(new FormData(event.currentTarget)));
            setQuery('');
            setWriting(false);
            await state.refresh(true);
          } catch (error) {
            enqueueSnackbar(errorMessage(error, 'Could not publish the note.'), { variant: 'error' });
          } finally {
            setSaving(false);
          }
        }}>
          <label>Book title<input autoFocus name="bookTitle" required maxLength={120} /></label>
          <label>Book author<input name="bookAuthor" maxLength={120} /></label>
          <label>Chapter or page<input name="chapter" maxLength={80} /></label>
          <label>Quotation<textarea name="quote" required maxLength={1000} rows={3} /></label>
          <label>Your note<textarea name="annotation" required maxLength={2000} rows={3} /></label>
          <div className="comm-dialog-actions"><button type="submit" className="comm-primary" disabled={saving}>Publish note</button></div>
        </form>
      </CommunityDialog>}
    </section>
  );
}
