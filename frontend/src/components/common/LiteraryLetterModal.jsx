import { useContext, useState } from 'react';
import { PiArrowClockwise, PiEnvelope, PiPaperPlaneTilt } from 'react-icons/pi';
import { AuthContext } from '../../context/AuthContext';
import { communityService } from '../../services/api';
import { CommunityAvatar, CommunityDialog, CommunityState } from '../community/CommunityUI';
import { dateLabel, errorMessage, postKey, useCommunityResource } from '../community/communityData';

export default function LiteraryLetterModal({ isOpen, onClose, initialRecipient, initialSubject = '' }) {
  const { user } = useContext(AuthContext);
  const inbox = useCommunityResource(communityService.getLetters, []);
  const directory = useCommunityResource(communityService.getLetterRecipients, []);
  const [tab, setTab] = useState(initialRecipient ? 'compose' : 'inbox');
  const [selected, setSelected] = useState(null);
  const [recipient, setRecipient] = useState(initialRecipient || '');
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen || !user) return null;

  const recipientId = directory.data.find((item) => item.id === recipient || item.handle === recipient)?.id || '';
  const letters = inbox.data.filter((letter) => tab === 'sent' ? letter.senderEmail === user.email : letter.recipientEmail === user.email);

  return (
    <CommunityDialog title="Mailbox" onClose={onClose}>
      <div className="comm-controls comm-mail-tabs" aria-label="Mailbox views">
        {['inbox', 'sent', 'compose'].map((view) => <button type="button" key={view} aria-pressed={tab === view} onClick={() => {
          setTab(view);
          setSelected(null);
          setError('');
        }}>{view[0].toUpperCase() + view.slice(1)}</button>)}
        {tab !== 'compose' && <button type="button" aria-label="Refresh letters" onClick={() => inbox.refresh()}><PiArrowClockwise /></button>}
      </div>
      {error && <p role="alert">{error}</p>}
      {tab === 'compose' ? (
        <>
          <CommunityState status={directory.status} retry={directory.refresh} />
          {directory.status === 'ready' && <form className="comm-form" onSubmit={async (event) => {
            event.preventDefault();
            if (!recipientId || !body.trim()) return;
            setSending(true);
            setError('');
            try {
              const { data } = await communityService.sendLetter({ recipientId, subject, body });
              inbox.setData((current) => [data, ...current]);
              setBody('');
              setSubject('');
              setTab('sent');
            } catch (err) {
              setError(errorMessage(err, 'Could not send the letter.'));
            } finally {
              setSending(false);
            }
          }}>
            <label>To<select required aria-label="Letter recipient" value={recipientId} onChange={(event) => setRecipient(event.target.value)}>
              <option value="">Choose a reader</option>
              {directory.data.map((reader) => <option key={reader.id} value={reader.id}>{reader.username}</option>)}
            </select></label>
            <label>Subject<input maxLength={160} value={subject} onChange={(event) => setSubject(event.target.value)} /></label>
            <label>Message<textarea required rows={5} maxLength={10000} value={body} onChange={(event) => setBody(event.target.value)} /></label>
            <div className="comm-dialog-actions"><button type="submit" className="comm-primary" disabled={sending || !recipientId || !body.trim()}><PiPaperPlaneTilt /> {sending ? 'Sending…' : 'Send letter'}</button></div>
          </form>}
        </>
      ) : selected ? (
        <article className="comm-letter-detail">
          <button type="button" onClick={() => setSelected(null)}>Back to {tab}</button>
          <h3>{selected.subject}</h3>
          <p className="comm-muted">{tab === 'sent' ? `To ${selected.recipientName}` : `From ${selected.senderName}`} · {dateLabel(selected.createdAt)}</p>
          <p className="comm-post-body">{selected.body}</p>
        </article>
      ) : (
        <>
          <CommunityState status={inbox.status} retry={inbox.refresh} />
          {inbox.status === 'ready' && !letters.length && <div className="comm-state">{tab === 'sent' ? 'No sent letters.' : 'Your inbox is empty.'}</div>}
          {inbox.status === 'ready' && letters.map((letter) => (
            <button className="comm-letter-row" key={postKey(letter)} type="button" onClick={async () => {
              setSelected(letter);
              if (tab === 'inbox' && !letter.opened) {
                try {
                  const { data } = await communityService.openLetter(postKey(letter));
                  inbox.setData((current) => current.map((item) => postKey(item) === postKey(letter) ? data.letter : item));
                } catch {
                  setError('Could not mark the letter as read.');
                }
              }
            }}>
              <CommunityAvatar name={tab === 'inbox' ? letter.senderName : letter.recipientName} image={tab === 'inbox' ? letter.senderAvatar : ''} />
              <span><strong>{letter.subject}</strong><small>{tab === 'inbox' ? letter.senderName : letter.recipientName} · {dateLabel(letter.createdAt)}</small></span>
              {tab === 'inbox' && !letter.opened && <PiEnvelope aria-label="Unread" />}
            </button>
          ))}
        </>
      )}
    </CommunityDialog>
  );
}
