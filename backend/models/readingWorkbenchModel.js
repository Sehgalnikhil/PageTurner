import mongoose from 'mongoose';

const { Schema } = mongoose;
const reference = (ref) => ({ type: Schema.Types.ObjectId, ref, required: true });

const checkpoint = new Schema({
  reader: reference('User'),
  book: reference('Book'),
  chapter: { type: Number, required: true },
  title: String,
  note: String,
  page: Number,
  location: String,
}, { timestamps: true });
checkpoint.index({ reader: 1, book: 1, chapter: 1 }, { unique: true });

const reply = new Schema({ author: reference('User'), name: String, text: String }, { timestamps: true });
const thread = new Schema({
  room: reference('Parlour'),
  book: reference('Book'),
  author: reference('User'),
  name: String,
  chapter: { type: Number, required: true },
  kind: { type: String, enum: ['discussion', 'annotation'], required: true },
  text: String,
  passage: String,
  replies: [reply],
}, { timestamps: true });
thread.index({ room: 1, createdAt: -1 });

const connection = new Schema({
  reader: reference('User'),
  first: reference('Annotation'),
  second: reference('Annotation'),
  theme: String,
  note: String,
}, { timestamps: true });
connection.index({ reader: 1, first: 1, second: 1 }, { unique: true });
connection.index({ reader: 1, createdAt: -1 });

export const ChapterCheckpoint = mongoose.model('ChapterCheckpoint', checkpoint);
export const ChapterThread = mongoose.model('ChapterThread', thread);
export const PassageConnection = mongoose.model('PassageConnection', connection);
