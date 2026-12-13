import { useEffect, useRef, useState } from 'react';
import { PiChatCircle, PiHandPalm, PiPaperPlaneTilt, PiTimer } from 'react-icons/pi';
import { useSiteSettings } from '../../context/useSiteSettings';
import { errorMessage } from './communityData';

function FocusTimer({ timer, participants, session, runFeature }) {
  const [pending, setPending] = useState(false);
  const [issue, setIssue] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const end = timer?.endsAt;
  useEffect(() => {
    if (!end) return;
    const tick = () => setNow(Date.now());
    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [end]);
  const seconds = end ? Math.max(0, Math.ceil((end - now) / 1000)) : 0;
  const ended = Boolean(timer) && seconds === 0;
  const mayStop = Boolean(timer && (timer.startedBy === session || !participants.some(({ id }) => id === timer.startedBy)));
  const readingTime = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const update = async (minutes) => {
    setPending(true);
    setIssue('');
    try { await runFeature('timer', { minutes }); }
    catch (error) { setIssue(errorMessage(error, 'Could not update the focus timer.')); }
    finally { setPending(false); }
  };
  return <section className="live-tool-panel" aria-label="Focus timer">
    <h3><PiTimer aria-hidden="true" /> Focus timer</h3>
    {seconds > 0 ? <>
      <output className="live-timer" aria-label="Time remaining" aria-live="off">{readingTime}</output>
      <p className="live-status">Started by {timer.name}</p>
      {mayStop && <button className="edition-button" type="button" disabled={pending} onClick={() => update(0)}>End timer</button>}
    </> : <>
      <p className="live-status" role="status">{ended ? 'Focus time is up.' : 'Start a shared clock for silent reading.'}</p>
      <div className="live-control-row">{[5, 10, 15, 25].map((minutes) => (
        <button className="edition-button" key={minutes} type="button" disabled={pending}
          onClick={() => update(minutes)}>{minutes} min</button>
      ))}</div>
    </>}
    {issue && <p className="live-status" role="alert">{issue}</p>}
  </section>;
}

function CallChat({ messages, session, runFeature }) {
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [issue, setIssue] = useState('');
  const { communityReadOnly } = useSiteSettings();
  const log = useRef(null);
  const follow = useRef(true);
  const newest = messages.at(-1)?.id;
  useEffect(() => {
    if (follow.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [newest]);

  return <section className="live-tool-panel" aria-labelledby="live-chat-title">
    <h3 id="live-chat-title"><PiChatCircle aria-hidden="true" /> Call chat</h3>
    <p className="live-status">Messages are visible to readers in this call.</p>
    <div className="live-chat-log" role="log" aria-label="Call messages" ref={log} tabIndex={0} onScroll={(event) => {
      const box = event.currentTarget;
      follow.current = box.scrollHeight - box.scrollTop - box.clientHeight < 45;
    }}>
      {!messages.length && <p className="live-status">No messages yet.</p>}
      {messages.map((message) => <article key={message.id} className="live-chat-message">
        <div><strong>{message.sender === session ? 'You' : message.name}</strong>
          <time dateTime={new Date(message.sentAt).toISOString()}>{new Date(message.sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time></div>
        <p>{message.text}</p>
      </article>)}
    </div>
    {communityReadOnly ? <p className="live-status">Chat is temporarily read-only.</p> :
      <form className="live-chat-form" onSubmit={async (event) => {
        event.preventDefault();
        if (pending || !draft.trim()) return;
        setPending(true);
        setIssue('');
        try {
          await runFeature('message', { text: draft });
          follow.current = true;
          setDraft('');
        } catch (error) { setIssue(errorMessage(error, 'Could not send your message.')); }
        finally { setPending(false); }
      }}>
        <input type="text" aria-label="Message to the call" placeholder="Message the call…" maxLength={500} value={draft}
          onChange={(event) => setDraft(event.target.value)} readOnly={pending} />
        <button className="edition-button" type="submit" disabled={pending || !draft.trim()}><PiPaperPlaneTilt aria-hidden="true" /> Send</button>
      </form>}
    {issue && <p className="live-status" role="alert">{issue}</p>}
  </section>;
}

export default function LiveCallTools({ call }) {
  const requests = call.participants.filter((participant) => participant.hand);
  return <div className="live-tool-layout">
    <div className="live-tool-stack">
      <section className="live-tool-panel" aria-label="Raised hands">
        <h3><PiHandPalm aria-hidden="true" /> Raised hands</h3>
        <div aria-live="polite">{requests.length ? <ul className="live-hand-list">
          {requests.map(({ id, name }) => <li key={id}>{id === call.session ? 'You' : name}</li>)}
        </ul> : <p className="live-status">No hands raised.</p>}</div>
      </section>
      <FocusTimer timer={call.timer} participants={call.participants} session={call.session} runFeature={call.runFeature} />
    </div>
    <CallChat messages={call.messages} session={call.session} runFeature={call.runFeature} />
  </div>;
}
