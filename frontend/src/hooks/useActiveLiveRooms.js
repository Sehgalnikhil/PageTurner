import { useCallback, useEffect } from 'react';
import { useCommunityResource } from '../components/community/communityData';
import { liveRoomService } from '../services/api';

export function useActiveLiveRooms(room, enabled = true) {
  const load = useCallback(() => enabled ? liveRoomService.active(room) : Promise.resolve({ data: [] }), [enabled, room]);
  const state = useCommunityResource(load, []);
  const { refresh } = state;
  useEffect(() => {
    if (!enabled) return;
    const update = () => {
      if (document.visibilityState === 'visible') refresh(true);
    };
    const timer = window.setInterval(update, 3000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [enabled, refresh]);
  return state;
}
