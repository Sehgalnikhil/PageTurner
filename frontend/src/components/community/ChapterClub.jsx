import { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PiLock, PiNotePencil } from 'react-icons/pi';
import { BookChoice } from '../ReadingWorkbenchUI';
import { checkpointLink } from '../../utils/readingWorkbench';
import { CommunityDialog, CommunityState } from './CommunityUI';
import { errorMessage, useCommunityResource } from './communityData';
import { AuthContext } from '../../context/AuthContext';
import { useSiteSettings } from '../../context/useSiteSettings';
import { workbenchService } from '../../services/api';
import { useLiveStream } from '../../utils/liveEvents';

function localInput(value) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function CircleSettings({ room, onClose, onSaved }) {
  const [book, setBook] = useState(room.readingCircle?.book || '');
  const [label, setLabel] = useState(room.currentBook || '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  return <CommunityDialog title="Set up the reading circle" onClose={onClose}>
    <form className="comm-form desk-form" onSubmit={async (event) => {
      event.preventDefault();
      const { meeting, pace, capacity } = Object.fromEntries(new FormData(event.currentTarget));
      setPending(true); setError('');
      try {
        await workbenchService.saveCircle(room.slug, { book, pace, capacity, meeting: new Date(meeting).toISOString() });
        await onSaved(); onClose();
      } catch (failure) { setError(errorMessage(failure, 'Could not save this circle.')); }
      finally { setPending(false); }
    }}>
      <BookChoice value={book} initialLabel={label} required onChange={(id, name) => { setBook(id); setLabel(name); }} />
      <label>Chapters per week<input name="pace" type="number" min="1" max="14" defaultValue={room.readingCircle?.chaptersPerWeek || 2} required /></label>
      <label>Maximum members<input name="capacity" type="number" min="2" max="24" defaultValue={room.readingCircle?.capacity || 8} required /></label>
      <label>Next meeting <input name="meeting" type="datetime-local" defaultValue={localInput(room.readingCircle?.nextMeeting)} required /></label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="comm-primary" disabled={pending || !book}>Save circle</button>
    </form>
  </CommunityDialog>;
}

function ThreadReply({ room, thread, refresh }) {
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState('');
  return <details><summary>Replies ({thread.replies.length})</summary>
    <ul className="desk-thread-replies">{thread.replies.map((reply) => <li key={reply._id}><strong>{reply.name}</strong><p>{reply.text}</p></li>)}</ul>
    <form className="desk-form" onSubmit={async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      setWaiting(true); setError('');
      try { await workbenchService.reply(room, thread._id, new FormData(form).get('text')); form.reset(); await refresh(true); }
      catch (failure) { setError(errorMessage(failure, 'Could not post this reply.')); }
      finally { setWaiting(false); }
    }}>
      <label>Reply<textarea name="text" rows={2} maxLength={900} required /></label>
      {error && <p role="alert">{error}</p>}
      <button className="edition-button" type="submit" disabled={waiting}>Post reply</button>
    </form>
  </details>;
}

