import { useCallback, useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { PiCloudRain, PiFire, PiSpeakerHigh, PiSpeakerSlash, PiTimer } from 'react-icons/pi';
import { useSnackbar } from 'notistack';
import { AuthContext } from '../../context/AuthContext';
import { ambientAudio } from '../../utils/ambientAudioEngine';
import { communityService } from '../../services/api';
import { useLiveStream } from '../../utils/liveEvents';
import { CommunityAvatar, CommunityState } from '../community/CommunityUI';
import { errorMessage, postKey, useCommunityResource } from '../community/communityData';

const MIX = [
  ['rain', 'Rain', PiCloudRain, 45],
  ['fireplace', 'Fireplace', PiFire, 35],
  ['clock', 'Clock', PiTimer, 25],
];

export default function AmbientSoundboard({ parlourSlug, parlourTitle }) {
  const { user } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const load = useCallback(() => communityService.getSprint(parlourSlug), [parlourSlug]);
  const state = useCommunityResource(load);
  const [now, setNow] = useState(Date.now);
  const [pending, setPending] = useState(false);
  const [sound, setSound] = useState(false);
  const [volumes, setVolumes] = useState(() => Object.fromEntries(MIX.map(([id, , , initial]) => [id, initial])));
  const sprint = state.data;
  const seconds = sprint ? Math.max(0, Math.ceil((new Date(sprint.expiresAt).getTime() - now) / 1000)) : 0;
  const member = sprint?.participants?.find((item) => item.name === user?.username);
  const timer = [Math.floor(seconds / 60), seconds % 60].map((value) => String(value).padStart(2, '0')).join(':');

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(interval); ambientAudio.stop(); };
  }, []);

  useLiveStream({
    'sprint:joined': (payload) => {
      if (payload?.parlourSlug === parlourSlug) state.setData(payload.sprint);
    },
  });

  const run = async (complete = false) => {
    if (!user) {
      navigate('/login', { state: { from: { pathname: location.pathname + location.search } } });
      return;
    }
    setPending(true);
    try {
      const { data } = complete
        ? await communityService.completeSprint(parlourSlug, { sprintId: postKey(sprint) })
        : await communityService.joinSprint(parlourSlug);
      setNow(Date.now());
      state.setData(data.sprint);
      if (complete) enqueueSnackbar('Sprint completed. 50 XP earned.', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar(errorMessage(error, 'Could not update the sprint.'), { variant: 'error' });
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="comm-sprint" aria-label="Reading sprint">
      <div className="comm-sprint-timer">
        <p>{parlourTitle}</p>
        <strong aria-label={seconds ? 'Time remaining' : 'Sprint duration'}>{seconds || sprint ? timer : '25:00'}</strong>
        <small>{seconds ? `${sprint.participants.length} participating` : member && !member.completed ? 'Sprint finished' : '25-minute reading sprint'}</small>
      </div>
      <CommunityState status={state.status} retry={state.refresh} />
      {state.status === 'ready' && (
        <div className="comm-sprint-actions">
          {seconds && member ? <p role="status">You’re in this sprint.</p> :
            !seconds && member && !member.completed ? <button className="comm-primary" type="button" disabled={pending} onClick={() => run(true)}>Complete sprint</button> :
              <button className="comm-primary" type="button" disabled={pending} onClick={() => run()}>{seconds ? 'Join sprint' : 'Start sprint'}</button>}
        </div>
      )}
      {seconds > 0 && sprint?.participants?.length > 0 && <ul className="comm-sprint-people">
        {sprint.participants.map((item) => <li key={item.name}><CommunityAvatar name={item.name} image={item.avatar} /> {item.name}</li>)}
      </ul>}
      <div className="comm-sound">
        <div className="comm-section-heading"><h3>Ambient sound</h3>
          <button className="comm-icon" type="button" aria-pressed={sound} aria-label="Ambient sound" onClick={() => {
            const active = ambientAudio.toggle();
            if (active) MIX.forEach(([id]) => ambientAudio.setVolume(id, volumes[id] / 100));
            setSound(active);
          }}>{sound ? <PiSpeakerHigh /> : <PiSpeakerSlash />}</button>
        </div>
        {MIX.map(([id, name, Icon]) => <label key={id}><span><Icon /> {name}</span><input type="range" min="0" max="100" value={volumes[id]} onChange={(event) => {
          const value = Number(event.target.value);
          setVolumes((current) => ({ ...current, [id]: value }));
          ambientAudio.setVolume(id, value / 100);
        }} /></label>)}
      </div>
    </section>
  );
}
