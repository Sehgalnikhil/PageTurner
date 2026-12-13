import mongoose from 'mongoose';

const dispatchSubscriberSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true },
  },
  { timestamps: { createdAt: 'subscribedAt', updatedAt: false }, versionKey: false }
);

export const DispatchSubscriber = mongoose.model('DispatchSubscriber', dispatchSubscriberSchema);
