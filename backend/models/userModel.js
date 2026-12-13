import mongoose from 'mongoose';

const userSchema = mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    avatar: {
      type: String,
      default: 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=200&auto=format&fit=crop&q=80',
    },
    sanctuaryXp: {
      type: Number,
      default: 1240,
    },
    sanctuaryLevel: {
      type: Number,
      default: 4,
    },
    badges: {
      type: [String],
      default: ['Night Owl Reader', 'Marginalia Scribe', 'Classics Initiate'],
    },
    dailyInspirationClaimedAt: {
      type: Date,
      default: null,
    },
    bio: {
      type: String,
      default: 'Collecting quiet hours, dog-eared classics, and candlelit marginalia.',
    },
    favoriteGenres: {
      type: [String],
      default: ['Fiction', 'Classics', 'Philosophy'],
    },
    readingGoal: {
      type: Number,
      default: 24,
    },
    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    following: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    suspendedAt: { type: Date, default: null },
    sessionsRevokedAt: { type: Date, default: null },
    adminPlanOverride: { type: String, enum: ['free', 'patron', 'curator', null], default: null },
    // Monetization & Subscription Entitlements
    plan: {
      type: String,
      enum: ['free', 'patron', 'curator'],
      default: 'free',
    },
    subscriptionStatus: {
      type: String,
      enum: ['active', 'trialing', 'past_due', 'canceled', 'none'],
      default: 'none',
    },
    billingCycle: {
      type: String,
      enum: ['monthly', 'annual'],
      default: 'monthly',
    },
    stripeCustomerId: { type: String, default: '' },
    stripeSubscriptionId: { type: String, default: '' },
    currentPeriodEnd: { type: Date, default: null },
    aiQueriesToday: { type: Number, default: 0 },
    aiQueriesResetAt: { type: Date, default: Date.now },
    purchasedBooks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Book' }],
    savedShelf: [
      {
        bookId: { type: String, required: true },
        title: String,
        author: String,
        publishYear: Number,
        category: String,
        image: String,
        averageRating: { type: Number, default: 0 },
        readingStatus: {
          type: String,
          enum: ['want-to-read', 'currently-reading', 'finished'],
          default: 'want-to-read',
        },
        progress: { type: Number, default: 0 },
        notes: { type: String, default: '' },
        journalNotes: [
          {
            id: String,
            text: String,
            createdAt: Date,
          },
        ],
        highlights: [
          {
            id: String,
            quote: String,
            page: String,
            note: String,
            createdAt: Date,
          },
        ],
        savedAt: { type: Date, default: Date.now },
        lastUpdated: { type: Date, default: Date.now },
      },
    ],
    resetPasswordToken: {
      type: String,
    },
    resetPasswordExpires: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

export const User = mongoose.model('User', userSchema);
