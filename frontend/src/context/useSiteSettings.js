import { createContext, useContext } from 'react';

export const defaults = { communityReadOnly: false, studioReadOnly: false, newsletterOpen: true };
export const SiteSettingsContext = createContext(defaults);

export const useSiteSettings = () => useContext(SiteSettingsContext);
