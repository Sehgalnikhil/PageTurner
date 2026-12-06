import mongoose from 'mongoose';

const transactionSchema = mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    provider: {
      type: String,
      enum: ['stripe', 'razorpay', 'sandbox'],
      default: 'sandbox',
    },
    sessionId: {
      type: String,
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['subscription', 'book_purchase', 'gift'],
      default: 'subscription',
    },
    plan: {
      type: String,
      enum: ['free', 'patron', 'curator', 'none'],
      default: 'patron',
    },
    billingCycle: {
      type: String,
      enum: ['monthly', 'annual', 'one-time'],
      default: 'monthly',
    },
    amount: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'refunded'],
      default: 'pending',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

transactionSchema.index({ userId: 1, createdAt: -1 });

export const Transaction = mongoose.model('Transaction', transactionSchema);
