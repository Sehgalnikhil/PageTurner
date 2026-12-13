import { useContext, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { AuthContext } from '../../context/AuthContext';
import { communityService } from '../../services/api';
import { useLiveStream } from '../../utils/liveEvents';
import { CommunityAvatar, CommunityDialog, CommunityState } from '../community/CommunityUI';
import { errorMessage, postKey, useCommunityResource } from '../community/communityData';

const SIDES = ['thesis', 'antithesis'];

export default function SocraticDebateLectern() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const { enqueueSnackbar } = useSnackbar();
  const state = useCommunityResource(communityService.getDebate);
  const [writing, setWriting] = useState(false);
  const [pending, setPending] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [summary, setSummary] = useState(null);
  const signIn = () => navigate('/login', { state: { from: { pathname: location.pathname + location.search } } });
  useLiveStream({ 'debate:changed': () => state.refresh(true), 'debate:voted': () => state.refresh(true), 'debate:argument': () => state.refresh(true) });
  const debate = state.data;
  const userId = String(user?._id || user?.id || '');

  return (
    <section>
      <div className="comm-section-heading"><h2>Weekly debate</h2>
        {debate && <button className="comm-primary" type="button" onClick={() => user ? setWriting(true) : signIn()}>Add argument</button>}
      </div>
      <CommunityState status={state.status} retry={state.refresh} />
      {state.status === 'ready' && !debate && <div className="comm-state">There is no active debate.</div>}
      {debate && <>
        <article className="comm-post comm-debate-intro">
          <span className="comm-tag">{debate.book}</span><h3>{debate.topic}</h3>
          <p>{debate.motion}</p>{debate.context && <p className="comm-muted">{debate.context}</p>}
        </article>
        <div className="comm-debate-grid">
          {SIDES.map((side) => {
            const votes = debate[`${side}Votes`] || [];
            return <section key={side} className="comm-post">
              <h3 className="comm-debate-side">{debate[`${side}Label`]}</h3>
              <button className="comm-vote" type="button" aria-pressed={Boolean(userId && votes.includes(userId))}
                disabled={pending} onClick={async () => {
                  if (!user) { signIn(); return; }
                  setPending(true);
                  try {
                    await communityService.voteDebate(side);
                    await state.refresh(true);
                  } catch (error) {
                    enqueueSnackbar(errorMessage(error, 'Could not save your vote.'), { variant: 'error' });
                  } finally {
                    setPending(false);
                  }
                }}>Vote · {votes.length}</button>
              <div className="comm-replies">
                {(debate.arguments || []).filter((item) => item.stance === side).map((item) => (
                  <div className="comm-reply" key={postKey(item)}>
                    <CommunityAvatar name={item.author} image={item.authorAvatar} />
                    <div><Link className="comm-author" to={`/reader/${encodeURIComponent(item.authorHandle)}`}>{item.author}</Link><p>{item.text}</p></div>
                  </div>
                ))}
              </div>
            </section>;
          })}
        </div>
        <div className="comm-post">
          <button type="button" className="comm-vote" disabled={aiBusy} onClick={async () => {
            setAiBusy(true);
            try {
              const { data } = await communityService.getDebateAiSynthesis();
              setSummary(data);
            } catch (error) {
              enqueueSnackbar(errorMessage(error, 'Could not summarize the debate.'), { variant: 'error' });
            } finally {
              setAiBusy(false);
            }
          }}>{aiBusy ? 'Summarizing…' : 'Summarize arguments'}</button>
          {summary && <div className="comm-post-body"><strong>AI summary</strong><p>{summary.synthesis}</p><p>{summary.followUpQuestion}</p></div>}
        </div>
      </>}
      {writing && <CommunityDialog title="Add an argument" onClose={() => setWriting(false)}>
        <form className="comm-form" onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          try {
            await communityService.addDebateArgument(Object.fromEntries(new FormData(event.currentTarget)));
            setWriting(false);
            setSummary(null);
            await state.refresh(true);
          } catch (error) {
            enqueueSnackbar(errorMessage(error, 'Could not post the argument.'), { variant: 'error' });
          } finally {
            setPending(false);
          }
        }}>
          <label>Position<select name="stance"><option value="thesis">Thesis</option><option value="antithesis">Antithesis</option></select></label>
          <label>Argument<textarea autoFocus required name="text" rows={5} maxLength={2000} /></label>
          <div className="comm-dialog-actions"><button type="submit" className="comm-primary" disabled={pending}>Post argument</button></div>
        </form>
      </CommunityDialog>}
    </section>
  );
}
