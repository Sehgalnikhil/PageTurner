import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { CommunityDialog, CommunityState } from './community/CommunityUI';
import { errorMessage, useCommunityResource } from './community/communityData';
import { workbenchService } from '../services/api';

export default function ReaderCheckpoint({ book, page, location, onClose, onJump }) {
  const load = useCallback(() => workbenchService.getRecap(book), [book]);
  const data = useCommunityResource(load);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  return <CommunityDialog title="Pick up where you left off" onClose={onClose}>
    <CommunityState status={data.status} retry={data.refresh} error="Could not load your checkpoints." />
    {data.status === 'ready' && <>
      <div className="desk-recap">
        {data.data.through ? <h3>Recap through chapter {data.data.through}</h3> : <p>Mark a chapter complete to start a private recap and unlock chapter threads in your reading circle.</p>}
        {data.data.checkpoints.map((mark) => <details key={mark._id} open={mark.chapter === data.data.through}>
          <summary>Chapter {mark.chapter}{mark.title ? ` · ${mark.title}` : ''} · page {mark.page}</summary>
          {mark.note && <p>{mark.note}</p>}
          <button type="button" className="edition-button" onClick={() => { onJump(mark.page, mark.location); onClose(); }}>Go to checkpoint</button>
        </details>)}
        {data.data.notes.length > 0 && <details><summary>Highlights through this checkpoint</summary>
          {data.data.notes.map((note) => <blockquote key={note._id}>{note.selectedText}{note.marginNote && <p>{note.marginNote}</p>}
            <button type="button" className="edition-button" onClick={() => { onJump(note.page, note.cfiRange); onClose(); }}>Open highlight</button>
          </blockquote>)}
        </details>}
      </div>
      <form className="comm-form" onSubmit={async (event) => {
        event.preventDefault();
        const fields = Object.fromEntries(new FormData(event.currentTarget));
        setPending(true); setError(''); setMessage('');
        try {
          await workbenchService.saveChapter(book, { ...fields, location: Number(fields.page) === page ? location : '' });
          await data.refresh(true);
          setMessage(`Chapter ${fields.chapter} saved.`);
        } catch (failure) { setError(errorMessage(failure, 'Could not save your checkpoint.')); }
        finally { setPending(false); }
      }}>
        <h3>Mark a chapter complete</h3>
        <div className="desk-fields">
          <label>Chapter number<input name="chapter" type="number" min="1" max="10000" required defaultValue={data.data.through + 1} /></label>
          <label>Ending page<input name="page" type="number" min="1" max="100000" defaultValue={page} required /></label>
        </div>
        <label>Chapter title <input name="title" maxLength={160} /></label>
        <label>What happened or stood out? <textarea name="note" rows={2} maxLength={1600} /></label>
        {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
        <div className="comm-dialog-actions"><Link to="/reading-desk?tab=connections">Books in Conversation</Link>
          <button type="submit" disabled={pending} className="comm-primary">Save completed chapter</button></div>
      </form>
    </>}
  </CommunityDialog>;
}
