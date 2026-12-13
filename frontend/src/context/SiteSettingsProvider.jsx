import { useCallback, useEffect, useState } from 'react';
import { systemService } from '../services/api';
import { useLiveStream } from '../utils/liveEvents';

import { defaults, SiteSettingsContext } from './useSiteSettings';

export function SiteSettingsProvider({ children }) {
  const [settings, setSettings] = useState(defaults);
  const refresh = useCallback(() => {
    systemService.getSiteSettings().then(({ data }) => setSettings({ ...defaults, ...data })).catch(() => {});
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useLiveStream({
    connected: refresh,
    'site:settings': (update) => setSettings((current) => ({ ...current, ...update })),
  });
  return <SiteSettingsContext.Provider value={settings}>{children}</SiteSettingsContext.Provider>;
}
