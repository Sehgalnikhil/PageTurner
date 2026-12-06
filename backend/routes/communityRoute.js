import express from 'express';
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
import { seedCommunityData, initialParlours, initialPosts } from '../utils/seedCommunityData.js';
import { auditEmitter } from '../utils/eventBus.js';

const router = express.Router();

// Auto-seed if needed on first request
router.use(async (req, res, next) => {
  try {
    const pCount = await Parlour.countDocuments();
    if (pCount === 0) {
      await seedCommunityData();
    }
  } catch (err) {
    console.error('Seed check error:', err);
  }
  next();
});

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

    if (category && category !== 'All') {
      query.category = { $regex: new RegExp(category, 'i') };
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { desc: { $regex: search, $options: 'i' } },
        { currentBook: { $regex: search, $options: 'i' } },
      ];
    }

    const parlours = await Parlour.find(query).sort({ createdAt: 1 });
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
        email: u.email,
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
    let parlour = await Parlour.findOne({ slug });

    // Fallback search by id if slug didn't match
    if (!parlour) {
      // Check initial parlours fallback
      const match = initialParlours.find((p) => p.slug === slug);
      if (match) {
        parlour = await Parlour.create(match);
      }
    }

    if (!parlour) {
      return res.status(404).json({ message: 'Literary parlour not found' });
    }

    // Also fetch discussions for this parlour
    const discussions = await CommunityPost.find({ parlourSlug: slug }).sort({ createdAt: -1 });

    res.status(200).json({
      ...parlour.toJSON(),
      discussions,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/parlours
// @desc    Create a new parlour
// @access  Public (or Authenticated)
router.post('/parlours', async (req, res, next) => {
  try {
    const {
      title,
      category,
      desc,
      longDesc,
      curator,
      curatorHandle,
      curatorAvatar,
      img,
      currentBook,
      currentBookAuthor,
      currentBookCover,
      prompt,
      meetingTime,
      ambiancePreset,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Parlour title is required' });
    }

    // Generate unique slug
    let baseSlug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'parlour';
    
    let slug = baseSlug;
    let counter = 1;
    while (await Parlour.findOne({ slug })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    const newParlour = await Parlour.create({
      slug,
      title: title.trim(),
      category: category || 'Literary Salon',
      desc: desc ? desc.trim() : 'A haven for quiet reflection and scholarly discussions.',
      longDesc: longDesc ? longDesc.trim() : desc,
      curator: curator || 'Curator Admin',
      curatorHandle: curatorHandle || 'admin_curator',
      curatorAvatar: curatorAvatar || '/images/eleanor-avatar.jpg',
      img: img || '/images/parlour-gothic.jpg',
      currentBook: currentBook || 'Curated Volume',
      currentBookAuthor: currentBookAuthor || 'Classical Author',
      currentBookCover:
        currentBookCover ||
        'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=300&auto=format&fit=crop&q=80',
      prompt: prompt || 'What questions does this text awaken in you?',
      meetingTime: meetingTime || 'Weekly Evenings at Dusk',
      ambiancePreset: ambiancePreset || 'rain',
      members: 1,
      activeNow: 1,
      membersList: [curatorHandle || 'admin_curator'],
      pastBooks: [],
    });

    auditEmitter.logEvent('parlour:created', newParlour);
    res.status(201).json(newParlour);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/parlours/:slug/join
// @desc    Toggle join/leave parlour
// @access  Public
router.post('/parlours/:slug/join', async (req, res, next) => {
  try {
    const slug = req.params.slug.toLowerCase();
    const { username = 'reader' } = req.body;

    const parlour = await Parlour.findOne({ slug });
    if (!parlour) {
      return res.status(404).json({ message: 'Parlour not found' });
    }

    const isMember = parlour.membersList.includes(username);

    if (isMember) {
      parlour.membersList = parlour.membersList.filter((m) => m !== username);
      parlour.members = Math.max(0, parlour.members - 1);
    } else {
      parlour.membersList.push(username);
      parlour.members += 1;
    }

    await parlour.save();

    auditEmitter.logEvent('parlour:joined', {
      slug,
      joined: !isMember,
      members: parlour.members,
      membersList: parlour.membersList,
      username,
    });

    res.status(200).json({
      joined: !isMember,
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

    if (parlourSlug && parlourSlug !== 'all') {
      query.parlourSlug = parlourSlug;
    }

    if (search) {
      query.$or = [
        { content: { $regex: search, $options: 'i' } },
        { quote: { $regex: search, $options: 'i' } },
        { author: { $regex: search, $options: 'i' } },
      ];
    }

    const sortObj = sort === 'popular' ? { likes: -1, createdAt: -1 } : { createdAt: -1 };

    const posts = await CommunityPost.find(query).sort(sortObj);
    res.status(200).json(posts);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/posts
// @desc    Inscribe a new reflection or discussion note
// @access  Public
router.post('/posts', async (req, res, next) => {
  try {
    const {
      parlourSlug = 'common-room',
      parlourTitle = 'From the Common Room',
      author,
      handle,
      avatar,
      tag,
      quote,
      quoteAuthor,
      quoteImg,
      content,
    } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({ message: 'Reflection content cannot be empty' });
    }

    const authorName = author && author.trim() ? author.trim() : 'Sanctuary Reader';
    const postHandle =
      handle || authorName.toLowerCase().replace(/\s+/g, '_') || 'reader';

    const newPost = await CommunityPost.create({
      parlourSlug,
      parlourTitle,
      author: authorName,
      handle: postHandle,
      avatar: avatar || '/images/eleanor-avatar.jpg',
      tag: tag || 'Reflection',
      quote: quote ? quote.trim() : null,
      quoteAuthor: quoteAuthor ? quoteAuthor.trim() : null,
      quoteImg: quoteImg || null,
      content: content.trim(),
      likes: 1,
      likedBy: [postHandle],
      bookmarkedBy: [],
      commentsList: [],
    });

    auditEmitter.logEvent('post:created', newPost);
    res.status(201).json(newPost);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/posts/:id/like
// @desc    Optimistic toggle like on a post
// @access  Public
router.post('/posts/:id/like', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { username = 'reader' } = req.body;

    const post = await CommunityPost.findById(id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const hasLiked = post.likedBy.includes(username);

    if (hasLiked) {
      post.likedBy = post.likedBy.filter((u) => u !== username);
      post.likes = Math.max(0, post.likes - 1);
    } else {
      post.likedBy.push(username);
      post.likes += 1;
    }

    await post.save();

    auditEmitter.logEvent('post:liked', {
      id: post.id,
      likes: post.likes,
      likedBy: post.likedBy,
    });

    res.status(200).json({
      id: post.id,
      likes: post.likes,
      liked: !hasLiked,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/posts/:id/bookmark
// @desc    Optimistic toggle bookmark on a post
// @access  Public
router.post('/posts/:id/bookmark', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { username = 'reader' } = req.body;

    const post = await CommunityPost.findById(id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const hasBookmarked = post.bookmarkedBy.includes(username);

    if (hasBookmarked) {
      post.bookmarkedBy = post.bookmarkedBy.filter((u) => u !== username);
    } else {
      post.bookmarkedBy.push(username);
    }

    await post.save();

    res.status(200).json({
      id: post.id,
      bookmarked: !hasBookmarked,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/posts/:id/comments
// @desc    Add comment / reply to a post or discussion note
// @access  Public
router.post('/posts/:id/comments', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { author, handle, avatar, text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ message: 'Comment text cannot be empty' });
    }

    const post = await CommunityPost.findById(id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const newComment = {
      author: author || 'Sanctuary Reader',
      handle: handle || 'reader',
      avatar: avatar || '/images/eleanor-avatar.jpg',
      text: text.trim(),
    };

    post.commentsList.push(newComment);
    await post.save();

    const added = post.commentsList[post.commentsList.length - 1];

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
    if (parlourSlug && parlourSlug !== 'all') {
      query.parlourSlug = parlourSlug;
    }
    if (search) {
      query.$or = [
        { bookTitle: { $regex: search, $options: 'i' } },
        { quote: { $regex: search, $options: 'i' } },
        { annotation: { $regex: search, $options: 'i' } },
        { author: { $regex: search, $options: 'i' } },
      ];
    }

    const items = await Marginalia.find(query).sort({ createdAt: -1 });
    res.json(items);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/marginalia
// @desc    Inscribe a new margin note on a classical volume
// @access  Public
router.post('/marginalia', async (req, res, next) => {
  try {
    const {
      bookTitle,
      bookAuthor,
      chapter,
      quote,
      annotation,
      author,
      authorHandle,
      authorAvatar,
      authorEmail,
      parlourSlug,
    } = req.body;

    if (!bookTitle || !quote || !annotation || !author) {
      return res.status(400).json({
        message: 'Book title, quote, annotation, and author name are required',
      });
    }

    const newMarginalia = await Marginalia.create({
      bookTitle: bookTitle.trim(),
      bookAuthor: (bookAuthor || 'Classical Canon').trim(),
      chapter: (chapter || 'Chapter I').trim(),
      quote: quote.trim(),
      annotation: annotation.trim(),
      author: author.trim(),
      authorHandle: (authorHandle || 'reader').trim(),
      authorAvatar: authorAvatar || '/images/eleanor-avatar.jpg',
      authorEmail: authorEmail || '',
      parlourSlug: parlourSlug || 'gothic',
      waxReactions: {
        profound: [],
        poetic: [],
        provocative: [],
      },
    });

    // Optionally award 15 XP to user for inscribing marginalia
    if (authorEmail) {
      await User.findOneAndUpdate(
        { email: authorEmail },
        { $inc: { sanctuaryXp: 15 } }
      ).catch(() => {});
    }

    auditEmitter.logEvent('marginalia:created', newMarginalia);
    res.status(201).json(newMarginalia);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/marginalia/:id/react
// @desc    Toggle a wax seal reaction (profound, poetic, provocative)
// @access  Public
router.post('/marginalia/:id/react', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reactionType, userIdentifier } = req.body;

    if (!['profound', 'poetic', 'provocative'].includes(reactionType)) {
      return res.status(400).json({ message: 'Invalid wax seal reaction type' });
    }

    const item = await Marginalia.findById(id);
    if (!item) {
      return res.status(404).json({ message: 'Marginalia entry not found' });
    }

    const userId = userIdentifier || 'reader';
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
// @access  Public
router.get('/letters', async (req, res, next) => {
  try {
    const { email } = req.query;
    let query = {};
    if (email) {
      query.$or = [{ recipientEmail: email }, { senderEmail: email }];
    }

    const letters = await LiteraryLetter.find(query).sort({ createdAt: -1 });
    res.json(letters);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/letters
// @desc    Dispatch a sealed wax letter to another reader
// @access  Public
router.post('/letters', async (req, res, next) => {
  try {
    const {
      senderName,
      senderHandle,
      senderAvatar,
      senderEmail,
      recipientName,
      recipientEmail,
      subject,
      body,
      waxSealColor,
      waxSealEmblem,
    } = req.body;

    if (!senderEmail || !recipientEmail || !body) {
      return res.status(400).json({ message: 'Sender email, recipient email, and letter body are required' });
    }

    const letter = await LiteraryLetter.create({
      senderName: senderName || 'Sanctuary Scribe',
      senderHandle: senderHandle || 'scribe',
      senderAvatar: senderAvatar || '/images/eleanor-avatar.jpg',
      senderEmail,
      recipientName: recipientName || 'Kindred Reader',
      recipientEmail,
      subject: subject || 'A Dispatched Inscription from Kindred Hands',
      body,
      waxSealColor: waxSealColor || '#7D2235',
      waxSealEmblem: waxSealEmblem || '❦',
      opened: false,
    });

    res.status(201).json(letter);
  } catch (error) {
    next(error);
  }
});

// @route   PATCH /community/letters/:id/open
// @desc    Break wax seal and read a letter
// @access  Public
router.patch('/letters/:id/open', async (req, res, next) => {
  try {
    const { id } = req.params;
    const letter = await LiteraryLetter.findById(id);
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
      debate = await SocraticDebate.create(initialDebates[0]);
    }
    res.json(debate);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/debate/vote
// @desc    Vote for Thesis or Antithesis
// @access  Public
router.post('/debate/vote', async (req, res, next) => {
  try {
    const { side, userIdentifier } = req.body;
    if (!['thesis', 'antithesis'].includes(side)) {
      return res.status(400).json({ message: 'Side must be thesis or antithesis' });
    }

    const debate = await SocraticDebate.findOne({ active: true }).sort({ createdAt: -1 });
    if (!debate) {
      return res.status(404).json({ message: 'No active debate found' });
    }

    const userId = userIdentifier || 'reader';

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
// @access  Public
router.post('/debate/argument', async (req, res, next) => {
  try {
    const { author, authorHandle, authorAvatar, stance, text } = req.body;
    if (!stance || !text || !text.trim()) {
      return res.status(400).json({ message: 'Stance and argument text are required' });
    }

    const debate = await SocraticDebate.findOne({ active: true }).sort({ createdAt: -1 });
    if (!debate) {
      return res.status(404).json({ message: 'No active debate found' });
    }

    const newArg = {
      author: author || 'Sanctuary Scribe',
      authorHandle: authorHandle || 'reader',
      authorAvatar: authorAvatar || '/images/eleanor-avatar.jpg',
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
router.get('/sprint/:parlourSlug', async (req, res, next) => {
  try {
    const { parlourSlug } = req.params;
    let sprint = await ReadingSprint.findOne({
      parlourSlug,
      status: 'active',
      expiresAt: { $gt: new Date() },
    });

    if (!sprint) {
      const parlour = await Parlour.findOne({ slug: parlourSlug }).lean();
      // Create fresh 25-min sprint
      sprint = await ReadingSprint.create({
        parlourSlug,
        parlourTitle: parlour?.title || `${parlourSlug.charAt(0).toUpperCase() + parlourSlug.slice(1)} Study`,
        hostName: parlour?.curator || 'Salon Host',
        hostAvatar: parlour?.curatorAvatar || '/images/eleanor-avatar.jpg',
        durationMinutes: 25,
        status: 'active',
        startedAt: new Date(),
        expiresAt: new Date(Date.now() + 25 * 60 * 1000),
        participants: [],
      });
    }

    res.json(sprint);
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/sprint/:parlourSlug/join
// @desc    Join an active reading sprint
// @access  Public
router.post('/sprint/:parlourSlug/join', async (req, res, next) => {
  try {
    const { parlourSlug } = req.params;
    const { name, avatar, email, currentBook } = req.body;

    const sprint = await ReadingSprint.findOne({
      parlourSlug,
      status: 'active',
      expiresAt: { $gt: new Date() },
    });

    if (!sprint) {
      return res.status(404).json({ message: 'No active sprint found in this parlour' });
    }

    const participantEmail = email || `${(name || 'reader').toLowerCase().replace(/\s+/g, '')}@pageturner.io`;
    const existingIndex = sprint.participants.findIndex((p) => p.email === participantEmail);

    if (existingIndex === -1) {
      sprint.participants.push({
        name: name || 'Sanctuary Reader',
        avatar: avatar || '/images/eleanor-avatar.jpg',
        email: participantEmail,
        currentBook: currentBook || 'Classical Volume',
        joinedAt: new Date(),
        completed: false,
      });
      await sprint.save();
    }

    auditEmitter.logEvent('sprint:joined', { parlourSlug, sprint });
    res.json({ success: true, sprint });
  } catch (error) {
    next(error);
  }
});

// @route   POST /community/sprint/:parlourSlug/complete
// @desc    Complete silent sprint and claim +50 Sanctuary XP in database
// @access  Public
router.post('/sprint/:parlourSlug/complete', async (req, res, next) => {
  try {
    const { parlourSlug } = req.params;
    const { email } = req.body;

    if (email) {
      const user = await User.findOne({ email });
      if (user) {
        user.sanctuaryXp = (user.sanctuaryXp || 1240) + 50;
        user.sanctuaryLevel = Math.floor(user.sanctuaryXp / 300) + 1;
        await user.save();
        return res.json({
          success: true,
          awardedXp: 50,
          totalXp: user.sanctuaryXp,
          level: user.sanctuaryLevel,
        });
      }
    }

    res.json({ success: true, awardedXp: 50, totalXp: 1290, level: 4 });
  } catch (error) {
    next(error);
  }
});

// ============================================================
// 5. PROGRESSION & DAILY INSPIRATION CLAIM
// ============================================================

// @route   POST /community/claim-daily-xp
// @desc    Claim daily salon inspiration (+25 XP)
// @access  Public
router.post('/claim-daily-xp', async (req, res, next) => {
  try {
    const { email } = req.body;
    let user = null;
    if (email) {
      user = await User.findOne({ email });
    }
    if (!user) {
      user = (await User.findOne({ email: 'admin@pageturner.io' })) || (await User.findOne({}));
    }

    if (user) {
      user.sanctuaryXp = (user.sanctuaryXp || 1240) + 25;
      user.sanctuaryLevel = Math.floor(user.sanctuaryXp / 300) + 1;
      user.dailyInspirationClaimedAt = new Date();
      await user.save();

      return res.json({
        success: true,
        sanctuaryXp: user.sanctuaryXp,
        sanctuaryLevel: user.sanctuaryLevel,
        claimedAt: user.dailyInspirationClaimedAt,
      });
    }

    res.json({ success: true, sanctuaryXp: 1265, sanctuaryLevel: 4 });
  } catch (error) {
    next(error);
  }
});

// @route   GET /community/user-progress/:email
// @desc    Get user progression & real reading telemetry from database
// @access  Public
router.get('/user-progress/:email', async (req, res, next) => {
  try {
    const { email } = req.params;
    const user = await User.findOne({ email }).select('username email avatar sanctuaryXp sanctuaryLevel badges dailyInspirationClaimedAt readingGoal savedShelf createdAt');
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

    if (scope === 'following' && req.headers.authorization?.startsWith('Bearer ')) {
      try {
        const jwt = (await import('jsonwebtoken')).default;
        const { JWT_SECRET } = await import('../config.js');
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
        // fallback to global if token invalid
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

    parlour.readingSchedule.push({
      weekLabel: weekLabel || `Week ${parlour.readingSchedule.length + 1}`,
      chapterRange: chapterRange || 'Next Chapter',
      targetDate: targetDate || 'This Sunday',
      discussionPrompt: discussionPrompt || 'Share your key reflection from this section.',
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

