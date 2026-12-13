import express from 'express';
import mongoose from 'mongoose';
import { Book } from '../models/bookModel.js';
import { ReadingProgress } from '../models/readingProgressModel.js';
import { Annotation } from '../models/annotationModel.js';
import { Activity } from '../models/activityModel.js';
import { Marginalia } from '../models/marginaliaModel.js';
import { User } from '../models/userModel.js';
import { protect } from '../middleware/authMiddleware.js';
import { aiService } from '../services/aiService.js';
import { auditEmitter } from '../utils/eventBus.js';

const router = express.Router();

// ============================================================
// PERSONAL READING SHELF (MONGODB PERSISTENCE)
// ============================================================

// @route   GET /reader/shelf
// @desc    Get authenticated user's persisted reading shelf
// @access  Private
router.get('/shelf', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('savedShelf').lean();
    const items = user?.savedShelf || [];
    const ids = items.map((item) => item.bookId).filter((id) => mongoose.Types.ObjectId.isValid(id));
    const books = await Book.find({ _id: { $in: ids } }).select('title author publishYear category image averageRating').lean();
    const current = new Map(books.map((book) => [String(book._id), book]));
    const shelf = items.map((item) => ({
      ...item, ...current.get(item.bookId), _id: item.bookId,
    }));
    res.status(200).json({ shelf });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /reader/shelf
// @desc    Replace/sync authenticated user's reading shelf in MongoDB
// @access  Private
router.put('/shelf', protect, async (req, res, next) => {
  try {
    const items = Array.isArray(req.body?.shelf) ? req.body.shelf : [];
    const normalized = items
      .filter((b) => b && (b._id || b.bookId))
      .map((b) => ({
        bookId: String(b.bookId || b._id),
        title: b.title || '',
        author: b.author || '',
        publishYear: Number(b.publishYear) || undefined,
        category: b.category || 'Literature',
        image: b.image || '',
        averageRating: Number(b.averageRating) || 0,
        readingStatus: ['want-to-read', 'currently-reading', 'finished'].includes(b.readingStatus)
          ? b.readingStatus
          : 'want-to-read',
        progress: Math.max(0, Math.min(100, Number(b.progress) || 0)),
        notes: b.notes || '',
        journalNotes: Array.isArray(b.journalNotes) ? b.journalNotes : [],
        highlights: Array.isArray(b.highlights) ? b.highlights : [],
        savedAt: b.savedAt ? new Date(b.savedAt) : new Date(),
        lastUpdated: new Date(),
      }));

    await User.findByIdAndUpdate(req.user._id, { $set: { savedShelf: normalized } });
    res.status(200).json({ success: true, count: normalized.length });
  } catch (error) {
    next(error);
  }
});

// @route   GET /reader/books/:bookId
// @desc    Get authorized book reading payload (EPUB/PDF URL or formatted Sanctuary Edition)
// @access  Private
router.get('/books/:bookId', protect, async (req, res, next) => {
  try {
    const { bookId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(bookId)) {
      return res.status(400).json({ message: 'Invalid book ID' });
    }

    const book = await Book.findById(bookId).lean();
    if (!book) {
      return res.status(404).json({ message: 'Volume not found in sanctuary' });
    }

    const progress = await ReadingProgress.findOne({
      userId: req.user._id,
      bookId: book._id,
    }).lean();

    res.status(200).json({
      book,
      authorized: true,
      progress: progress || {
        page: 1,
        totalPages: book.pageCount || 240,
        percentage: 0,
        readingMinutes: 0,
        status: 'reading',
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /reader/progress/:bookId
// @desc    Fetch current user reading progress for a book
// @access  Private
router.get('/progress/:bookId', protect, async (req, res, next) => {
  try {
    const progress = await ReadingProgress.findOne({
      userId: req.user._id,
      bookId: req.params.bookId,
    }).lean();
    res.status(200).json(progress || null);
  } catch (error) {
    next(error);
  }
});

// @route   PUT /reader/progress/:bookId
// @desc    Save reading progress, log minutes, and emit Activity events
// @access  Private
router.put('/progress/:bookId', protect, async (req, res, next) => {
  try {
    const { bookId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(bookId)) {
      return res.status(400).json({ message: 'Invalid book ID' });
    }

    const book = await Book.findById(bookId).lean();
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    const { cfi, page = 1, totalPages, percentage = 0, addMinutes = 0, status } = req.body;
    const existing = await ReadingProgress.findOne({ userId: req.user._id, bookId });
    const prevStatus = existing?.status;
    const computedStatus =
      status || (Number(percentage) >= 98 ? 'finished' : 'reading');

    const updateDoc = {
      ...(typeof cfi === 'string' && cfi.startsWith('epubcfi(') ? { cfi: cfi.slice(0, 800) } : {}),
      page: Number(page) || 1,
      totalPages: Number(totalPages) || book.pageCount || 240,
      percentage: Math.min(100, Math.max(0, Number(percentage) || 0)),
      status: computedStatus,
      lastReadAt: new Date(),
    };
    if (computedStatus === 'finished' && !existing?.finishedAt) {
      updateDoc.finishedAt = new Date();
    }

    const progress = await ReadingProgress.findOneAndUpdate(
      { userId: req.user._id, bookId },
      {
        $set: updateDoc,
        $inc: { readingMinutes: Math.max(0, Number(addMinutes) || 0) },
      },
      { new: true, upsert: true }
    );

    const actorHandle = req.user.username.toLowerCase().replace(/\s+/g, '_');

    // Emit Activity on first start or completion
    if (!existing) {
      const act = await Activity.create({
        actorId: req.user._id,
        actorName: req.user.username,
        actorHandle,
        actorAvatar: req.user.avatar,
        type: 'started_book',
        targetTitle: book.title,
        targetId: String(book._id),
      });
      auditEmitter.logEvent('activity:created', act);
    } else if (computedStatus === 'finished' && prevStatus !== 'finished') {
      await User.findByIdAndUpdate(req.user._id, { $inc: { sanctuaryXp: 100 } });
      const act = await Activity.create({
        actorId: req.user._id,
        actorName: req.user.username,
        actorHandle,
        actorAvatar: req.user.avatar,
        type: 'finished_book',
        targetTitle: book.title,
        targetId: String(book._id),
      });
      auditEmitter.logEvent('activity:created', act);
    }

    res.status(200).json(progress);
  } catch (error) {
    next(error);
  }
});

// @route   GET /reader/annotations/:bookId
// @desc    Get user's highlights & margin notes + public annotations for a book
// @access  Private
router.get('/annotations/:bookId', protect, async (req, res, next) => {
  try {
    const { bookId } = req.params;
    const annotations = await Annotation.find({
      bookId,
      $or: [{ userId: req.user._id }, { isPublic: true }],
    })
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json(annotations);
  } catch (error) {
    next(error);
  }
});

// @route   POST /reader/annotations/:bookId
// @desc    Create a highlight or margin note (optionally publish to Marginalia Exchange)
// @access  Private
router.post('/annotations/:bookId', protect, async (req, res, next) => {
  try {
    const { bookId } = req.params;
    const { cfiRange = '', page = 1, selectedText, color = 'gold', marginNote = '', isPublic = false } = req.body;

    if (!selectedText || !selectedText.trim()) {
      return res.status(400).json({ message: 'Selected passage text is required.' });
    }

    const book = await Book.findById(bookId).lean();
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    const annotation = await Annotation.create({
      userId: req.user._id,
      username: req.user.username,
      bookId,
      cfiRange,
      page: Number(page) || 1,
      selectedText: selectedText.trim(),
      color,
      marginNote: marginNote.trim(),
      isPublic: Boolean(isPublic),
    });

    await User.findByIdAndUpdate(req.user._id, { $inc: { sanctuaryXp: 15 } });

    if (isPublic) {
      const actorHandle = req.user.username.toLowerCase().replace(/\s+/g, '_');
      await Activity.create({
        actorId: req.user._id,
        actorName: req.user.username,
        actorHandle,
        actorAvatar: req.user.avatar,
        type: 'highlighted_passage',
        targetTitle: book.title,
        targetId: String(book._id),
        excerpt: selectedText.trim().slice(0, 180),
      });

      if (marginNote.trim()) {
        await Marginalia.create({
          bookTitle: book.title,
          bookAuthor: book.author,
          pageNumber: `p. ${page}`,
          quote: selectedText.trim(),
          note: marginNote.trim(),
          scribeName: req.user.username,
          scribeHandle: actorHandle,
          scribeAvatar: req.user.avatar,
        });
      }
    }

    res.status(201).json(annotation);
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /reader/annotations/:annotationId
// @desc    Delete own highlight / margin note
// @access  Private
router.delete('/annotations/:annotationId', protect, async (req, res, next) => {
  try {
    const annotation = await Annotation.findById(req.params.annotationId);
    if (!annotation) {
      return res.status(404).json({ message: 'Annotation not found' });
    }
    if (annotation.userId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to remove this annotation' });
    }
    await annotation.deleteOne();
    res.status(200).json({ message: 'Annotation deleted', id: req.params.annotationId });
  } catch (error) {
    next(error);
  }
});

// @route   POST /reader/ai/curator
// @desc    Gemini Reader Companion (Explain passage or Spoiler-Free Recap)
// @access  Private
router.post('/ai/curator', protect, async (req, res, next) => {
  try {
    const { bookId, passage = '', currentPage = 1, totalPages = 200, mode = 'explain' } = req.body || {};
    const book = mongoose.Types.ObjectId.isValid(bookId) ? await Book.findById(bookId).lean() : null;
    const result = await aiService.readerCompanion({
      bookTitle: book?.title || 'This Volume',
      author: book?.author || 'Author',
      passage,
      currentPage,
      totalPages,
      mode,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

export default router;
