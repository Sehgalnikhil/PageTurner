import express from 'express';
import mongoose from 'mongoose';
import { User } from '../models/userModel.js';
import { Book } from '../models/bookModel.js';
import { Announcement } from '../models/announcementModel.js';
import { AuditLog } from '../models/auditLogModel.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { sendWelcomeEmail } from '../services/emailService.js';
import { seed20Books } from '../utils/seed20Books.js';
import { NODE_ENV } from '../config.js';
import { auditEmitter } from '../utils/eventBus.js';
import { invalidateCacheByUrl } from '../middleware/fastCache.js';

import { Activity } from '../models/activityModel.js';
import { CommunityPost } from '../models/communityPostModel.js';
import { DispatchSubscriber } from '../models/dispatchSubscriberModel.js';
import { Marginalia } from '../models/marginaliaModel.js';
import { Parlour } from '../models/parlourModel.js';
import { ReadingList } from '../models/readingListModel.js';
import { SocraticDebate } from '../models/socraticDebateModel.js';
import { StudioRecord } from '../models/studioRecordModel.js';
import { Transaction } from '../models/transactionModel.js';
import { SiteSettings, readSiteSettings } from '../models/siteSettingsModel.js';

const router = express.Router();

function broadcastChange(event, payload) {
  invalidateCacheByUrl('/admin');
  auditEmitter.broadcast(event, payload);
}

// Helper to record audit events
const logAuditEvent = async ({ action, details, req, category = 'system' }) => {
  try {
    await AuditLog.create({
      action,
      details,
      adminUsername: req?.user?.username || 'Curator Admin',
      adminId: req?.user?._id,
      category,
    });
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  } finally {
    broadcastChange('admin:changed', { category });
  }
};

const isId = (value) => typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
const literal = (value) => String(value || '').slice(0, 120).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const adminPageSize = 25;
const pageNumber = (value) => Math.max(1, Math.min(1000000, Number.parseInt(value, 10) || 1));
const pageCount = (count) => Math.max(1, Math.ceil(count / adminPageSize));
const summaryFields = 'username email avatar bio readingGoal sanctuaryXp sanctuaryLevel badges role plan adminPlanOverride suspendedAt createdAt';
const textField = (value, length) => typeof value === 'string' ? value.trim().slice(0, length) : '';

