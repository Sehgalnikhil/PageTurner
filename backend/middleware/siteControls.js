import { readSiteSettings } from '../models/siteSettingsModel.js';

export const stopWritesWhen = (key, message, { allowAdmin = true } = {}) => async (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  try {
    const settings = await readSiteSettings();
    if (settings[key] && (!allowAdmin || req.user?.role !== 'admin')) {
      return res.status(423).json({ message });
    }
    next();
  } catch (error) {
    next(error);
  }
};
