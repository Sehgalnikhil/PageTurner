import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  _id: { type: mongoose.Schema.Types.ObjectId, ref: 'Parlour' },
  revision: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  participants: { type: [mongoose.Schema.Types.Mixed], default: [] },
  messages: { type: [mongoose.Schema.Types.Mixed], default: [] },
  timer: { type: mongoose.Schema.Types.Mixed, default: null },
}, { versionKey: false });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const LiveRoom = mongoose.model('LiveRoom', schema);