function approvedUrl(value, allowLocal = false) {
  if (!value) return true;
  if (allowLocal && /^\/(uploads|images)\/[a-z\d._%/-]+$/i.test(value)) return !value.split('/').includes('..');
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function parseBookData(body) {
  const values = {};
  const sizes = { title: 250, author: 180, category: 100, isbn: 40, language: 50, description: 10000, image: 2000, ebookUrl: 2000 };
  for (const [field, limit] of Object.entries(sizes)) {
    if (Object.hasOwn(body, field)) values[field] = textField(body[field], limit);
  }
  for (const field of ['publishYear', 'pageCount']) {
    if (!Object.hasOwn(body, field)) continue;
    const number = Number(body[field]);
    if (!Number.isInteger(number) || (field === 'pageCount' && number < 0) ||
      (field === 'publishYear' && (!body[field] || number > new Date().getFullYear() + 20))) return null;
    values[field] = number;
  }
  if (['title', 'author'].some((field) => Object.hasOwn(values, field) && !values[field])) return null;
  if (!approvedUrl(values.image, true) || !approvedUrl(values.ebookUrl, true)) return null;
  if (Object.hasOwn(body, 'isFeatured')) {
    if (typeof body.isFeatured !== 'boolean') return null;
    values.isFeatured = body.isFeatured;
  }
  if (Object.hasOwn(body, 'ebookFormat')) {
    if (!['none', 'epub', 'pdf', 'excerpt'].includes(body.ebookFormat)) return null;
    values.ebookFormat = body.ebookFormat;
  }
  if (Object.hasOwn(body, 'licenseType')) {
    if (!['public-domain', 'licensed', 'user-uploaded'].includes(body.licenseType)) return null;
    values.licenseType = body.licenseType;
  }
  if (Object.hasOwn(values, 'image')) values.imagePublicId = '';
  return values;
}

// ==========================================
// PUBLIC ENDPOINTS (No Auth Required)
// ==========================================

// @route   GET /admin/announcement/public
// @desc    Get active site-wide broadcast banner for public visitors & readers
// @access  Public
router.get('/announcement/public', async (req, res, next) => {
  try {
    let announcement = await Announcement.findOne().sort({ updatedAt: -1 });
    if (!announcement) {
      announcement = new Announcement({
        text: 'Welcome to PageTurner — A Digital Sanctuary for Book Lovers & Curators.',
        subtext: 'Explore classical philosophy, gothic fiction, and fine bindings.',
        badge: 'Curator Dispatch',
        active: true,
        tone: 'burgundy',
      });
    }
    return res.status(200).json({ success: true, announcement });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// PROTECTED CURATOR ADMIN ENDPOINTS
// ==========================================
router.use(protect, admin);

// @route   GET /admin/stats
// @desc    Comprehensive library statistics, rating distribution, telemetry & system health
// @access  Private / Admin
router.get('/stats', async (req, res, next) => {
  try {
    const [
      totalBooks,
      totalUsers,
      totalAuditLogs,
      books,
      recentBooks,
      recentUsers,
      totalPosts,
      totalParlours,
      totalReadingLists,
      totalMarginalia,
      totalActivities,
      totalSubscribers,
      userRolePlanAgg,
      txAgg,
    ] = await Promise.all([
      Book.countDocuments(),
      User.countDocuments(),
      AuditLog.countDocuments(),
      Book.find({}).select('title author category averageRating reviews createdAt isFeatured').lean(),
      Book.find({})
        .sort({ createdAt: -1 })
        .limit(5)
        .select('title author publishYear category image averageRating createdAt isFeatured')
        .lean(),
      User.find({})
        .sort({ createdAt: -1 })
        .limit(5)
        .select('username email role plan createdAt')
        .lean(),
      CommunityPost.countDocuments(),
      Parlour.countDocuments(),
      ReadingList.countDocuments(),
      Marginalia.countDocuments(),
      Activity.countDocuments(),
      DispatchSubscriber.countDocuments(),
      User.aggregate([
        {
          $group: {
            _id: null,
            admins: { $sum: { $cond: [{ $eq: ['$role', 'admin'] }, 1, 0] } },
            suspended: { $sum: { $cond: [{ $ne: ['$suspendedAt', null] }, 1, 0] } },
            patron: { $sum: { $cond: [{ $eq: ['$plan', 'patron'] }, 1, 0] } },
            curator: { $sum: { $cond: [{ $eq: ['$plan', 'curator'] }, 1, 0] } },
            free: { $sum: { $cond: [{ $or: [{ $eq: ['$plan', 'free'] }, { $not: ['$plan'] }] }, 1, 0] } },
          },
        },
      ]),
      Transaction.aggregate([
        { $match: { status: 'completed' } },
        {
          $group: {
            _id: null,
            completedCount: { $sum: 1 },
            totalRevenueINR: { $sum: '$amount' },
          },
        },
      ]),
    ]);

    let totalReviews = 0;
    let ratingSum = 0;
    let ratedBooksCount = 0;
    let featuredBooksCount = 0;
    const categoryMap = {};
    const ratingHistogram = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    books.forEach((book) => {
      const cat = book.category || 'Uncategorized';
      categoryMap[cat] = (categoryMap[cat] || 0) + 1;

      if (book.isFeatured) {
        featuredBooksCount += 1;
      }

      if (Array.isArray(book.reviews)) {
        totalReviews += book.reviews.length;
        book.reviews.forEach((r) => {
          const roundedRating = Math.min(5, Math.max(1, Math.round(r.rating || 5)));
          ratingHistogram[roundedRating] = (ratingHistogram[roundedRating] || 0) + 1;
        });
      }

      if (book.averageRating > 0) {
        ratingSum += book.averageRating;
        ratedBooksCount += 1;
      }
    });

    const averageRating = ratedBooksCount > 0 ? (ratingSum / ratedBooksCount).toFixed(2) : 0;

    const categoryDistribution = Object.entries(categoryMap)
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);

    const topRatedBooks = books
      .filter((b) => (b.averageRating || 0) > 0)
      .sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0) || (b.reviews?.length || 0) - (a.reviews?.length || 0))
      .slice(0, 5)
      .map((b) => ({
        _id: b._id,
        title: b.title,
        author: b.author,
        averageRating: Number((b.averageRating || 0).toFixed(2)),
        reviewsCount: Array.isArray(b.reviews) ? b.reviews.length : 0,
      }));

    // Recent 5 reviews flattened
    const allRecentReviews = [];
    books.forEach((b) => {
      if (Array.isArray(b.reviews)) {
        b.reviews.forEach((r) => {
          allRecentReviews.push({
            bookId: b._id,
            bookTitle: b.title,
            reviewId: r._id,
            username: r.username,
            rating: r.rating,
            comment: r.comment,
            createdAt: r.createdAt || b.createdAt,
          });
        });
      }
    });
    allRecentReviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const recentReviews = allRecentReviews.slice(0, 5);

    const rolePlan = userRolePlanAgg[0] || { admins: 0, suspended: 0, patron: 0, curator: 0, free: totalUsers };
    const txSummary = txAgg[0] || { completedCount: 0, totalRevenueINR: 0 };

    // System health telemetry
    const memory = process.memoryUsage();
    const system = {
      uptimeSeconds: Math.floor(process.uptime()),
      nodeVersion: process.version,
      platform: process.platform,
      environment: NODE_ENV,
      memoryHeapUsedMB: (memory.heapUsed / 1024 / 1024).toFixed(1),
      memoryHeapTotalMB: (memory.heapTotal / 1024 / 1024).toFixed(1),
      dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      dbHost: mongoose.connection.host || '127.0.0.1',
      dbName: mongoose.connection.name || 'books-collection',
      emailConfigured: !!(process.env.EMAIL_USER && process.env.EMAIL_PASS),
      razorpayConfigured: !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    };

    return res.status(200).json({
      success: true,
      stats: {
        totalBooks,
        totalUsers,
        totalReviews,
        featuredBooksCount,
        averageRating: Number(averageRating),
        categoryDistribution,
        ratingHistogram,
        totalAuditLogs,
        paidUsersCount: (rolePlan.patron || 0) + (rolePlan.curator || 0),
        adminUsersCount: rolePlan.admins || 0,
        suspendedUsersCount: rolePlan.suspended || 0,
        planBreakdown: {
          free: rolePlan.free || 0,
          patron: rolePlan.patron || 0,
          curator: rolePlan.curator || 0,
        },
        completedTransactions: txSummary.completedCount || 0,
        totalRevenueINR: txSummary.totalRevenueINR || 0,
        community: {
          posts: totalPosts,
          parlours: totalParlours,
          lists: totalReadingLists,
          marginalia: totalMarginalia,
          activities: totalActivities,
          subscribers: totalSubscribers,
        },
        topRatedBooks,
      },
      recentBooks,
      recentUsers,
      recentReviews,
      system,
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /admin/announcement
// @desc    Get broadcast banner settings
// @access  Private / Admin
router.get('/announcement', async (req, res, next) => {
  try {
    let announcement = await Announcement.findOne().sort({ updatedAt: -1 });
    if (!announcement) {
      announcement = await Announcement.create({});
    }
    return res.status(200).json({ success: true, announcement });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /admin/announcement
// @desc    Update broadcast banner settings
// @access  Private / Admin
router.put('/announcement', async (req, res, next) => {
  try {
    const { text, subtext, badge, active, tone, link } = req.body || {};
    if ((active && !textField(text, 250)) || (link && !approvedUrl(link) && !/^\/[a-z0-9]/i.test(link)) ||
      (tone && !['burgundy', 'amber', 'midnight'].includes(tone))) {
      return res.status(400).json({ message: 'Check the announcement text, tone, and link.' });
    }
    let announcement = await Announcement.findOne().sort({ updatedAt: -1 });
    if (!announcement) {
      announcement = new Announcement();
    }

    if (text !== undefined) announcement.text = textField(text, 250);
    if (subtext !== undefined) announcement.subtext = textField(subtext, 350);
    if (badge !== undefined) announcement.badge = textField(badge, 70);
    if (active !== undefined) announcement.active = active;
    if (tone !== undefined) announcement.tone = tone;
    if (link !== undefined) announcement.link = textField(link, 1400);
    announcement.updatedBy = req.user.username;

    await announcement.save();

    auditEmitter.logEvent('announcement:updated', { announcement });

    await logAuditEvent({
      action: 'ANNOUNCEMENT_UPDATED',
      details: `Updated broadcast banner text: "${announcement.text.substring(0, 40)}..." [Active: ${announcement.active}]`,
      req,
      category: 'announcement',
    });

    return res.status(200).json({ success: true, message: 'Broadcast banner updated!', announcement });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /admin/books/:id/toggle-feature
// @desc    Toggle Curator Spotlight on a volume
// @access  Private / Admin
router.put('/books/:id/toggle-feature', async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) {
      return res.status(404).json({ message: 'Volume not found' });
    }

    book.isFeatured = !book.isFeatured;
    await book.save();
    broadcastChange('book:updated', { id: book.id });

    await logAuditEvent({
      action: book.isFeatured ? 'BOOK_SPOTLIGHT_PINNED' : 'BOOK_SPOTLIGHT_UNPINNED',
      details: `${book.isFeatured ? 'Pinned' : 'Unpinned'} "${book.title}" to Curator Spotlight`,
      req,
      category: 'books',
    });

    return res.status(200).json({
      success: true,
      message: `"${book.title}" ${book.isFeatured ? 'is now pinned to Curator Spotlight' : 'removed from Curator Spotlight'}.`,
      isFeatured: book.isFeatured,
      book,
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /admin/books/:id/quick-edit
// @desc    In-place update for volume metadata without leaving dashboard
// @access  Private / Admin
router.put('/books/:id/quick-edit', async (req, res, next) => {
  try {
    const update = parseBookData(req.body || {});
    if (!isId(req.params.id) || !update || !Object.keys(update).length) {
      return res.status(400).json({ message: 'Check the book metadata and asset URLs.' });
    }
    const book = await Book.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true });
    if (!book) return res.status(404).json({ message: 'Book not found.' });
    broadcastChange('book:updated', { id: book.id });

    await logAuditEvent({
      action: 'BOOK_QUICK_EDITED',
      details: `Curator updated metadata for "${book.title}"`,
      req,
      category: 'books',
    });

    return res.status(200).json({
      success: true,
      message: `"${book.title}" updated successfully!`,
      book,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /admin/books/bulk-delete
// @desc    Bulk delete selected books
// @access  Private / Admin
router.post('/books/bulk-delete', async (req, res, next) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every(isId)) {
      return res.status(400).json({ message: 'Please provide an array of book IDs to delete.' });
    }

    const result = await Book.deleteMany({ _id: { $in: ids } });
    for (const id of new Set(ids)) broadcastChange('book:deleted', { id });

    await logAuditEvent({
      action: 'BULK_BOOKS_DELETED',
      details: `Bulk deleted ${result.deletedCount} volumes from library archives.`,
      req,
      category: 'books',
    });

    return res.status(200).json({
      success: true,
      message: `Successfully removed ${result.deletedCount} volumes from archives.`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /admin/books/bulk-category
// @desc    Bulk update category for selected books
// @access  Private / Admin
router.post('/books/bulk-category', async (req, res, next) => {
  try {
    const { ids, category } = req.body;
    if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every(isId) || !textField(category, 100)) {
      return res.status(400).json({ message: 'Please provide book IDs and a valid category name.' });
    }

    const result = await Book.updateMany(
      { _id: { $in: ids } },
      { $set: { category: textField(category, 100) } }
    );

    for (const id of new Set(ids)) broadcastChange('book:updated', { id });

    await logAuditEvent({
      action: 'BULK_CATEGORY_UPDATED',
      details: `Reassigned ${result.modifiedCount} volumes to genre "${category}".`,
      req,
      category: 'books',
    });

    return res.status(200).json({
      success: true,
      message: `Reassigned ${result.modifiedCount} volumes to "${category}".`,
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /admin/users
// @desc    Get all registered members with search and sorting
// @access  Private / Admin
router.get('/users', async (req, res, next) => {
  try {
    const { search = '', role = '' } = req.query;

    const query = {};
    if (search) {
      query.$or = [
        { username: { $regex: literal(search), $options: 'i' } },
        { email: { $regex: literal(search), $options: 'i' } },
      ];
    }
    if (role && (role === 'admin' || role === 'user')) {
      query.role = role;
    }

    const users = await User.find(query)
      .select(summaryFields)
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /admin/users/:id/role
// @desc    Change user role (user <-> admin)
// @access  Private / Admin
router.put('/users/:id/role', async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role. Must be "user" or "admin"' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Prevent admin from demoting themselves
    if (user._id.toString() === req.user._id.toString() && role !== 'admin') {
      return res.status(400).json({ message: 'You cannot revoke your own administrator status.' });
    }

    user.role = role;
    await user.save();
    broadcastChange('account:refresh');

    await logAuditEvent({
      action: 'USER_ROLE_CHANGED',
      details: `Changed role for "${user.username}" (${user.email}) to "${role}"`,
      req,
      category: 'users',
    });

    return res.status(200).json({
      success: true,
      message: `User ${user.username} role successfully updated to ${role}`,
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /admin/users/:id
// @desc    Delete a user account
// @access  Private / Admin
router.delete('/users/:id', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Prevent deleting self
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot delete your own administrative account.' });
    }

    await User.findByIdAndDelete(req.params.id);
    broadcastChange('account:refresh');

    await logAuditEvent({
      action: 'USER_ACCOUNT_DELETED',
      details: `Revoked Guild membership for user "${user.username}" (${user.email})`,
      req,
      category: 'users',
    });

    return res.status(200).json({
      success: true,
      message: `User account "${user.username}" was permanently removed.`,
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /admin/reviews
// @desc    Get all reviews across all books for centralized moderation
// @access  Private / Admin
router.get('/reviews', async (req, res, next) => {
  try {
    const books = await Book.find({ 'reviews.0': { $exists: true } })
      .select('title author image reviews')
      .lean();

    const reviews = [];
    books.forEach((book) => {
      if (Array.isArray(book.reviews)) {
        book.reviews.forEach((rev) => {
          reviews.push({
            bookId: book._id,
            bookTitle: book.title,
            bookAuthor: book.author,
            bookImage: book.image,
            reviewId: rev._id,
            userId: rev.userId,
            username: rev.username,
            rating: rev.rating,
            comment: rev.comment,
            createdAt: rev.createdAt || book.createdAt,
          });
        });
      }
    });

    reviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return res.status(200).json({
      success: true,
      count: reviews.length,
      reviews,
    });
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /admin/reviews/:bookId/:reviewId
// @desc    Direct curator review removal
// @access  Private / Admin
router.delete('/reviews/:bookId/:reviewId', async (req, res, next) => {
  try {
    const { bookId, reviewId } = req.params;
    const book = await Book.findById(bookId);

    if (!book) {
      return res.status(404).json({ message: 'Associated book not found' });
    }

    const reviewIndex = book.reviews.findIndex(
      (r) => r._id.toString() === reviewId
    );

    if (reviewIndex === -1) {
      return res.status(404).json({ message: 'Review not found in catalog' });
    }

    const removedReview = book.reviews[reviewIndex];
    book.reviews.splice(reviewIndex, 1);

    // Recalculate average rating
    if (book.reviews.length > 0) {
      const sum = book.reviews.reduce((acc, r) => acc + r.rating, 0);
      book.averageRating = Number((sum / book.reviews.length).toFixed(1));
    } else {
      book.averageRating = 0;
    }

    await book.save();

    broadcastChange('review:deleted', { bookId });

    await logAuditEvent({
      action: 'REVIEW_MODERATED',
      details: `Removed review by "${removedReview.username}" on "${book.title}"`,
      req,
      category: 'reviews',
    });

    return res.status(200).json({
      success: true,
      message: 'Review removed from public library display.',
      averageRating: book.averageRating,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /admin/reviews/bulk-delete
// @desc    Bulk delete reviews
// @access  Private / Admin
router.post('/reviews/bulk-delete', async (req, res, next) => {
  try {
    const { items } = req.body; // array of { bookId, reviewId }
    if (!Array.isArray(items) || !items.length || items.length > 100 || !items.every((item) => isId(item?.bookId) && isId(item?.reviewId))) {
      return res.status(400).json({ message: 'Please provide review items to delete.' });
    }

    let removedCount = 0;
    // Group by bookId
    const byBook = {};
    items.forEach(({ bookId, reviewId }) => {
      if (!byBook[bookId]) byBook[bookId] = [];
      byBook[bookId].push(reviewId);
    });

    for (const [bookId, reviewIds] of Object.entries(byBook)) {
      const book = await Book.findById(bookId);
      if (book && Array.isArray(book.reviews)) {
        const initialLen = book.reviews.length;
        book.reviews = book.reviews.filter((r) => !reviewIds.includes(r._id.toString()));
        removedCount += initialLen - book.reviews.length;
        if (book.reviews.length > 0) {
          const sum = book.reviews.reduce((acc, r) => acc + r.rating, 0);
          book.averageRating = Number((sum / book.reviews.length).toFixed(1));
        } else {
          book.averageRating = 0;
        }
        await book.save();
        broadcastChange('review:deleted', { bookId });
      }
    }

    await logAuditEvent({
      action: 'BULK_REVIEWS_MODERATED',
      details: `Bulk deleted ${removedCount} marginalia reviews.`,
      req,
      category: 'reviews',
    });

    return res.status(200).json({
      success: true,
      message: `Bulk removed ${removedCount} reviews.`,
      removedCount,
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /admin/audit-logs
// @desc    Get chronological ledger of curator actions
// @access  Private / Admin
router.get('/audit-logs', async (req, res, next) => {
  try {
    const page = pageNumber(req.query.page);
    const filter = {};
    if (req.query.search) {
      const match = { $regex: literal(req.query.search), $options: 'i' };
      filter.$or = [{ action: match }, { details: match }, { adminUsername: match }];
    }
    const [logs, count] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * adminPageSize).limit(adminPageSize).lean(),
      AuditLog.countDocuments(filter),
    ]);
    return res.json({ success: true, count, logs, pages: pageCount(count) });
  } catch (error) {
    next(error);
  }
});

// @route   GET /admin/backup/json
// @desc    Download complete JSON snapshot of all library books and reviews
// @access  Private / Admin
router.get('/backup/json', async (req, res, next) => {
  try {
    const books = await Book.find({}).lean();
    const users = await User.find({}).select(summaryFields).lean();
    const announcement = await Announcement.findOne().sort({ updatedAt: -1 }).lean();

    const snapshot = {
      exportedAt: new Date().toISOString(),
      platform: 'PageTurner — Digital Literary Journal & Archive',
      version: '1.0.0',
      totalVolumes: books.length,
      totalMembers: users.length,
      announcement,
      books,
      users,
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="pageturner-catalog-backup-${new Date().toISOString().slice(0, 10)}.json"`
    );

    await logAuditEvent({
      action: 'SNAPSHOT_EXPORTED',
      details: 'Curator exported full JSON archive snapshot.',
      req,
      category: 'system',
    });

    return res.status(200).send(JSON.stringify(snapshot, null, 2));
  } catch (error) {
    next(error);
  }
});

// @route   POST /admin/reseed
// @desc    Trigger canonical catalog verification and reseed
// @access  Private / Admin
router.post('/reseed', async (req, res, next) => {
  try {
    await seed20Books();

    await logAuditEvent({
      action: 'CATALOG_RESEEDED',
      details: 'Verified and re-seeded canonical library volumes.',
      req,
      category: 'system',
    });

    return res.status(200).json({
      success: true,
      message: 'Canonical book stacks verified and re-seeded successfully.',
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /admin/users/:id/welcome-email
// @desc    Manually dispatch welcome email to user
// @access  Private / Admin
router.post('/users/:id/welcome-email', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!(process.env.EMAIL_USER && process.env.EMAIL_PASS)) {
      return res.status(503).json({ message: 'Live email delivery is not configured (set EMAIL_USER and EMAIL_PASS).' });
    }
    const emailSent = await sendWelcomeEmail(user.email, user.username);
    if (!emailSent?.success) {
      return res.status(502).json({
        message: emailSent?.error
          ? `Email dispatch failed: ${emailSent.error}`
          : 'The email service did not confirm delivery.',
      });
    }

    await logAuditEvent({
      action: 'WELCOME_EMAIL_DISPATCHED',
      details: `Dispatched Reader Passport email to ${user.email}`,
      req,
      category: 'users',
    });

    return res.status(200).json({
      success: true,
      fallback: Boolean(emailSent.fallback),
      provider: emailSent.provider || 'smtp',
      message: emailSent.fallback
        ? 'Preview generated only: Render free tier blocks SMTP. Add BREVO_API_KEY in Render to deliver to Gmail.'
        : 'Welcome email sent to inbox.',
      previewUrl: emailSent.previewUrl || null,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/books', async (req, res, next) => {
  try {
    const fields = parseBookData(req.body || {});
    if (!fields?.title || !fields.author || !Number.isInteger(fields.publishYear)) {
      return res.status(400).json({ message: 'Title, author and a valid publication year are required.' });
    }
    const book = await Book.create({ ...fields, createdBy: req.user._id });
    broadcastChange('book:created', { id: book.id });
    await logAuditEvent({ action: 'BOOK_CREATED', details: book.title, req, category: 'books' });
    res.status(201).json({ book });
  } catch (error) {
    next(error);
  }
});

router.patch('/users/:id', async (req, res, next) => {
  try {
    const id = req.params.id;
    if (!isId(id)) return res.sendStatus(404);
    const { role, suspended, revokeSessions, adminPlanOverride, bio, readingGoal, sanctuaryXp, badges } = req.body || {};
    if ((role !== undefined && !['admin', 'user'].includes(role)) ||
      (adminPlanOverride !== undefined && ![null, 'free', 'patron', 'curator'].includes(adminPlanOverride)) ||
      (readingGoal !== undefined && (!Number.isInteger(readingGoal) || readingGoal < 1 || readingGoal > 10000)) ||
      (sanctuaryXp !== undefined && (!Number.isSafeInteger(sanctuaryXp) || sanctuaryXp < 0 || sanctuaryXp > 10000000)) ||
      (suspended !== undefined && typeof suspended !== 'boolean') ||
      (bio !== undefined && typeof bio !== 'string') ||
      (badges !== undefined && (!Array.isArray(badges) || badges.length > 30 || badges.some((badge) => typeof badge !== 'string')))) {
      return res.status(400).json({ message: 'Check the account settings.' });
    }
    if (id.toLowerCase() === String(req.user._id) && (role === 'user' || suspended || revokeSessions)) {
      return res.status(400).json({ message: 'You cannot revoke your own administrator access.' });
    }
    const update = {};
    if (role !== undefined) update.role = role;
    if (suspended !== undefined) update.suspendedAt = suspended ? new Date() : null;
    if (revokeSessions === true || suspended === true) update.sessionsRevokedAt = new Date();
    if (adminPlanOverride !== undefined) update.adminPlanOverride = adminPlanOverride;
    if (bio !== undefined) update.bio = textField(bio, 1000);
    if (readingGoal !== undefined) update.readingGoal = readingGoal;
    if (badges !== undefined) update.badges = [...new Set(badges.map((badge) => textField(badge, 55)).filter(Boolean))];
    if (sanctuaryXp !== undefined) {
      update.sanctuaryXp = sanctuaryXp;
      update.sanctuaryLevel = Math.floor(sanctuaryXp / 300) + 1;
    }
    if (!Object.keys(update).length) return res.status(400).json({ message: 'No account changes supplied.' });
    const user = await User.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true }).select(summaryFields);
    if (!user) return res.status(404).json({ message: 'Account not found.' });
    broadcastChange('account:refresh');
    await logAuditEvent({ action: 'ACCOUNT_UPDATED', details: `${user.username}: ${Object.keys(update).join(', ')}`, req, category: 'users' });
    res.json({ user });
  } catch (error) {
    next(error);
  }
});

const moderationKinds = new Map([
  ['posts', { model: CommunityPost, projection: 'content author parlourTitle parlourSlug commentsList createdAt', title: 'content', event: 'post:deleted' }],
  ['marginalia', { model: Marginalia, projection: 'annotation quote author bookTitle createdAt', title: 'annotation', event: 'marginalia:reacted' }],
  ['rooms', { model: Parlour, projection: 'title desc slug category currentBook currentBookAuthor prompt meetingTime curator members archivedAt createdAt', title: 'title', event: 'parlour:updated' }],
  ['lists', { model: ReadingList, filter: { isPublic: true }, projection: 'title description ownerName books createdAt', title: 'title', event: 'list:changed' }],
  ['debates', { model: SocraticDebate, projection: 'topic motion context book thesisLabel antithesisLabel active arguments createdAt', title: 'topic', event: 'debate:changed' }],
  ['studio', { model: StudioRecord, filter: { kind: { $in: ['nomination', 'prediction', 'relay'] } }, projection: 'kind title room author book unlockAt createdAt', title: 'title', event: 'studio:changed' }],
  ['activity', { model: Activity, projection: 'targetTitle actorName type targetId createdAt', title: 'targetTitle', event: 'activity:created' }],
]);

router.get('/moderation/:kind', async (req, res, next) => {
  try {
    const config = moderationKinds.get(req.params.kind);
    if (!config) return res.sendStatus(404);
    const { model, projection, filter = {}, title } = config;
    const query = { ...filter };
    if (req.query.search) query[title] = { $regex: literal(req.query.search), $options: 'i' };
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    let records = model.find(query).select(projection).sort({ createdAt: -1 }).skip((page - 1) * 25).limit(25).lean();
    if (req.params.kind === 'studio') records = records.populate('book', 'title');
    const [items, count] = await Promise.all([records, model.countDocuments(query)]);
    res.json({ items, count, page, pages: Math.max(1, Math.ceil(count / 25)) });
  } catch (error) {
    next(error);
  }
});

router.patch('/moderation/:kind/:id', async (req, res, next) => {
  try {
    const { kind, id } = req.params;
    if (!isId(id) || !['rooms', 'debates'].includes(kind)) return res.sendStatus(404);
    const model = moderationKinds.get(kind).model;
    const current = await model.findById(id);
    if (!current) return res.sendStatus(404);
    const fields = kind === 'rooms'
      ? ['title', 'desc', 'category', 'currentBook', 'currentBookAuthor', 'prompt', 'meetingTime']
      : ['topic', 'book', 'motion', 'context', 'thesisLabel', 'antithesisLabel'];
    for (const field of fields) {
      if (Object.hasOwn(req.body || {}, field)) current[field] = textField(req.body[field], 1200);
    }
    if (kind === 'rooms' && typeof req.body?.archived === 'boolean') current.archivedAt = req.body.archived ? new Date() : null;
    if (kind === 'debates' && typeof req.body?.active === 'boolean') current.active = req.body.active;
    await current.validate();
    if (kind === 'debates' && req.body?.active === true) {
      await SocraticDebate.updateMany({ _id: { $ne: current._id }, active: true }, { $set: { active: false } });
    }
    await current.save();
    broadcastChange(moderationKinds.get(kind).event, { id, slug: current.slug });
    await logAuditEvent({ action: 'MODERATION_UPDATED', details: `${kind}: ${current.title || current.topic}`, req, category: 'community' });
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

router.post('/moderation/debates', async (req, res, next) => {
  try {
    const fields = {};
    for (const field of ['topic', 'book', 'motion', 'context', 'thesisLabel', 'antithesisLabel']) {
      const value = textField(req.body?.[field], 1200);
      if (value) fields[field] = value;
    }
    const debate = await SocraticDebate.create({ ...fields, active: false });
    await logAuditEvent({ action: 'DEBATE_CREATED', details: debate.topic, req, category: 'community' });
    res.status(201).json({ id: debate.id });
  } catch (error) {
    next(error);
  }
});

router.delete('/moderation/:kind/:id', async (req, res, next) => {
  try {
    const { kind, id } = req.params;
    const config = moderationKinds.get(kind);
    if (!config || !isId(id) || kind === 'rooms') return res.sendStatus(404);
    const item = await config.model.findOneAndDelete({ _id: id, ...config.filter });
    if (!item) return res.status(404).json({ message: 'This item is unavailable.' });
    if (kind === 'studio' && item.kind === 'nomination') {
      await StudioRecord.deleteMany({ kind: 'vote', selection: item._id });
    }
    broadcastChange(config.event, { id, room: item.room });
    await logAuditEvent({ action: 'MODERATION_REMOVED', details: `${kind} record ${id}`, req, category: 'community' });
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

router.delete('/moderation/posts/:id/replies/:replyId', async (req, res, next) => {
  try {
    const { id, replyId } = req.params;
    if (!isId(id) || !isId(replyId)) return res.sendStatus(404);
    const post = await CommunityPost.findOneAndUpdate({ _id: id, 'commentsList._id': replyId }, { $pull: { commentsList: { _id: replyId } } });
    if (!post) return res.sendStatus(404);
    broadcastChange('post:commented', { postId: id });
    await logAuditEvent({ action: 'REPLY_REMOVED', details: `Reply ${replyId} on discussion ${id}`, req, category: 'community' });
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

router.get('/operations', async (req, res, next) => {
  try {
    const subscriberPage = pageNumber(req.query.subscriberPage);
    const transactionPage = pageNumber(req.query.transactionPage);
    const [subscribers, transactions, subscriberCount, transactionCount, settings] = await Promise.all([
      DispatchSubscriber.find({}).sort({ subscribedAt: -1, _id: -1 })
        .skip((subscriberPage - 1) * adminPageSize).limit(adminPageSize).lean(),
      Transaction.find({}).sort({ createdAt: -1, _id: -1 })
        .skip((transactionPage - 1) * adminPageSize).limit(adminPageSize)
        .select('userId provider plan billingCycle amount currency status type createdAt')
        .populate('userId', 'username').lean(),
      DispatchSubscriber.countDocuments(), Transaction.countDocuments(), readSiteSettings(),
    ]);
    res.json({
      subscribers, transactions, subscriberCount, transactionCount, settings,
      subscriberPages: pageCount(subscriberCount), transactionPages: pageCount(transactionCount),
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/subscribers/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.sendStatus(404);
    const subscriber = await DispatchSubscriber.findByIdAndDelete(req.params.id);
    if (!subscriber) return res.sendStatus(404);
    await logAuditEvent({ action: 'NEWSLETTER_UNSUBSCRIBED', details: `Subscriber ${subscriber.id} removed`, req, category: 'system' });
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

router.put('/site-settings', async (req, res, next) => {
  try {
    const fields = ['communityReadOnly', 'studioReadOnly', 'newsletterOpen'];
    const update = Object.fromEntries(fields.filter((field) => typeof req.body?.[field] === 'boolean').map((field) => [field, req.body[field]]));
    if (!Object.keys(update).length) return res.status(400).json({ message: 'Choose a setting to update.' });
    const settings = await SiteSettings.findByIdAndUpdate('site', { $set: update }, { new: true, upsert: true });
    broadcastChange('site:settings', update);
    await logAuditEvent({ action: 'SITE_SETTINGS_UPDATED', details: Object.entries(update).map(([key, value]) => `${key}=${value}`).join(', '), req });
    res.json({ settings });
  } catch (error) {
    next(error);
  }
});

export default router;
