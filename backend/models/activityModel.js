import mongoose from 'mongoose';

const activitySchema = mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorName: { type: String, required: true },
    actorHandle: { type: String, required: true },
    actorAvatar: { type: String, default: '/images/eleanor-avatar.jpg' },
    type: {
      type: String,
      enum: [
        'started_book',
        'finished_book',
        'highlighted_passage',
        'joined_parlour',
        'created_list',
        'published_reflection',
      ],
      required: true,
    },
    targetTitle: { type: String, required: true },
    targetId: { type: String, default: '' },
    excerpt: { type: String, default: '' },
  },
  { timestamps: true }
);

activitySchema.index({ createdAt: -1 });
activitySchema.index({ actorHandle: 1, createdAt: -1 });

export const Activity = mongoose.model('Activity', activitySchema);
