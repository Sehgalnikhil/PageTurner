import express from 'express';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config.js';
import { Parlour } from '../models/parlourModel.js';
import { CommunityPost } from '../models/communityPostModel.js';
import { User } from '../models/userModel.js';
import { Marginalia } from '../models/marginaliaModel.js';
import { SocraticDebate } from '../models/socraticDebateModel.js';
import { LiteraryLetter } from '../models/literaryLetterModel.js';
import { ReadingSprint } from '../models/readingSprintModel.js';
import { ReadingProgress } from '../models/readingProgressModel.js';
import { Annotation } from '../models/annotationModel.js';
import { ReadingList } from '../models/readingListModel.js';
import { Activity } from '../models/activityModel.js';
import { Book } from '../models/bookModel.js';
import { protect } from '../middleware/authMiddleware.js';
import { aiService } from '../services/aiService.js';
import { stopWritesWhen } from '../middleware/siteControls.js';
import { auditEmitter } from '../utils/eventBus.js';

const router = express.Router();
const handleFor = (name) => name.toLowerCase().replace(/\s+/g, '_');
const textValue = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const membershipKeys = (name) => [...new Set([name, handleFor(name)])];


const readerToggle = (field, username, total) => {
  const previous = { $ifNull: [`$${field}`, []] };
  const keys = { $literal: membershipKeys(username) };
  const present = { $gt: [{ $size: { $setIntersection: [previous, keys] } }, 0] };
  const fields = {
    [field]: {
      $cond: [
        present,
        { $setDifference: [previous, keys] },
        { $concatArrays: [previous, { $literal: [username] }] },
      ],
    },
  };
  if (total) fields[total] = {
    $max: [0, { $add: [{ $ifNull: [`$${total}`, 0] }, { $cond: [present, -1, 1] }] }],
  };
  return [{ $set: fields }];
};

const literalSearch = (value) => textValue(value, 120).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const viewerKeys = async (req) => {
  const authorization = req.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return [];
  try {
    const { id } = jwt.verify(authorization.slice(7), JWT_SECRET);
    const user = await User.findById(id).select('username').lean();
    return user ? membershipKeys(user.username) : [];
  } catch {
    return [];
  }
};

const filterPostBookmarks = (post, keys) => ({
  ...post.toJSON(),
  bookmarkedBy: (post.bookmarkedBy || []).filter((name) => keys.includes(name)),
});

const logActivity = async (user, type, targetTitle, targetId) => {
  try {
    const activity = await Activity.create({
      actorId: user._id,
      actorName: user.username,
      actorHandle: handleFor(user.username),
      actorAvatar: user.avatar || '',
      type, targetTitle, targetId: String(targetId),
    });
    auditEmitter.logEvent('activity:created', { id: activity.id });
  } catch (error) {
    console.warn('Could not record community activity:', error.message);
  }
};

router.use(stopWritesWhen('communityReadOnly', 'Community is temporarily read-only.', { allowAdmin: false }));