export default function ChapterClub({ room, joined, canHost, refreshRoom }) {
  const { user } = useContext(AuthContext);
  const { communityReadOnly } = useSiteSettings();
  const [settings, setSettings] = useState(false);
  const [kind, setKind] = useState('discussion');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [remove, setRemove] = useState(null);
  const book = room.readingCircle?.book;
  const load = useCallback(() => joined && book
    ? workbenchService.getThreads(room.slug)
    : Promise.resolve({ data: { through: 0, threads: [] } }), [room.slug, joined, book]);
  const state = useCommunityResource(load);
  const { refresh } = state;
  useLiveStream({ 'chapter-club:changed': ({ slug }) => { if (slug === room.slug) refresh(true); } });
  useEffect(() => {
    if (!book || !joined) return;
    const onFocus = () => refresh(true);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [book, joined, refresh]);

  return <section className="edition-panel desk-panel">
    <div className="comm-section-heading"><h2>Chapter club</h2>
      {canHost && !communityReadOnly && <button type="button" className="edition-button" onClick={() => setSettings(true)}>{book ? 'Edit circle listing' : 'Set up reading circle'}</button>}
    </div>
    {!book ? <p className="desk-empty">The host can choose a catalog book to start a spoiler-safe discussion.</p> : <>
      <p className="edition-note">{room.currentBook} · {room.readingCircle.chaptersPerWeek} chapters/week
        {room.readingCircle.nextMeeting && ` · Next meeting ${new Date(room.readingCircle.nextMeeting).toLocaleString()}`}</p>
      <div className="desk-row"><Link className="edition-button" to={checkpointLink(book)}>Open chapter checkpoints</Link>
        <Link to="?tab=schedule">View reading schedule</Link>
        {joined && <button className="edition-button" type="button" onClick={() => refresh()}>Check progress</button>}
      </div>
      {!joined ? <p className="desk-empty">Join this room to read and post chapter threads.</p> : <>
        <CommunityState status={state.status} retry={refresh} error="Could not load chapter threads." />
        {state.status === 'ready' && <>
          <p className="edition-note">{state.data.through ? `Unlocked through chapter ${state.data.through}` : 'Your chapter threads unlock as you mark chapters complete.'}</p>
          {!state.data.threads.length && <p className="desk-empty">No chapter threads yet.</p>}
          {state.data.threads.map((thread) => <article className="desk-thread" key={thread._id}>
            <header><h3>Chapter {thread.chapter} · {thread.kind === 'annotation' ? 'Annotation' : 'Discussion'}</h3>
              {thread.locked ? <PiLock aria-label="Locked" /> : !communityReadOnly && (canHost || String(thread.author) === user?._id) &&
                <button type="button" className="edition-button" onClick={() => { setRemove(thread); setError(''); }}>Remove thread</button>}
            </header>
            {thread.locked ? <p>Complete chapter {thread.chapter} to reveal this thread.</p> : <>
              <p className="edition-note">{thread.name}</p>
              {thread.passage && <blockquote>{thread.passage}</blockquote>}
              <p>{thread.text}</p>
              {communityReadOnly ? <ul className="desk-thread-replies">{thread.replies.map((reply) => <li key={reply._id}><strong>{reply.name}</strong><p>{reply.text}</p></li>)}</ul>
                : <ThreadReply room={room.slug} thread={thread} refresh={refresh} />}
            </>}
          </article>)}
          {!communityReadOnly && state.data.through > 0 && <form className="desk-form desk-thread" onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const fields = Object.fromEntries(new FormData(form));
            setBusy(true); setError('');
            try { await workbenchService.createThread(room.slug, { ...fields, kind }); form.reset(); await refresh(true); }
            catch (failure) { setError(errorMessage(failure, 'Could not post this chapter thread.')); }
            finally { setBusy(false); }
          }}>
            <h3><PiNotePencil aria-hidden="true" /> Start a chapter thread</h3>
            <div className="desk-fields">
              <label>Chapter<input name="chapter" type="number" min="1" max={state.data.through} required defaultValue={state.data.through} /></label>
              <div><label htmlFor="chapter-thread-kind">Post type</label>
                <select id="chapter-thread-kind" value={kind} onChange={(event) => setKind(event.target.value)}><option value="discussion">Discussion</option><option value="annotation">Annotation</option></select>
              </div>
            </div>
            {kind === 'annotation' && <label>Passage<textarea name="passage" rows={2} maxLength={600} required /></label>}
            <label>Message<textarea name="text" rows={3} maxLength={1800} required /></label>
            {error && !remove && <p role="alert">{error}</p>}
            <button type="submit" className="edition-button edition-primary" disabled={busy}>Post chapter thread</button>
          </form>}
        </>}
      </>}
    </>}
    {settings && <CircleSettings room={room} onClose={() => setSettings(false)} onSaved={refreshRoom} />}
    {remove && <CommunityDialog title="Remove this chapter thread?" onClose={() => { if (!busy) setRemove(null); }}>
      <p>The thread and its replies will be removed from this room.</p>
      {error && <p role="alert">{error}</p>}
      <div className="comm-dialog-actions"><button type="button" disabled={busy} onClick={() => setRemove(null)}>Keep thread</button>
        <button type="button" className="comm-danger" disabled={busy} onClick={async () => {
          setBusy(true);
          try { await workbenchService.removeThread(room.slug, remove._id); setRemove(null); await refresh(true); }
          catch (failure) { setError(errorMessage(failure, 'Could not remove this thread.')); }
          finally { setBusy(false); }
        }}>Remove thread</button></div>
    </CommunityDialog>}
  </section>;
}
