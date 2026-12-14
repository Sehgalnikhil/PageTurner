import express from 'express';
import mongoose from 'mongoose';
import { Book } from '../models/bookModel.js';
import multer from 'multer';
import path from 'path';
import { Readable } from 'stream';
import { protect, admin } from '../middleware/authMiddleware.js';
import { auditEmitter } from '../utils/eventBus.js';
import { storageService } from '../services/storageService.js';
import { aiService } from '../services/aiService.js';

const router = express.Router();

// Multer memory storage config (streams to Cloudinary or local disk via storageService)
const storage = multer.memoryStorage();

function checkFileType(file, cb) {
  const filetypes = /jpg|jpeg|png|webp/;
  const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = filetypes.test(file.mimetype);

  if (extname && mimetype) {
    return cb(null, true);
  } else {
    cb(new Error('Images only (jpg, jpeg, png, webp allowed)!'));
  }
}

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: function (req, file, cb) {
    checkFileType(file, cb);
  },
});

// @route   GET /books/export/csv
// @desc    Stream CSV file download of library books
// @access  Public
router.get('/export/csv', async (req, res, next) => {
  try {
    const books = await Book.find({}).sort({ createdAt: -1 });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="PageTurner_Books_Catalog.csv"');

    // Create CSV header
    const header = 'ID,Title,Author,PublishYear,Category,ISBN,PageCount,Language,Rating,CreatedAt\n';
    
    // Create Node.js Readable Stream
    let index = 0;
    const stream = new Readable({
      read() {
        if (index === 0) {
          this.push(Buffer.from(header, 'utf-8'));
        }
        if (index < books.length) {
          const b = books[index++];
          const escapeCsv = (str) => `"${String(str || '').replace(/"/g, '""')}"`;
          const row = [
            b._id,
            escapeCsv(b.title),
            escapeCsv(b.author),
            b.publishYear,
            escapeCsv(b.category),
            escapeCsv(b.isbn),
            b.pageCount,
            escapeCsv(b.language),
            b.averageRating || 0,
            b.createdAt ? b.createdAt.toISOString() : ''
          ].join(',') + '\n';
          this.push(Buffer.from(row, 'utf-8'));
        } else {
          this.push(null); // End of stream
        }
      }
    });

    stream.pipe(res);
  } catch (error) {
    next(error);
  }
});

// @route   POST /books
// @desc    Save a new Book (Authenticated users)
// @access  Private
router.post('/', protect, upload.single('image'), async (request, response, next) => {
  try {
    if (
      !request.body.title ||
      !request.body.author ||
      !request.body.publishYear
    ) {
      return response.status(400).json({
        message: 'Send all required fields: title, author, publishYear',
      });
    }

    const newBook = {
      title: request.body.title.trim(),
      author: request.body.author.trim(),
      publishYear: Number(request.body.publishYear),
      category: request.body.category || 'Uncategorized',
      description: request.body.description || '',
      isbn: request.body.isbn || '',
      pageCount: Number(request.body.pageCount) || 0,
      language: request.body.language || 'English',
      createdBy: request.user._id, // Mongoose reference to User
    };

    if (request.file) {
      const uploaded = await storageService.uploadCoverImage(
        request.file.buffer,
        request.file.originalname,
        request.file.mimetype
      );
      newBook.image = uploaded.url;
      newBook.imagePublicId = uploaded.publicId;
    }

    const book = await Book.create(newBook);

    // Populate createdBy details before response
    await book.populate('createdBy', 'username email role');

    // Log event via auditEmitter
    auditEmitter.logEvent('book:created', {
      id: book._id,
      title: book.title,
      author: book.author,
      creator: request.user.username,
    });

    return response.status(201).json(book);
  } catch (error) {
    next(error);
  }
});

