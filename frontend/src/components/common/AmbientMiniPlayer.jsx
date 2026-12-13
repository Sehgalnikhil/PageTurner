import { useState, useEffect } from 'react';
import {
  PiCloudRainBold,
  PiFlameBold,
  PiClockBold,
  PiSpeakerHighBold,
  PiSpeakerSlashBold,
  PiSlidersHorizontalBold,
  PiXBold,
} from 'react-icons/pi';
import { ambientAudio } from '../../utils/ambientAudioEngine';

const AmbientMiniPlayer = () => {
  const [activeVibe, setActiveVibe] = useState('off');
  const [expanded, setExpanded] = useState(false);
  const [volumes, setVolumes] = useState({
    rain: 0.45,
    fireplace: 0.35,
    clock: 0.25,
  });

  useEffect(() => {
    const handleAmbientEvent = (e) => {
      const next = e.detail?.vibe || 'off';
      setActiveVibe(next);
      if (next !== 'off') {
        ambientAudio.start();
        ambientAudio.setVolume('rain', next === 'rain' ? volumes.rain : 0);
        ambientAudio.setVolume('fireplace', next === 'fireplace' ? volumes.fireplace : 0);
        ambientAudio.setVolume('clock', next === 'clock' ? volumes.clock : 0);
      } else {
        ambientAudio.stop();
        setExpanded(false);
      }
    };

    window.addEventListener('pt:ambient-changed', handleAmbientEvent);
    return () => window.removeEventListener('pt:ambient-changed', handleAmbientEvent);
  }, [volumes]);

  if (activeVibe === 'off' && !ambientAudio.isPlaying) {
    return null;
  }

  const handleVolumeChange = (channel, val) => {
    const num = Number(val);
    setVolumes((prev) => ({ ...prev, [channel]: num }));
    if (!ambientAudio.isPlaying) {
      ambientAudio.start();
    }
    ambientAudio.setVolume(channel, num);
  };

  const handleStopAll = () => {
    ambientAudio.stop();
    setActiveVibe('off');
    setExpanded(false);
    window.dispatchEvent(new CustomEvent('pt:ambient-stopped'));
  };

  return (
    <div className="fixed bottom-5 left-5 z-40 flex flex-col items-start gap-2">
      {expanded && (
        <div className="w-64 rounded-2xl bg-[#FFFDF9]/95 backdrop-blur-md border border-[#DFCBB5] shadow-[0_16px_40px_rgba(32,20,12,0.2)] p-4 text-left animate-fade-in space-y-3">
          <div className="flex items-center justify-between border-b border-[#EFE5D6] pb-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.18em] font-bold text-[#8F1738]">
              Ambient Sound Mixer
            </span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="p-1 text-[#7A6C60] hover:text-[#30221C] cursor-pointer"
              aria-label="Collapse mixer"
            >
              <PiXBold className="text-xs" />
            </button>
          </div>

          {[
            { key: 'rain', label: 'Cathedral Rain', icon: PiCloudRainBold },
            { key: 'fireplace', label: 'Hearth Fire', icon: PiFlameBold },
            { key: 'clock', label: 'Study Clock', icon: PiClockBold },
          ].map(({ key, label, icon: Icon }) => (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-sans text-[#30221C]">
                <span className="flex items-center gap-1.5 font-medium">
                  <Icon className="text-[#8F1738] text-xs" />
                  <span>{label}</span>
                </span>
                <span className="font-mono text-[10px] text-[#7A6C60]">
                  {Math.round(volumes[key] * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volumes[key]}
                onChange={(e) => handleVolumeChange(key, e.target.value)}
                className="w-full accent-[#8F1738] h-1.5 bg-[#E5D7C2] rounded-lg cursor-pointer"
              />
            </div>
          ))}
        </div>
      )}

      {/* Floating Mini Pill */}
      <div className="h-10 px-3.5 rounded-full bg-[#30221C]/95 backdrop-blur-md text-[#FAF5EC] border border-[#D2AD76]/35 shadow-[0_10px_28px_rgba(24,14,10,0.28)] flex items-center gap-2.5 text-xs">
        <PiSpeakerHighBold className="text-[#D2AD76] text-sm" />
        <span className="flex items-end gap-[2px] h-3" aria-hidden="true">
          <span className="w-[2px] h-2 bg-[#D2AD76] rounded-full animate-[pulse_0.8s_ease-in-out_infinite]" />
          <span className="w-[2px] h-3 bg-[#F8E4DE] rounded-full animate-[pulse_0.6s_ease-in-out_infinite_0.15s]" />
          <span className="w-[2px] h-1.5 bg-[#D2AD76] rounded-full animate-[pulse_1s_ease-in-out_infinite_0.3s]" />
        </span>
        <span className="font-serif italic capitalize text-[12px]">
          {activeVibe === 'fireplace' ? 'Hearth' : activeVibe}
        </span>

        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          title="Mix ambient channels"
          className="p-1.5 rounded-full hover:bg-white/10 text-[#F5DEC0] cursor-pointer transition-colors"
        >
          <PiSlidersHorizontalBold className="text-xs" />
        </button>

        <button
          type="button"
          onClick={handleStopAll}
          title="Mute & stop ambient audio"
          className="p-1.5 rounded-full hover:bg-[#8F1738] text-stone-300 hover:text-white cursor-pointer transition-colors"
        >
          <PiSpeakerSlashBold className="text-xs" />
        </button>
      </div>
    </div>
  );
};

export default AmbientMiniPlayer;
