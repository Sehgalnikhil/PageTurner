import mongoose from 'mongoose';

const siteSettingsSchema = new mongoose.Schema({
  _id: { type: String, default: 'site' },
  initialized: { type: Boolean, default: false },
  communityReadOnly: { type: Boolean, default: false },
  studioReadOnly: { type: Boolean, default: false },
  newsletterOpen: { type: Boolean, default: true },
}, { timestamps: true });

export const SiteSettings = mongoose.model('SiteSettings', siteSettingsSchema);

export async function readSiteSettings() {
  return await SiteSettings.findById('site').lean() || {
    communityReadOnly: false, studioReadOnly: false, newsletterOpen: true,
  };
}
