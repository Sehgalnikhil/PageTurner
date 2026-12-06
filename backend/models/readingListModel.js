import mongoose from 'mongoose';

const readingListSchema = mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ownerName: { type: String, required: true },
    ownerHandle: { type: String, required: true },
    ownerAvatar: { type: String, default: '/images/eleanor-avatar.jpg' },
    isPublic: { type: Boolean, default: true },
    tags: [{ type: String }],
    books: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Book' }],
    likes: [{ type: String }],
    cloneCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

readingListSchema.index({ isPublic: 1, createdAt: -1 });
readingListSchema.index({ ownerId: 1 });

export const ReadingList = mongoose.model('ReadingList', readingListSchema);