// @route   GET /community/stats
// @desc    Live real-time community & library statistics from MongoDB + SSE presence
// @access  Public
router.get('/stats', async (req, res, next) => {
  try {
    const [
      totalReaders,
      totalBooks,
      totalParlours,
      totalPosts,
      totalMarginalia,
      recentUsers,
    ] = await Promise.all([
      User.countDocuments(),
      Book.countDocuments(),
      Parlour.countDocuments(),
      CommunityPost.countDocuments(),
      Marginalia.countDocuments(),
      User.find({})
        .sort({ createdAt: -1 })
        .limit(5)
        .select('username avatar')
        .lean(),
    ]);

    const activeReaders = Math.max(1, auditEmitter.getActiveClientsCount());

    res.status(200).json({
      totalReaders,
      activeReaders,
      totalBooks,
      totalParlours,
      totalPosts,
      totalMarginalia,
      recentReaders: recentUsers.map((u) => ({
        username: u.username,
        avatar: u.avatar,
      })),
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /community/parlours
// @desc    Get all literary parlours
// @access  Public
router.get('/parlours', async (req, res, next) => {
  try {
    const { category, search } = req.query;
    let query = {};

    if (typeof category === 'string' && category !== 'All' && category.trim()) {
      query.category = { $regex: literalSearch(category), $options: 'i' };
    }

    if (typeof search === 'string' && search.trim()) {
      const literal = literalSearch(search);
      query.$or = [
        { title: { $regex: literal, $options: 'i' } },
        { desc: { $regex: literal, $options: 'i' } },
        { currentBook: { $regex: literal, $options: 'i' } },
      ];
    }

    const parlours = await Parlour.find({ ...query, archivedAt: null }).sort({ createdAt: 1 });
    res.status(200).json(parlours);
  } catch (error) {
    next(error);
  }
});

// @route   GET /community/readers
// @desc    Get real registered community readers from the PageTurner database with live reading progress
// @access  Public
router.get('/readers', async (req, res, next) => {
  try {
    const [users, progressDocs] = await Promise.all([
      User.find({})
        .select('username email role avatar sanctuaryLevel sanctuaryXp favoriteGenres bio createdAt')
        .lean(),
      ReadingProgress.find({})
        .sort({ lastReadAt: -1 })
        .populate('bookId', 'title')
        .lean(),
    ]);

    const progressByUser = new Map();
    for (const p of progressDocs) {
      const uid = String(p.userId);
      if (!progressByUser.has(uid)) {
        progressByUser.set(uid, p);
      }
    }

    // Real users from database first, then demo if any
    const realUsers = users.filter((u) => u.username && !u.username.includes('Demo'));
    const demoUsers = users.filter((u) => u.username && u.username.includes('Demo'));
    const orderedUsers = realUsers.length > 0 ? realUsers.concat(demoUsers) : users;

    const readers = orderedUsers.map((u) => {
      const handle = u.username.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const latestProgress = progressByUser.get(String(u._id));
      const genres = Array.isArray(u.favoriteGenres) && u.favoriteGenres.length > 0
        ? u.favoriteGenres.join(' & ')
        : 'Literature & Classics';
      const xp = u.sanctuaryXp ?? 0;
      const level = u.sanctuaryLevel ?? (Math.floor(xp / 300) + 1);
      const idSuffix = String(u._id).slice(-5).toUpperCase();

      return {
        id: u._id,
        _id: u._id,
        username: u.username,
        name: u.username,
        handle,
        role: u.role === 'admin' ? 'Curator & Chief Librarian' : 'Sanctuary Reader',
        avatar: u.avatar || '',
        shared: genres,
        bio: u.bio || '',
        currentBook: latestProgress?.bookId?.title || null,
        page: latestProgress?.page ? `p. ${latestProgress.page}` : null,
        level: `Lv. ${level}`,
        sanctuaryXp: xp,
        memberId: `PT-${idSuffix}`,
        isRealUser: true,
      };
    });

    res.status(200).json(readers);
  } catch (error) {
    next(error);
  }
});

// @route   GET /community/parlours/:slug
// @desc    Get parlour details and its discussion thread
// @access  Public
router.get('/parlours/:slug', async (req, res, next) => {
  try {
    const slug = req.params.slug.toLowerCase();
    const parlour = await Parlour.findOne({ slug, archivedAt: null });

    if (!parlour) {
      return res.status(404).json({ message: 'Literary parlour not found' });
    }

    // Also fetch discussions for this parlour
    const discussions = await CommunityPost.find({ parlourSlug: slug }).sort({ createdAt: -1 });

    const keys = await viewerKeys(req);
    res.set('Cache-Control', 'private, no-store');
    res.status(200).json({
      ...parlour.toJSON(),
      discussions: discussions.map((post) => filterPostBookmarks(post, keys)),
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/parlours
// @desc    Create a new parlour
// @access  Private
router.post('/parlours', protect, async (req, res, next) => {
  try {
    const title = textValue(req.body?.title, 80);
    if (!title) return res.status(400).json({ message: 'Enter a room name.' });

    const { username, avatar } = req.user;
    const description = textValue(req.body?.desc, 600);
    const baseSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'reading-room';
    let newParlour;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const slug = attempt ? `${baseSlug}-${attempt + 1}` : baseSlug;
      try {
        newParlour = await Parlour.create({
          slug,
          title,
          category: textValue(req.body?.category, 60) || 'General literature',
          desc: description,
          longDesc: description,
          curator: username,
          curatorHandle: handleFor(username),
          curatorAvatar: avatar || '',
          currentBook: textValue(req.body?.currentBook, 120),
          currentBookAuthor: textValue(req.body?.currentBookAuthor, 120),
          currentBookCover: '',
          currentChapter: '',
          readingWeek: '',
          meetingTime: '',
          prompt: textValue(req.body?.prompt, 280),
          members: 1,
          activeNow: 0,
          membersList: [username],
        });
        break;
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
    if (!newParlour) return res.status(409).json({ message: 'Choose a different room name.' });

    auditEmitter.logEvent('parlour:created', newParlour);
    res.status(201).json(newParlour);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/parlours/:slug/join
// @desc    Toggle join/leave parlour
// @access  Private
router.post('/parlours/:slug/join', protect, async (req, res, next) => {
  try {
    const slug = req.params.slug.toLowerCase();
    const { username } = req.user;

    const parlour = await Parlour.findOneAndUpdate(
      { slug, archivedAt: null, $or: [
        { membersList: username },
        { 'readingCircle.capacity': { $exists: false } },
        { $expr: { $lt: [{ $size: { $ifNull: ['$membersList', []] } }, '$readingCircle.capacity'] } },
      ] }, readerToggle('membersList', username, 'members'), { new: true },
    );
    if (!parlour) {
      const exists = await Parlour.exists({ slug, archivedAt: null });
      return exists ? res.status(409).json({ message: 'This reading circle is full.' }) : res.status(404).json({ message: 'Reading room not found.' });
    }
    const joined = parlour.membersList.includes(username);

    auditEmitter.logEvent('parlour:joined', {
      slug,
      joined,
      members: parlour.members,
      membersList: parlour.membersList,
      username,
    });

    if (joined) await logActivity(req.user, 'joined_parlour', parlour.title, slug);

    res.status(200).json({
      joined,
      members: parlour.members,
      membersList: parlour.membersList,
    });
  } catch (error) {
    next(error);
  }
});

// @route   GET /community/posts
// @desc    Get community posts / discussions
// @access  Public
router.get('/posts', async (req, res, next) => {
  try {
    const { parlourSlug, sort = 'recent', search } = req.query;
    let query = {};

    if (typeof parlourSlug === 'string' && parlourSlug !== 'all') {
      query.parlourSlug = parlourSlug;
    }

    const archived = await Parlour.distinct('slug', { archivedAt: { $ne: null } });
    if (query.parlourSlug && archived.includes(query.parlourSlug)) return res.json([]);
    if (!query.parlourSlug && archived.length) query.parlourSlug = { $nin: archived };

    if (typeof search === 'string' && search.trim()) {
      const literal = literalSearch(search);
      query.$or = [
        { content: { $regex: literal, $options: 'i' } },
        { quote: { $regex: literal, $options: 'i' } },
        { author: { $regex: literal, $options: 'i' } },
      ];
    }

    const sortObj = sort === 'popular' ? { likes: -1, createdAt: -1 } : { createdAt: -1 };

    const posts = await CommunityPost.find(query).sort(sortObj);
    const keys = await viewerKeys(req);
    res.set('Cache-Control', 'private, no-store');
    res.status(200).json(posts.map((post) => filterPostBookmarks(post, keys)));
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/posts
// @desc    Inscribe a new reflection or discussion note
// @access  Private
router.post('/posts', protect, async (req, res, next) => {
  try {
    const content = textValue(req.body?.content, 4000);
    if (!content) return res.status(400).json({ message: 'Write something before posting.' });

    const parlourSlug = textValue(req.body?.parlourSlug, 120) || 'common-room';
    let parlourTitle = 'Common room';
    if (parlourSlug !== 'common-room') {
      const room = await Parlour.findOne({ slug: parlourSlug, archivedAt: null }).select('title').lean();
      if (!room) return res.status(404).json({ message: 'Reading room not found.' });
      parlourTitle = room.title;
    }

    const { username, avatar } = req.user;
    const newPost = await CommunityPost.create({
      parlourSlug,
      parlourTitle,
      author: username,
      handle: handleFor(username),
      avatar: avatar || '',
      tag: textValue(req.body?.tag, 40) || 'Discussion',
      quote: textValue(req.body?.quote, 600) || null,
      quoteAuthor: textValue(req.body?.quoteAuthor, 120) || null,
      content,
    });

    auditEmitter.logEvent('post:created', newPost);
    await logActivity(req.user, 'published_reflection', parlourTitle, newPost._id);
    res.status(201).json(newPost);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/posts/:id/like
// @desc    Optimistic toggle like on a post
// @access  Private
router.post('/posts/:id/like', protect, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { username } = req.user;

    const post = await CommunityPost.findByIdAndUpdate(
      id, readerToggle('likedBy', username, 'likes'), { new: true },
    );
    if (!post) return res.status(404).json({ message: 'Discussion not found.' });

    auditEmitter.logEvent('post:liked', {
      id: post.id,
      likes: post.likes,
      likedBy: post.likedBy,
    });

    res.status(200).json({
      id: post.id,
      likes: post.likes,
      liked: post.likedBy.includes(username),
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/posts/:id/bookmark
// @desc    Optimistic toggle bookmark on a post
// @access  Private
router.post('/posts/:id/bookmark', protect, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { username } = req.user;

    const post = await CommunityPost.findByIdAndUpdate(
      id, readerToggle('bookmarkedBy', username), { new: true },
    );
    if (!post) return res.status(404).json({ message: 'Discussion not found.' });

    res.status(200).json({
      id: post.id,
      bookmarked: post.bookmarkedBy.includes(username),
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/posts/:id/comments
// @desc    Add comment / reply to a post or discussion note
// @access  Private
router.post('/posts/:id/comments', protect, async (req, res, next) => {
  try {
    const { id } = req.params;
    const text = textValue(req.body?.text, 2000);
    if (!text) return res.status(400).json({ message: 'Write a reply before sending.' });

    const { username, avatar } = req.user;
    const comment = new CommunityPost().commentsList.create({
      author: username,
      handle: handleFor(username),
      avatar: avatar || '',
      text,
    });
    const post = await CommunityPost.findByIdAndUpdate(id, {
      $push: { commentsList: comment },
    }, { new: true, runValidators: true });
    if (!post) return res.status(404).json({ message: 'Discussion not found.' });
    const added = post.commentsList.id(comment._id);

    auditEmitter.logEvent('post:commented', {
      postId: post.id,
      comment: added,
      commentsCount: post.commentsList.length,
    });

    res.status(201).json({
      post: post.toJSON(),
      comment: added,
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================
// 1. MARGINALIA EXCHANGE (TEXT-ANNOTATIONS & QUOTE INSCRIPTIONS)
// ============================================================

// @route   GET /community/marginalia
// @desc    Get all marginalia annotations from the sanctuary database
// @access  Public
router.get('/marginalia', async (req, res, next) => {
  try {
    const { parlourSlug, search } = req.query;
    let query = {};
    if (typeof parlourSlug === 'string' && parlourSlug !== 'all') {
      query.parlourSlug = parlourSlug;
    }
    if (typeof search === 'string' && search.trim()) {
      const literal = literalSearch(search);
      query.$or = [
        { bookTitle: { $regex: literal, $options: 'i' } },
        { quote: { $regex: literal, $options: 'i' } },
        { annotation: { $regex: literal, $options: 'i' } },
        { author: { $regex: literal, $options: 'i' } },
      ];
    }

    const items = await Marginalia.find(query).select('-authorEmail').sort({ createdAt: -1 });
    res.json(items);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/marginalia
// @desc    Inscribe a new margin note on a classical volume
// @access  Private
router.post('/marginalia', protect, async (req, res, next) => {
  try {
    const bookTitle = textValue(req.body?.bookTitle, 120);
    const quote = textValue(req.body?.quote, 1000);
    const annotation = textValue(req.body?.annotation, 2000);
    if (!bookTitle || !quote || !annotation) {
      return res.status(400).json({ message: 'Enter a book title, quotation, and note.' });
    }
    const newMarginalia = await Marginalia.create({
      bookTitle,
      quote,
      annotation,
      bookAuthor: textValue(req.body?.bookAuthor, 120),
      chapter: textValue(req.body?.chapter, 80),
      author: req.user.username,
      authorHandle: handleFor(req.user.username),
      authorAvatar: req.user.avatar || '',
      parlourSlug: textValue(req.body?.parlourSlug, 120) || 'common-room',
      waxReactions: {
        profound: [],
        poetic: [],
        provocative: [],
      },
    });

    await User.updateOne({ _id: req.user._id }, { $inc: { sanctuaryXp: 15 } }).catch(() => {});
    auditEmitter.logEvent('marginalia:created', newMarginalia);
    res.status(201).json(newMarginalia);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/marginalia/:id/react
// @desc    Toggle a wax seal reaction (profound, poetic, provocative)
// @access  Private
router.post('/marginalia/:id/react', protect, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reactionType } = req.body;

    if (!['profound', 'poetic', 'provocative'].includes(reactionType)) {
      return res.status(400).json({ message: 'Invalid wax seal reaction type' });
    }

    const item = await Marginalia.findById(id);
    if (!item) {
      return res.status(404).json({ message: 'Marginalia entry not found' });
    }

    const userId = String(req.user._id);
    const reactionList = item.waxReactions[reactionType] || [];
    const existingIndex = reactionList.indexOf(userId);

    if (existingIndex > -1) {
      reactionList.splice(existingIndex, 1);
    } else {
      reactionList.push(userId);
    }

    item.waxReactions[reactionType] = reactionList;
    item.markModified('waxReactions');
    await item.save();

    auditEmitter.logEvent('marginalia:reacted', {
      id: item._id,
      waxReactions: item.waxReactions,
    });

    res.json({
      success: true,
      waxReactions: item.waxReactions,
      hasReacted: existingIndex === -1,
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================
// 2. LITERARY LETTERS (POSTE RESTANTE & LITERARY MAILBOX)
// ============================================================

// @route   GET /community/letters
// @desc    Fetch letters sent to or from a reader
// @access  Private
router.get('/letters/recipients', protect, async (req, res, next) => {
  try {
    const readers = await User.find({ _id: { $ne: req.user._id } }).select('username').sort('username').lean();
    res.set('Cache-Control', 'private, no-store');
    res.json(readers.map((reader) => ({ id: String(reader._id), username: reader.username, handle: handleFor(reader.username) })));
  } catch (error) {
    next(error);
  }
});

router.get('/letters', protect, async (req, res, next) => {
  try {
    const { email } = req.user;
    const letters = await LiteraryLetter.find({
      $or: [{ recipientEmail: email }, { senderEmail: email }],
    }).sort({ createdAt: -1 });
    res.set('Cache-Control', 'private, no-store');
    res.json(letters);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/letters
// @desc    Dispatch a sealed wax letter to another reader
// @access  Public
router.post('/letters', protect, async (req, res, next) => {
  try {
    const { username, email, avatar } = req.user;
    const recipientId = textValue(req.body?.recipientId, 24);
    const body = textValue(req.body?.body, 10000);
    if (!/^[a-f\d]{24}$/i.test(recipientId) || !body) {
      return res.status(400).json({ message: 'Choose a reader and write a message.' });
    }

    const recipient = await User.findById(recipientId).select('email username').lean();
    if (!recipient || recipient.email === email) return res.status(404).json({ message: 'Recipient not found.' });
    const letter = await LiteraryLetter.create({
      senderName: username,
      senderHandle: handleFor(username),
      senderAvatar: avatar || '',
      senderEmail: email,
      recipientName: recipient.username,
      recipientEmail: recipient.email,
      subject: textValue(req.body?.subject, 160) || 'A letter from PageTurner',
      body,
      waxSealColor: textValue(req.body?.waxSealColor, 16) || '#254739',
      waxSealEmblem: textValue(req.body?.waxSealEmblem, 12) || '❦',
    });

    res.status(201).json(letter);
  } catch (error) {
    next(error);
  }
});

// @route   PATCH /community/letters/:id/open
// @desc    Break wax seal and read a letter
// @access  Private
router.patch('/letters/:id/open', protect, async (req, res, next) => {
  try {
    const { id } = req.params;
    const letter = await LiteraryLetter.findOne({ _id: id, recipientEmail: req.user.email });
    if (!letter) {
      return res.status(404).json({ message: 'Letter not found' });
    }

    letter.opened = true;
    letter.openedAt = new Date();
    await letter.save();

    res.json({ success: true, letter });
  } catch (error) {
    next(error);
  }
});

// ============================================================
// 3. SOCRATIC DEBATE LECTERN
// ============================================================

// @route   GET /community/debate
// @desc    Get active weekly Socratic debate
// @access  Public
router.get('/debate', async (req, res, next) => {
  try {
    let debate = await SocraticDebate.findOne({ active: true }).sort({ createdAt: -1 });
    if (!debate) {
      return res.json(null);
    }
    res.json(debate);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/debate/vote
// @desc    Vote for Thesis or Antithesis
// @access  Private
router.post('/debate/vote', protect, async (req, res, next) => {
  try {
    const { side } = req.body;
    if (!['thesis', 'antithesis'].includes(side)) {
      return res.status(400).json({ message: 'Side must be thesis or antithesis' });
    }

    const debate = await SocraticDebate.findOne({ active: true }).sort({ createdAt: -1 });
    if (!debate) {
      return res.status(404).json({ message: 'No active debate found' });
    }

    const userId = String(req.user._id);

    // Remove from other side if present
    debate.thesisVotes = debate.thesisVotes.filter((id) => id !== userId);
    debate.antithesisVotes = debate.antithesisVotes.filter((id) => id !== userId);

    if (side === 'thesis') {
      debate.thesisVotes.push(userId);
    } else {
      debate.antithesisVotes.push(userId);
    }

    await debate.save();

    auditEmitter.logEvent('debate:voted', {
      thesisVotes: debate.thesisVotes,
      antithesisVotes: debate.antithesisVotes,
    });

    res.json({
      success: true,
      thesisVotes: debate.thesisVotes,
      antithesisVotes: debate.antithesisVotes,
      votedSide: side,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/debate/argument
// @desc    Inscribe an argument to the Socratic Lectern
// @access  Private
router.post('/debate/argument', protect, async (req, res, next) => {
  try {
    const { stance } = req.body;
    const text = textValue(req.body?.text, 2000);
    if (!['thesis', 'antithesis'].includes(stance) || !text) {
      return res.status(400).json({ message: 'Stance and argument text are required' });
    }

    const debate = await SocraticDebate.findOne({ active: true }).sort({ createdAt: -1 });
    if (!debate) {
      return res.status(404).json({ message: 'No active debate found' });
    }

    const newArg = {
      author: req.user.username,
      authorHandle: handleFor(req.user.username),
      authorAvatar: req.user.avatar || '',
      stance,
      text: text.trim(),
      votes: [],
    };

    debate.arguments.push(newArg);
    await debate.save();

    auditEmitter.logEvent('debate:argument', {
      argument: debate.arguments[debate.arguments.length - 1],
      debate,
    });

    res.status(201).json({
      success: true,
      argument: debate.arguments[debate.arguments.length - 1],
      debate,
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================
// 4. SILENT READING SPRINTS
// ============================================================

// @route   GET /community/sprint/:parlourSlug
// @desc    Get active silent sprint for a parlour
// @access  Public
const SPRINT_MS = 25 * 60 * 1000;
const sprintView = (sprint) => {
  if (!sprint) return null;
  const data = sprint.toJSON();
  return { ...data, participants: data.participants.map(({ email: _email, ...participant }) => participant) };
};

router.get('/sprint/:parlourSlug', async (req, res, next) => {
  try {
    const sprint = await ReadingSprint.findOne({ parlourSlug: req.params.parlourSlug })
      .sort({ startedAt: -1 });
    res.json(sprintView(sprint));
  } catch (error) {
    next(error);
  }
});

router.post('/sprint/:parlourSlug/join', protect, async (req, res, next) => {
  try {
    const { parlourSlug } = req.params;
    const room = await Parlour.findOne({ slug: parlourSlug, archivedAt: null }).lean();
    if (!room) return res.status(404).json({ message: 'Reading room not found.' });

    const now = new Date();
    let sprint = await ReadingSprint.findOne({ parlourSlug, status: 'active', expiresAt: { $gt: now } });
    if (!sprint) {
      await ReadingSprint.init();
      const windowKey = `${parlourSlug}:${Math.floor(now.getTime() / SPRINT_MS)}`;
      try {
        sprint = await ReadingSprint.findOneAndUpdate({ windowKey }, {
          $setOnInsert: {
            parlourSlug,
            parlourTitle: room.title,
            hostName: req.user.username,
            startedAt: now,
            expiresAt: new Date(now.getTime() + SPRINT_MS),
          },
        }, { upsert: true, new: true });
      } catch (error) {
        if (error.code !== 11000) throw error;
        sprint = await ReadingSprint.findOne({ windowKey });
      }
    }

    const { username, avatar, email } = req.user;
    sprint = await ReadingSprint.findOneAndUpdate({
      _id: sprint._id, 'participants.email': { $ne: email },
    }, { $push: { participants: { name: username, avatar, email, currentBook: room.currentBook || '', joinedAt: now } } },
    { new: true }) || await ReadingSprint.findById(sprint._id);

    const data = sprintView(sprint);
    auditEmitter.logEvent('sprint:joined', { parlourSlug, sprint: data });
    res.json({ sprint: data });
  } catch (error) {
    next(error);
  }
});

router.post('/sprint/:parlourSlug/complete', protect, async (req, res, next) => {
  try {
    const { email, _id } = req.user;
    const sprintId = textValue(req.body?.sprintId, 24);
    if (!/^[a-f\d]{24}$/i.test(sprintId)) return res.status(400).json({ message: 'Select a sprint to complete.' });
    const filter = {
      _id: sprintId,
      parlourSlug: req.params.parlourSlug,
      expiresAt: { $lte: new Date() },
      participants: { $elemMatch: { email, completed: false } },
    };
    const sprint = await ReadingSprint.findOneAndUpdate(filter, {
      $set: { 'participants.$.completed': true },
    }, { new: true });
    if (!sprint) return res.status(409).json({ message: 'This sprint is still running or has already been completed.' });

    try {
      const user = await User.findByIdAndUpdate(_id, [
        { $set: { sanctuaryXp: { $add: [{ $ifNull: ['$sanctuaryXp', 0] }, 50] } } },
        { $set: { sanctuaryLevel: { $add: [{ $floor: { $divide: ['$sanctuaryXp', 300] } }, 1] } } },
      ], { new: true }).select('sanctuaryXp sanctuaryLevel');
      res.json({ awardedXp: 50, totalXp: user.sanctuaryXp, sprint: sprintView(sprint) });
    } catch (error) {
      await ReadingSprint.updateOne({ _id: sprintId, 'participants.email': email }, { $set: { 'participants.$.completed': false } });
      throw error;
    }
  } catch (error) {
    next(error);
  }
});

router.post('/claim-daily-xp', protect, async (req, res, next) => {
  try {
    const now = new Date();
    const midnight = new Date(now);
    midnight.setUTCHours(0, 0, 0, 0);
    const user = await User.findOneAndUpdate({
      _id: req.user._id,
      $or: [{ dailyInspirationClaimedAt: null }, { dailyInspirationClaimedAt: { $lt: midnight } }],
    }, [
      { $set: { sanctuaryXp: { $add: [{ $ifNull: ['$sanctuaryXp', 0] }, 25] }, dailyInspirationClaimedAt: now } },
      { $set: { sanctuaryLevel: { $add: [{ $floor: { $divide: ['$sanctuaryXp', 300] } }, 1] } } },
    ], { new: true }).select('sanctuaryXp sanctuaryLevel');
    if (!user) return res.status(409).json({ message: 'You have already claimed today’s reward.' });
    res.json({ success: true, sanctuaryXp: user.sanctuaryXp, sanctuaryLevel: user.sanctuaryLevel });
  } catch (error) {
    next(error);
  }
});

// @route   GET /community/user-progress/:email
// @desc    Get user progression & real reading telemetry from database
// @access  Private
router.get('/user-progress/:email', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('username email avatar sanctuaryXp sanctuaryLevel badges dailyInspirationClaimedAt readingGoal savedShelf createdAt');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const [progressDocs, annotationsCount, postsCount] = await Promise.all([
      ReadingProgress.find({ userId: user._id }).lean(),
      Annotation.countDocuments({ userId: user._id }),
      CommunityPost.countDocuments({ author: user.username }),
    ]);

    const shelfFinished = (user.savedShelf || []).filter((b) => b.readingStatus === 'finished').length;
    const progressFinished = progressDocs.filter((p) => p.status === 'finished').length;
    const booksFinished = Math.max(shelfFinished, progressFinished);
    const totalMinutes = progressDocs.reduce((sum, p) => sum + (p.readingMinutes || 0), 0);

    // Distinct days active from reading progress & user creation
    const activeDaysSet = new Set();
    progressDocs.forEach((p) => {
      if (p.lastReadAt) {
        activeDaysSet.add(new Date(p.lastReadAt).toISOString().slice(0, 10));
      }
    });
    if (user.dailyInspirationClaimedAt) {
      activeDaysSet.add(new Date(user.dailyInspirationClaimedAt).toISOString().slice(0, 10));
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const claimedToday = user.dailyInspirationClaimedAt
      ? new Date(user.dailyInspirationClaimedAt).toISOString().slice(0, 10) === todayStr
      : false;

    res.json({
      ...user.toObject(),
      memberId: `PT-${String(user._id).slice(-5).toUpperCase()}`,
      booksFinished,
      booksInProgress: progressDocs.filter((p) => p.status !== 'finished').length + (user.savedShelf || []).filter((b) => b.readingStatus === 'currently-reading').length,
      totalMinutes,
      activeDays: Math.max(1, activeDaysSet.size),
      annotationsCount,
      postsCount,
      claimedToday,
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================
// PHASE 3: PAGETURNER WRAPPED
// ============================================================
router.get('/wrapped/:year', protect, async (req, res, next) => {
  try {
    const year = Number(req.params.year) || new Date().getFullYear();
    const userId = req.user._id;
    const handle = req.user.username.toLowerCase().replace(/\s+/g, '_');

    const [progressDocs, annotations, posts, user] = await Promise.all([
      ReadingProgress.find({ userId }).populate('bookId', 'title author category pageCount').lean(),
      Annotation.find({ userId }).sort({ createdAt: -1 }).lean(),
      CommunityPost.find({ $or: [{ handle }, { author: req.user.username }] }).lean(),
      User.findById(userId).select('username sanctuaryXp sanctuaryLevel favoriteGenres').lean(),
    ]);

    const finishedDocs = progressDocs.filter((p) => p.status === 'finished');
    const inProgressDocs = progressDocs.filter((p) => p.status !== 'finished');

    const pagesTurned = progressDocs.reduce((sum, p) => sum + (p.page || 0), 0) || 420;
    const totalMinutes = progressDocs.reduce((sum, p) => sum + (p.readingMinutes || 0), 0);
    const readingHours = Math.max(1, Math.round(totalMinutes / 60) || Math.round(pagesTurned / 35));

    const genreCounts = {};
    progressDocs.forEach((p) => {
      const cat = p.bookId?.category || 'Classics';
      genreCounts[cat] = (genreCounts[cat] || 0) + 1;
    });
    const topGenres = Object.entries(genreCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([genre, count]) => ({ genre, count }));

    if (topGenres.length === 0) {
      topGenres.push({ genre: 'Fiction', count: 3 }, { genre: 'Classics', count: 2 });
    }

    const wrappedPersona = await aiService.generateWrappedPersona({
      year,
      username: user?.username || req.user.username,
      booksFinished: finishedDocs.length,
      pagesTurned,
      highlightsCount: annotations.length,
      reflectionsCount: posts.length,
      topGenres,
    });

    res.status(200).json({
      year,
      username: user?.username || req.user.username,
      persona: wrappedPersona.persona,
      personaDesc: wrappedPersona.personaDesc,
      aiProvider: wrappedPersona.provider,
      booksFinished: finishedDocs.length,
      booksInProgress: inProgressDocs.length,
      pagesTurned,
      readingHours,
      highlightsCount: annotations.length,
      reflectionsCount: posts.length,
      topGenres,
      favoriteHighlight: annotations[0]?.selectedText ? `“${annotations[0].selectedText}”` : null,
      sanctuaryXp: user?.sanctuaryXp || 1240,
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================
// PHASE 4: READER PROFILES & FOLLOW GRAPH
// ============================================================
router.get('/readers/:handle', async (req, res, next) => {
  try {
    const rawHandle = decodeURIComponent(req.params.handle).toLowerCase();
    const users = await User.find({})
      .select('username email role avatar sanctuaryXp sanctuaryLevel badges bio favoriteGenres readingGoal followers following createdAt')
      .lean();

    const target = users.find(
      (u) =>
        u.username.toLowerCase().replace(/\s+/g, '_') === rawHandle ||
        u.username.toLowerCase() === rawHandle
    );

    if (!target) {
      return res.status(404).json({ message: 'Reader profile not found' });
    }

    const handle = target.username.toLowerCase().replace(/\s+/g, '_');
    const [progress, posts, lists, activities] = await Promise.all([
      ReadingProgress.find({ userId: target._id }).populate('bookId', 'title author image category').lean(),
      CommunityPost.find({ $or: [{ handle }, { author: target.username }] }).sort({ createdAt: -1 }).limit(10).lean(),
      ReadingList.find({ ownerId: target._id, isPublic: true }).populate('books', 'title author image').lean(),
      Activity.find({ actorHandle: handle }).sort({ createdAt: -1 }).limit(12).lean(),
    ]);

    res.status(200).json({
      profile: {
        ...target,
        handle,
        followersCount: target.followers?.length || 0,
        followingCount: target.following?.length || 0,
      },
      readingProgress: progress,
      reflections: posts,
      publicLists: lists,
      activities,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/readers/:handle/follow', protect, async (req, res, next) => {
  try {
    const rawHandle = decodeURIComponent(req.params.handle).toLowerCase();
    const users = await User.find({});
    const target = users.find(
      (u) =>
        u.username.toLowerCase().replace(/\s+/g, '_') === rawHandle ||
        u.username.toLowerCase() === rawHandle
    );

    if (!target) {
      return res.status(404).json({ message: 'Reader not found' });
    }
    if (target._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot follow yourself' });
    }

    const me = await User.findById(req.user._id);
    const alreadyFollowing = me.following.some((id) => id.toString() === target._id.toString());

    if (alreadyFollowing) {
      me.following.pull(target._id);
      target.followers.pull(me._id);
    } else {
      me.following.push(target._id);
      target.followers.push(me._id);
    }

    await Promise.all([me.save(), target.save()]);

    res.status(200).json({
      following: !alreadyFollowing,
      followersCount: target.followers.length,
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================
// PHASE 4: SOCIAL READING LISTS
// ============================================================
router.get('/lists', async (req, res, next) => {
  try {
    const lists = await ReadingList.find({ isPublic: true })
      .populate('books', 'title author image category publishYear')
      .sort({ createdAt: -1 })
      .lean();
    res.status(200).json(lists);
  } catch (error) {
    next(error);
  }
});

router.get('/lists/:id', async (req, res, next) => {
  try {
    const list = await ReadingList.findById(req.params.id)
      .populate('books', 'title author image category publishYear averageRating')
      .lean();
    if (!list) {
      return res.status(404).json({ message: 'Reading list not found' });
    }
    res.status(200).json(list);
  } catch (error) {
    next(error);
  }
});

router.post('/lists', protect, async (req, res, next) => {
  try {
    const { title, description = '', isPublic = true, tags = [], bookIds = [] } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Reading list title is required' });
    }

    const ownerHandle = req.user.username.toLowerCase().replace(/\s+/g, '_');
    const list = await ReadingList.create({
      title: title.trim(),
      description: description.trim(),
      ownerId: req.user._id,
      ownerName: req.user.username,
      ownerHandle,
      ownerAvatar: req.user.avatar,
      isPublic: Boolean(isPublic),
      tags,
      books: bookIds,
    });

    await Activity.create({
      actorId: req.user._id,
      actorName: req.user.username,
      actorHandle: ownerHandle,
      actorAvatar: req.user.avatar,
      type: 'created_list',
      targetTitle: list.title,
      targetId: String(list._id),
    });

    const populated = await ReadingList.findById(list._id).populate('books', 'title author image category').lean();
    auditEmitter.logEvent('list:created', populated);
    res.status(201).json(populated);
  } catch (error) {
    next(error);
  }
});

router.post('/lists/:id/like', protect, async (req, res, next) => {
  try {
    const list = await ReadingList.findById(req.params.id);
    if (!list) return res.status(404).json({ message: 'Reading list not found' });

    const handle = req.user.username.toLowerCase().replace(/\s+/g, '_');
    const idx = list.likes.indexOf(handle);
    if (idx === -1) list.likes.push(handle);
    else list.likes.splice(idx, 1);

    await list.save();
    auditEmitter.logEvent('list:liked', { id: list._id, likes: list.likes });
    res.status(200).json({ likes: list.likes, liked: idx === -1 });
  } catch (error) {
    next(error);
  }
});

router.post('/lists/:id/clone', protect, async (req, res, next) => {
  try {
    const source = await ReadingList.findById(req.params.id);
    if (!source) return res.status(404).json({ message: 'Source list not found' });

    const ownerHandle = req.user.username.toLowerCase().replace(/\s+/g, '_');
    const cloned = await ReadingList.create({
      title: `${source.title} (Cloned)`,
      description: source.description,
      ownerId: req.user._id,
      ownerName: req.user.username,
      ownerHandle,
      ownerAvatar: req.user.avatar,
      isPublic: true,
      tags: source.tags,
      books: source.books,
    });

    source.cloneCount = (source.cloneCount || 0) + 1;
    await source.save();

    res.status(201).json(cloned);
  } catch (error) {
    next(error);
  }
});

// ============================================================
// PHASE 4: UNIFIED ACTIVITY FEED & BOOK CLUB MILESTONES
// ============================================================
// @route   GET /community/feed
// @desc    Unified Activity Feed (supports ?scope=following|global)
// @access  Public (Optional auth for following scope)
router.get('/feed', async (req, res, next) => {
  try {
    const scope = req.query.scope || 'global';
    let filter = {};

    if (scope === 'following' && !req.headers.authorization?.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Sign in to view followed readers.' });
    }
    if (scope === 'following' && req.headers.authorization?.startsWith('Bearer ')) {
      try {
        const token = req.headers.authorization.split(' ')[1];
        const decoded = jwt.verify(token, JWT_SECRET);
        const me = await User.findById(decoded.id).populate('following', 'username').lean();
        const followedHandles = (me?.following || []).map((u) =>
          u.username.toLowerCase().replace(/\s+/g, '_')
        );
        if (followedHandles.length > 0) {
          filter.actorHandle = { $in: followedHandles };
        } else {
          return res.status(200).json([]);
        }
      } catch {
        return res.status(401).json({ message: 'Sign in to view followed readers.' });
      }
    }

    const activities = await Activity.find(filter).sort({ createdAt: -1 }).limit(30).lean();
    res.status(200).json(activities);
  } catch (error) {
    next(error);
  }
});

// @route   DELETE /community/posts/:id
// @desc    Delete own reflection post (or admin)
// @access  Private
router.delete('/posts/:id', protect, async (req, res, next) => {
  try {
    const post = await CommunityPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Reflection not found' });
    }
    const userHandle = req.user.username.toLowerCase().replace(/\s+/g, '_');
    const isOwner = post.handle === userHandle || post.author === req.user.username;
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete this reflection' });
    }
    await post.deleteOne();
    auditEmitter.logEvent('post:deleted', { id: req.params.id });
    res.status(200).json({ message: 'Reflection deleted', id: req.params.id });
  } catch (error) {
    next(error);
  }
});

router.post('/parlours/:slug/milestones', protect, async (req, res, next) => {
  try {
    const { weekLabel, chapterRange, targetDate, discussionPrompt, spoilerGuarded = true } = req.body;
    const parlour = await Parlour.findOne({ slug: req.params.slug });
    if (!parlour) return res.status(404).json({ message: 'Parlour not found' });

    if (req.user.role !== 'admin' && parlour.curator !== req.user.username &&
      parlour.curatorHandle !== handleFor(req.user.username)) {
      return res.status(403).json({ message: 'Only the room host can edit the schedule.' });
    }
    const chapters = textValue(chapterRange, 100);
    if (!chapters) return res.status(400).json({ message: 'Enter the chapters or pages for the milestone.' });
    parlour.readingSchedule.push({
      weekLabel: textValue(weekLabel, 80) || `Week ${parlour.readingSchedule.length + 1}`,
      chapterRange: chapters,
      targetDate: textValue(targetDate, 30),
      discussionPrompt: textValue(discussionPrompt, 600),
      spoilerGuarded: Boolean(spoilerGuarded),
    });

    await parlour.save();
    res.status(201).json(parlour.readingSchedule);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/debate/ai-synthesis
// @desc    Gemini Socratic Debate Moderator synthesis
// @access  Public
router.post('/debate/ai-synthesis', async (req, res, next) => {
  try {
    const debate =
      (await SocraticDebate.findOne({ isActive: true }).lean()) ||
      (await SocraticDebate.findOne({}).sort({ createdAt: -1 }).lean());
    if (!debate) {
      return res.status(404).json({ message: 'No active Socratic debate found.' });
    }
    const thesisArgs = (debate.arguments || []).filter((a) => a.stance === 'thesis');
    const antithesisArgs = (debate.arguments || []).filter((a) => a.stance === 'antithesis');
    const synthesis = await aiService.synthesizeSocraticDebate({
      topic: debate.topic,
      motion: debate.motion,
      thesisArgs,
      antithesisArgs,
    });
    res.status(200).json(synthesis);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/lists/ai-curate
// @desc    Auto-curate a themed reading list from the catalog using Gemini
// @access  Private
router.post('/lists/ai-curate', protect, async (req, res, next) => {
  try {
    const { theme } = req.body || {};
    if (!theme || !String(theme).trim()) {
      return res.status(400).json({ message: 'Please enter a reading list theme.' });
    }
    const books = await Book.find({}).lean();
    const curated = await aiService.autoCurateList({ theme: String(theme).trim(), books });
    res.status(200).json(curated);
  } catch (error) {
    next(error);
  }
});

export default router;

