import mongoose from 'mongoose';

const studioRecordSchema = new mongoose.Schema({
  kind: { type: String, enum: ['nomination', 'vote', 'bingo', 'prediction', 'relay', 'capsule', 'preferences'], required: true },
  key: { type: String, unique: true, sparse: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  room: { type: String, required: true },
  round: String,
  author: String,
  book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book' },
  selection: { type: mongoose.Schema.Types.ObjectId, ref: 'StudioRecord' },
  text: String,
  title: String,
  unlockAt: Date,
  tiles: [Number],
  pinnedTool: String,
}, { timestamps: true });

studioRecordSchema.index({ room: 1, kind: 1, round: 1, createdAt: -1 });
studioRecordSchema.index({ owner: 1, kind: 1, createdAt: -1 });

export const StudioRecord = mongoose.model('StudioRecord', studioRecordSchema);
