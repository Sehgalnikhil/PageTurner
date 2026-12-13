import mongoose from 'mongoose';
//
const annotationSchema = mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    username: {
      type: String,
      required: true,
    },
    bookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    cfiRange: {
      type: String,
      default: '',
    },
    page: {
      type: Number,
      default: 1,
    },
    selectedText: {
      type: String,
      required: true,
    },
    color: {
      type: String,
      enum: ['gold', 'burgundy', 'sage'],
      default: 'gold',
    },
    marginNote: {
      type: String,
      default: '',
    },
    isPublic: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

annotationSchema.index({ bookId: 1, userId: 1, createdAt: -1 });
annotationSchema.index({ bookId: 1, isPublic: 1 });

export const Annotation = mongoose.model('Annotation', annotationSchema);
