import mongoose from 'mongoose';

const readingProgressSchema = mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    bookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    cfi: {
      type: String,
      default: '',
    },
    page: {
      type: Number,
      default: 1,
    },
    totalPages: {
      type: Number,
      default: 1,
    },
    percentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    readingMinutes: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['want-to-read', 'reading', 'finished'],
      default: 'reading',
    },
    lastReadAt: {
      type: Date,
      default: Date.now,
    },
    finishedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

readingProgressSchema.index({ userId: 1, bookId: 1 }, { unique: true });

export const ReadingProgress = mongoose.model('ReadingProgress', readingProgressSchema);