// @route   GET /books
// @desc    Get all books with pagination, search, category filter & Mongoose populate
// @access  Public
router.get('/', async (request, response, next) => {
  try {
    const page = Math.max(1, Number(request.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(request.query.limit, 10) || 8));
    const skip = (page - 1) * limit;

    let query = {};

    if (typeof request.query.search === 'string' && request.query.search.trim()) {
      const search = request.query.search.trim().slice(0, 160).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { author: { $regex: search, $options: 'i' } },
        { isbn: { $regex: search, $options: 'i' } },
      ];
    }

    if (request.query.category && request.query.category !== 'All') {
      query.category = request.query.category;
    }

    // Advanced sorting support
    let sortOptions = { createdAt: -1 };
    if (request.query.sortBy) {
      switch (request.query.sortBy) {
        case 'title-asc':
          sortOptions = { title: 1 };
          break;
        case 'title-desc':
          sortOptions = { title: -1 };
          break;
        case 'year-newest':
          sortOptions = { publishYear: -1 };
          break;
        case 'year-oldest':
          sortOptions = { publishYear: 1 };
          break;
        case 'rating-desc':
          sortOptions = { averageRating: -1 };
          break;
        default:
          sortOptions = { createdAt: -1 };
      }
    }

    const discovery = request.query.view === 'discovery';
    const result = Book.find(query).skip(skip).limit(limit).sort({ ...sortOptions, _id: 1 });
    if (discovery) {
      result.select('title author publishYear image category description isbn pageCount averageRating ebookFormat ebookUrl');
    } else {
      result.populate('createdBy', 'username email role').populate('reviews.userId', 'username email');
    }

    const [count, categories, books] = await Promise.all([
      Book.countDocuments(query),
      Book.distinct('category'),
      result.lean(),
    ]);

    return response.status(200).json({
      count,
      categories: categories.filter(Boolean).sort((a, b) => a.localeCompare(b)),
      totalPages: Math.ceil(count / limit) || 1,
      currentPage: page,
      limit,
      data: books,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /books/ai-search
// @desc    Natural-language AI literary search
// @access  Public
router.post('/ai-search', async (request, response, next) => {
  try {
    const { query, limit = 8 } = request.body || {};
    if (!query || !String(query).trim()) {
      return response.status(400).json({ message: 'Please provide a literary search query.' });
    }
    const books = await Book.find({}).lean();
    const searchResult = await aiService.semanticSearchBooks(String(query).trim(), books, Number(limit) || 8);
    return response.status(200).json(searchResult);
  } catch (error) {
    next(error);
  }
});

// @route   GET /books/recommendations/mood
// @desc    Mood-based personalized literary recommendations
// @access  Public
router.get('/recommendations/mood', async (request, response, next) => {
  try {
    const mood = String(request.query.mood || 'Dark Academia');
    const favoriteCategories = request.query.favorites
      ? String(request.query.favorites).split(',').map((s) => s.trim())
      : [];
    const books = await Book.find({}).lean();
    const recResult = await aiService.recommendByMood(mood, books, favoriteCategories, 6);
    return response.status(200).json(recResult);
  } catch (error) {
    next(error);
  }
});

// @route   POST /books/blind-date/personalized
// @desc    Generate personalized, spoiler-free Blind Date clues for a candidate book
// @access  Public
router.post('/blind-date/personalized', async (request, response, next) => {
  try {
    const { bookId, favoriteGenres = [], excludeIds = [] } = request.body || {};
    let candidate = null;
    if (bookId && mongoose.Types.ObjectId.isValid(bookId)) {
      candidate = await Book.findById(bookId).lean();
    }
    if (!candidate) {
      const pool = await Book.find({ _id: { $nin: excludeIds.filter((id) => mongoose.Types.ObjectId.isValid(id)) } }).lean();
      if (pool.length > 0) {
        candidate = pool[Math.floor(Math.random() * pool.length)];
      }
    }
    if (!candidate) {
      return response.status(404).json({ message: 'No candidate books available for Blind Date.' });
    }
    const clueData = await aiService.generateBlindDateClues(candidate, { favoriteGenres });
    return response.status(200).json({
      book: candidate,
      ...clueData,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /books/ai/autofill
// @desc    Auto-fill book metadata from title, ISBN, or cover image using Gemini
// @access  Private
router.post('/ai/autofill', protect, async (request, response, next) => {
  try {
    const { title = '', isbn = '', imageBase64 = '', mimeType = 'image/jpeg' } = request.body || {};
    if (!title && !isbn && !imageBase64) {
      return response.status(400).json({ message: 'Provide a title, ISBN, or cover image.' });
    }
    const result = await aiService.autofillBookMetadata({ title, isbn, imageBase64, mimeType });
    return response.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

// @route   GET /books/:id/ai-insights
// @desc    Get Gemini "Should I Read This?" fit check & review synthesis
// @access  Public
router.get('/:id/ai-insights', async (request, response, next) => {
  try {
    const { id } = request.params;
    const book = mongoose.Types.ObjectId.isValid(id) ? await Book.findById(id).lean() : null;
    if (!book) {
      return response.status(404).json({ message: 'Book not found' });
    }
    const favGenres = request.query.favorites
      ? String(request.query.favorites).split(',').map((s) => s.trim())
      : [];
    const insights = await aiService.analyzeBookInsights({ book, favoriteGenres: favGenres });
    return response.status(200).json(insights);
  } catch (error) {
    next(error);
  }
});

// @route   GET /books/:id
// @desc    Get One Book from database by id with populated fields
// @access  Public
router.get('/:id', async (request, response, next) => {
  try {
    const { id } = request.params;
    let book = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      book = await Book.findById(id)
        .populate('createdBy', 'username email role')
        .populate('reviews.userId', 'username email');
    }

    // Fallback: If not found or id wasn't an ObjectId, search by title or slug
    if (!book) {
      const cleanSearch = decodeURIComponent(id)
        .replace(/^default-/, '')
        .replace(/[-_]/g, ' ')
        .trim();

      book = await Book.findOne({
        title: { $regex: new RegExp(cleanSearch, 'i') },
      })
        .populate('createdBy', 'username email role')
        .populate('reviews.userId', 'username email');
    }

    if (!book) {
      return response.status(404).json({ message: 'Book not found' });
    }

    return response.status(200).json(book);
  } catch (error) {
    next(error);
  }
});

// @route   PUT /books/:id
// @desc    Update a Book
// @access  Private/Admin
router.put('/:id', protect, admin, upload.single('image'), async (request, response, next) => {
  try {
    if (
      !request.body.title ||
      !request.body.author ||
      !request.body.publishYear
    ) {
      return response.status(400).json({
        message: 'Send all required fields: title, author, publishYear',
      });
    }

    const { id } = request.params;

    const updateData = {
      title: request.body.title.trim(),
      author: request.body.author.trim(),
      publishYear: Number(request.body.publishYear),
      category: request.body.category,
      description: request.body.description,
      isbn: request.body.isbn,
      pageCount: Number(request.body.pageCount) || 0,
      language: request.body.language,
    };

    if (request.file) {
      const existing = await Book.findById(id).select('imagePublicId');
      if (existing?.imagePublicId) {
        await storageService.deleteAsset(existing.imagePublicId, 'image');
      }
      const uploaded = await storageService.uploadCoverImage(
        request.file.buffer,
        request.file.originalname,
        request.file.mimetype
      );
      updateData.image = uploaded.url;
      updateData.imagePublicId = uploaded.publicId;
    }

    const result = await Book.findByIdAndUpdate(id, updateData, { new: true })
      .populate('createdBy', 'username email role');

    if (!result) {
      return response.status(404).json({ message: 'Book not found' });
    }

    auditEmitter.logEvent('book:updated', {
      id: result._id,
      title: result.title,
      updatedBy: request.user.username,
    });

    return response.status(200).json({
      message: 'Book updated successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /books/:id
// @desc    Delete a book
// @access  Private/Admin
router.delete('/:id', protect, admin, async (request, response, next) => {
  try {
    const { id } = request.params;

    const result = await Book.findByIdAndDelete(id);

    if (!result) {
      return response.status(404).json({ message: 'Book not found' });
    }

    if (result.imagePublicId) {
      await storageService.deleteAsset(result.imagePublicId, 'image');
    }

    auditEmitter.logEvent('book:deleted', {
      id: result._id,
      title: result.title,
      deletedBy: request.user.username,
    });

    return response.status(200).json({
      message: 'Book deleted successfully',
      deletedBookId: id,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /books/:id/reviews
// @desc    Create new review with rating and comment
// @access  Private
router.post('/:id/reviews', protect, async (req, res, next) => {
  try {
    const { rating, comment } = req.body;
    const book = await Book.findById(req.params.id);

    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    const alreadyReviewed = book.reviews.find(
      (r) => r.userId && r.userId.toString() === req.user._id.toString()
    );

    if (alreadyReviewed) {
      return res.status(400).json({ message: 'You have already reviewed this book' });
    }

    const review = {
      userId: req.user._id,
      username: req.user.username,
      rating: Number(rating),
      comment: comment.trim(),
    };

    book.reviews.push(review);

    book.averageRating =
      book.reviews.reduce((acc, item) => item.rating + acc, 0) /
      book.reviews.length;

    await book.save();

    auditEmitter.logEvent('review:added', {
      bookId: book._id,
      rating,
      user: req.user.username,
    });

    res.status(201).json({
      message: 'Review added successfully',
      averageRating: book.averageRating,
      reviewsCount: book.reviews.length,
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /books/:id/reviews/:reviewId
// @desc    Update an existing review
// @access  Private (Owner only)
router.put('/:id/reviews/:reviewId', protect, async (req, res, next) => {
  try {
    const { rating, comment } = req.body;
    const book = await Book.findById(req.params.id);

    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    const review = book.reviews.id(req.params.reviewId);
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    if (review.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to edit this reflection' });
    }

    if (rating !== undefined) review.rating = Number(rating);
    if (comment !== undefined) review.comment = comment.trim();

    book.averageRating =
      book.reviews.reduce((acc, item) => item.rating + acc, 0) /
      book.reviews.length;

    await book.save();

    auditEmitter.logEvent('review:updated', {
      bookId: book._id,
      reviewId: req.params.reviewId,
      user: req.user.username,
    });

    res.status(200).json({
      message: 'Review updated successfully',
      averageRating: book.averageRating,
      review,
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /books/:id/reviews/:reviewId
// @desc    Delete a review
// @access  Private (Owner or Admin)
router.delete('/:id/reviews/:reviewId', protect, async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id);

    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    const review = book.reviews.id(req.params.reviewId);
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    const isOwner = review.userId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to remove this reflection' });
    }

    book.reviews.pull(req.params.reviewId);

    book.averageRating = book.reviews.length > 0
      ? book.reviews.reduce((acc, item) => item.rating + acc, 0) / book.reviews.length
      : 0;

    await book.save();

    auditEmitter.logEvent('review:deleted', {
      bookId: book._id,
      reviewId: req.params.reviewId,
      user: req.user.username,
    });

    res.status(200).json({
      message: 'Review deleted successfully',
      averageRating: book.averageRating,
      reviewsCount: book.reviews.length,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
