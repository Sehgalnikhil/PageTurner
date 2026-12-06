import React, { useState, useContext, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/layout/Footer';
import {
  PiFeatherBold,
  PiPlusBold,
  PiHeartBold,
  PiHeartFill,
  PiChatCircleBold,
  PiBookmarkSimpleBold,
  PiBookmarkSimpleFill,
  PiShareNetworkBold,
  PiDotsThreeBold,
  PiMoonFill,
  PiPenNibBold,
  PiColumnsBold,
  PiCaretDownBold,
  PiHouseBold,
  PiUsersBold,
  PiHeadphonesBold,
  PiNotePencilBold,
  PiSparkleBold,
  PiXBold,
  PiClockBold,
  PiFlameBold,
  PiCloudRainBold,
  PiPaperPlaneRightBold,
  PiMagnifyingGlassBold,
  PiCheckBold,
  PiBookOpenBold,
  PiCameraBold,
  PiSquaresFourBold,
  PiListBulletsBold,
} from 'react-icons/pi';
import ChangeAvatarModal from '../components/common/ChangeAvatarModal';
import LiteraryLetterModal from '../components/common/LiteraryLetterModal';
import SocraticDebateLectern from '../components/common/SocraticDebateLectern';
import AmbientSoundboard from '../components/common/AmbientSoundboard';
import MarginaliaBoard from '../components/common/MarginaliaBoard';
import CommunityDiscoveryHeader from '../components/community/CommunityDiscoveryHeader';
import LiteraryMoodPills, { LITERARY_MOODS } from '../components/community/LiteraryMoodPills';
import ParlourDiscoverySections from '../components/community/ParlourDiscoverySections';
import ReflectionPostCard from '../components/community/ReflectionPostCard';
import PersonalReadingIdentityCard from '../components/community/PersonalReadingIdentityCard';
import { AuthContext } from '../context/AuthContext';
import { useSnackbar } from 'notistack';
import { communityService } from '../services/api';
import { CHAPTER_EXCERPTS } from '../data/bookExcerpts';
import { useLiveStream, runViewTransition } from '../utils/liveEvents';
import {
  playWaxSealCrack,
  playPaperUnwrap,
  playPageFlipSound,
  playBookSpineSlide,
  startAmbientSound,
  stopAmbientSound,
} from '../utils/soundEffects';

const formatTimeAgo = (dateStr) => {
  if (!dateStr) return 'Just now';
  const now = new Date();
  const past = new Date(dateStr);
  const diffMs = now - past;
  if (isNaN(diffMs) || diffMs < 60000) return 'Just now';
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
};

const Community = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useContext(AuthContext);
  const { enqueueSnackbar } = useSnackbar();

  const handleEnterParlour = (parlourId) => {
    playBookSpineSlide();
    navigate(`/community/parlour/${parlourId}`);
  };

  // Extraordinary Entrance Animation State ('sealed' | 'opening' | 'revealed')
  // ONLY triggers when user navigates to The Salon via the Navbar link
  const [entranceStage, setEntranceStage] = useState(() => {
    return location.state?.fromNavbar ? 'sealed' : 'revealed';
  });

  // Watch for Navbar navigation clicks (even if already on /community)
  useEffect(() => {
    if (location.state?.fromNavbar) {
      setEntranceStage('sealed');
      // Replace state in browser history so refreshing won't replay animation
      window.history.replaceState({}, document.title);
    }
  }, [location.state?.triggerTimestamp]);

  const handleOpenSalon = () => {
    if (entranceStage !== 'sealed') return;
    playWaxSealCrack();
    setEntranceStage('opening');
    setTimeout(() => {
      playPaperUnwrap();
    }, 220);
    setTimeout(() => {
      setEntranceStage('revealed');
    }, 1300);
  };

  const handleSkipEntrance = (e) => {
    if (e) e.stopPropagation();
    setEntranceStage('revealed');
  };

  // Automatically start the ceremonial door opening after 1.4s of majestic ambiance
  useEffect(() => {
    let timer = null;
    if (entranceStage === 'sealed') {
      timer = setTimeout(() => {
        handleOpenSalon();
      }, 1400);
    }
    return () => clearTimeout(timer);
  }, [entranceStage]);

  // Navigation Tab State
  const [activeTab, setActiveTab] = useState('feed'); // 'feed' | 'parlours' | 'rooms' | 'marginalia' | 'matches' | 'activity'
  const [feedLayout, setFeedLayout] = useState('masonry'); // 'masonry' | 'stream'
  const [globalSearch, setGlobalSearch] = useState('');
  const [selectedMood, setSelectedMood] = useState('All');
  const [activityFeed, setActivityFeed] = useState([]);
  const [activityScope, setActivityScope] = useState('global');

  // Live Database Stats & User Telemetry
  const [communityStats, setCommunityStats] = useState({
    totalReaders: 0,
    activeReaders: 1,
    totalBooks: 0,
    totalParlours: 0,
    totalPosts: 0,
    recentReaders: [],
  });
  const [userStats, setUserStats] = useState(null);
  const [loadingFeed, setLoadingFeed] = useState(true);

  const loadActivityFeed = (scope = activityScope) => {
    setActivityScope(scope);
    communityService
      .getActivityFeed(scope)
      .then((res) => setActivityFeed(Array.isArray(res.data) ? res.data : []))
      .catch(() => { });
  };
  const [sortOption, setSortOption] = useState('Recent');
  const [filterParlour, setFilterParlour] = useState('All Parlours');
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [parlourDropdownOpen, setParlourDropdownOpen] = useState(false);

  // Interactive Excerpt Reader & Passport Dossier State
  const [activeExcerptKey, setActiveExcerptKey] = useState(null);
  const [showPassportDossier, setShowPassportDossier] = useState(false);
  const [readingFontSize, setReadingFontSize] = useState('base');
  const [passportXP, setPassportXP] = useState(user?.sanctuaryXp ?? 0);
  const [claimedDailyXP, setClaimedDailyXP] = useState(false);

  // Literary Letter Dispatch State
  const [showLetterModal, setShowLetterModal] = useState(false);
  const [letterRecipient, setLetterRecipient] = useState(null);
  const [letterSubject, setLetterSubject] = useState('');

  const handleInitiateLetter = (reader, defaultSubj = '') => {
    playWaxSealCrack();
    setLetterRecipient(reader?.email || `${reader?.handle || 'reader'}@pageturner.io`);
    setLetterSubject(defaultSubj || `Affinity Inscription from ${readerName}`);
    setShowLetterModal(true);
  };

  // Parlours Tab Search and Category
  const [parlourCategory, setParlourCategory] = useState('All');
  const [parlourSearch, setParlourSearch] = useState('');

  // Modals & Compose State
  const [showCompose, setShowCompose] = useState(false);
  const [showDebatePanel, setShowDebatePanel] = useState(false);
  const [showCreateParlourModal, setShowCreateParlourModal] = useState(false);
  const [showChangeAvatarModal, setShowChangeAvatarModal] = useState(false);
  const [realReaders, setRealReaders] = useState([]);
  const [newReflectionText, setNewReflectionText] = useState('');
  const [newQuoteText, setNewQuoteText] = useState('');
  const [newQuoteAuthor, setNewQuoteAuthor] = useState('');
  const [selectedComposeParlour, setSelectedComposeParlour] = useState('The Gothic Study');

  // Create Parlour State
  const [newParlourTitle, setNewParlourTitle] = useState('');
  const [newParlourDesc, setNewParlourDesc] = useState('');
  const [newParlourCategory, setNewParlourCategory] = useState('Gothic & Victorian');

  // Silent Reading Room Timer
  const [readingTimerRunning, setReadingTimerRunning] = useState(false);
  const [readingSeconds, setReadingSeconds] = useState(1485);
  const [activeAmbiance, setActiveAmbiance] = useState('off');

  // Live Parlours & Feed Posts State (hydrated directly from MongoDB)
  const [parlours, setParlours] = useState([]);
  const [posts, setPosts] = useState([]);

  const [commentInputs, setCommentInputs] = useState({});

  const mapPostFromApi = (p, username, userHandle) => ({
    ...p,
    id: p.id || p._id,
    parlour: p.parlourTitle || p.parlourSlug || 'The Salon',
    time: formatTimeAgo(p.createdAt),
    liked: p.likedBy?.includes(userHandle) || p.likedBy?.includes(username) || false,
    bookmarked:
      p.bookmarkedBy?.includes(userHandle) || p.bookmarkedBy?.includes(username) || false,
    showComments: false,
    commentsCount: p.commentsList ? p.commentsList.length : 0,
    commentsList: (p.commentsList || []).map((c) => ({
      ...c,
      id: c.id || c._id,
      time: formatTimeAgo(c.createdAt),
    })),
  });

  // Live Database Synchronizer
  useEffect(() => {
    let isMounted = true;
    const username = user?.username || user?.name || '';
    const userHandle = username.toLowerCase().replace(/\s+/g, '_');

    setLoadingFeed(true);

    // Fetch live community aggregate stats
    communityService
      .getStats()
      .then((res) => {
        if (isMounted && res.data) {
          setCommunityStats(res.data);
        }
      })
      .catch(() => {});

    // Fetch authenticated user's real Sanctuary XP & telemetry
    if (user?.email) {
      communityService
        .getUserProgress(user.email)
        .then((res) => {
          if (!isMounted || !res.data) return;
          setUserStats(res.data);
          if (typeof res.data.sanctuaryXp === 'number') {
            setPassportXP(res.data.sanctuaryXp);
          }
          if (res.data.claimedToday) {
            setClaimedDailyXP(true);
          }
        })
        .catch(() => {});
    }

    // Fetch parlours from DB
    communityService
      .getParlours()
      .then((res) => {
        if (!isMounted || !Array.isArray(res.data)) return;
        const mappedParlours = res.data.map((p) => ({
          ...p,
          id: p.slug || p.id || p._id,
          joined:
            Boolean(username) &&
            (p.membersList?.includes(userHandle) || p.membersList?.includes(username)),
        }));
        setParlours(mappedParlours);
      })
      .catch((err) => console.warn('Could not load live parlours from DB:', err));

    // Fetch common room posts from DB
    communityService
      .getPosts({ parlourSlug: 'common-room' })
      .then((res) => {
        if (!isMounted) return;
        const raw = Array.isArray(res.data) ? res.data : [];
        setPosts(raw.map((p) => mapPostFromApi(p, username, userHandle)));
      })
      .catch((err) => console.warn('Could not load live posts from DB:', err))
      .finally(() => {
        if (isMounted) setLoadingFeed(false);
      });

    // Fetch real registered readers from MongoDB database
    communityService
      .getCommunityReaders()
      .then((res) => {
        if (!isMounted || !Array.isArray(res.data)) return;
        setRealReaders(res.data);
      })
      .catch((err) => console.warn('Could not load real readers from DB:', err));

    return () => {
      isMounted = false;
    };
  }, [user]);

  // Real-time SSE Live Stream for Salon Feed, Parlours, Likes, Comments & Presence
  const { activeReaders: liveActiveReaders } = useLiveStream({
    'post:created': (newPost) => {
      if (!newPost?._id && !newPost?.id) return;
      const username = user?.username || '';
      const userHandle = username.toLowerCase().replace(/\s+/g, '_');
      setPosts((prev) => {
        const id = newPost.id || newPost._id;
        if (prev.some((p) => (p.id || p._id) === id)) return prev;
        return [mapPostFromApi(newPost, username, userHandle), ...prev];
      });
    },
    'post:liked': (payload) => {
      if (!payload?.id) return;
      const username = user?.username || '';
      const userHandle = username.toLowerCase().replace(/\s+/g, '_');
      setPosts((prev) =>
        prev.map((p) =>
          (p.id || p._id) === payload.id
            ? {
                ...p,
                likes: payload.likes,
                liked:
                  Boolean(username) &&
                  (payload.likedBy?.includes(userHandle) || payload.likedBy?.includes(username)),
              }
            : p
        )
      );
    },
    'post:commented': (payload) => {
      if (!payload?.postId || !payload?.comment) return;
      setPosts((prev) =>
        prev.map((p) => {
          if ((p.id || p._id) !== payload.postId) return p;
          const cId = payload.comment.id || payload.comment._id;
          const exists = (p.commentsList || []).some((c) => (c.id || c._id) === cId);
          if (exists) return p;
          return {
            ...p,
            commentsCount: payload.commentsCount ?? (p.commentsCount || 0) + 1,
            commentsList: [
              ...(p.commentsList || []),
              {
                ...payload.comment,
                id: cId,
                time: formatTimeAgo(payload.comment.createdAt),
              },
            ],
          };
        })
      );
    },
    'post:deleted': (payload) => {
      if (!payload?.id) return;
      setPosts((prev) => prev.filter((p) => (p.id || p._id) !== payload.id));
    },
    'parlour:created': (p) => {
      if (!p?._id && !p?.slug) return;
      setParlours((prev) => {
        const slug = p.slug || p.id || p._id;
        if (prev.some((item) => (item.slug || item.id) === slug)) return prev;
        return [{ ...p, id: slug, joined: false }, ...prev];
      });
    },
    'parlour:joined': (payload) => {
      if (!payload?.slug) return;
      setParlours((prev) =>
        prev.map((p) =>
          (p.slug || p.id) === payload.slug
            ? { ...p, members: payload.members, membersList: payload.membersList }
            : p
        )
      );
    },
    'activity:created': (act) => {
      if (!act?._id) return;
      setActivityFeed((prev) => {
        if (prev.some((a) => a._id === act._id)) return prev;
        return [act, ...prev];
      });
    },
  });

  // Optimistic Toggle Join Parlour with MongoDB Synchronization
  const handleToggleJoin = async (id) => {
    playBookSpineSlide();
    const target = parlours.find((p) => p.id === id || p.slug === id || p._id === id);
    if (!target) return;
    const nextJoined = !target.joined;

    // Instant optimistic state update (0ms UI latency)
    setParlours((prev) =>
      prev.map((p) => {
        if (p.id === id || p.slug === id || p._id === id) {
          enqueueSnackbar(nextJoined ? `Entered ${p.title} 🕯️` : `Departed ${p.title}`, {
            variant: nextJoined ? 'success' : 'info',
          });
          return {
            ...p,
            joined: nextJoined,
            members: nextJoined ? (p.members || 0) + 1 : Math.max(0, (p.members || 0) - 1),
          };
        }
        return p;
      })
    );

    // Background sync to MongoDB
    try {
      const slug = target.slug || target.id;
      const username = user?.username || user?.name || 'Admin Demo';
      await communityService.toggleJoinParlour(slug, username);
    } catch (err) {
      console.error('Failed to sync parlour join status:', err);
      // Rollback on failure
      setParlours((prev) =>
        prev.map((p) => {
          if (p.id === id || p.slug === id || p._id === id) {
            return {
              ...p,
              joined: !nextJoined,
              members: !nextJoined ? (p.members || 0) + 1 : Math.max(0, (p.members || 0) - 1),
            };
          }
          return p;
        })
      );
      enqueueSnackbar('Could not sync parlour membership. Changes reverted.', { variant: 'error' });
    }
  };

  // Optimistic Like with MongoDB Synchronization
  const handleLike = async (id) => {
    playWaxSealCrack();
    const target = posts.find((p) => p.id === id || p._id === id);
    if (!target) return;
    const nextLiked = !target.liked;

    // Instant optimistic UI update
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id === id || p._id === id) {
          return {
            ...p,
            liked: nextLiked,
            likes: nextLiked ? (p.likes || 0) + 1 : Math.max(0, (p.likes || 0) - 1),
          };
        }
        return p;
      })
    );

    // Background MongoDB sync
    try {
      const username = user?.username || user?.name || 'Admin Demo';
      await communityService.toggleLikePost(target._id || target.id, username);
    } catch (err) {
      console.error('Failed to sync like:', err);
      // Rollback
      setPosts((prev) =>
        prev.map((p) => {
          if (p.id === id || p._id === id) {
            return {
              ...p,
              liked: !nextLiked,
              likes: !nextLiked ? (p.likes || 0) + 1 : Math.max(0, (p.likes || 0) - 1),
            };
          }
          return p;
        })
      );
    }
  };

  // Optimistic Bookmark with MongoDB Synchronization
  const handleBookmark = async (id) => {
    playPageFlipSound();
    const target = posts.find((p) => p.id === id || p._id === id);
    if (!target) return;
    const nextBookmarked = !target.bookmarked;

    setPosts((prev) =>
      prev.map((p) => {
        if (p.id === id || p._id === id) {
          enqueueSnackbar(
            nextBookmarked
              ? 'Saved reflection to your marginalia archive 📖'
              : 'Removed reflection from saved archive',
            { variant: 'info' }
          );
          return { ...p, bookmarked: nextBookmarked };
        }
        return p;
      })
    );

    try {
      const username = user?.username || user?.name || 'Admin Demo';
      await communityService.toggleBookmarkPost(target._id || target.id, username);
    } catch (err) {
      console.error('Failed to sync bookmark:', err);
      setPosts((prev) =>
        prev.map((p) => (p.id === id || p._id === id ? { ...p, bookmarked: !nextBookmarked } : p))
      );
    }
  };

  const handleDeletePost = async (postId) => {
    const prevPosts = posts;
    setPosts((prev) => prev.filter((p) => (p.id || p._id) !== postId));
    try {
      await communityService.deletePost(postId);
      enqueueSnackbar('Reflection removed from the Common Room', { variant: 'info' });
    } catch {
      setPosts(prevPosts);
      enqueueSnackbar('Could not delete reflection.', { variant: 'error' });
    }
  };

  const toggleComments = (postId) => {
    playPaperUnwrap();
    setPosts((prev) =>
      prev.map((p) => (p.id === postId || p._id === postId ? { ...p, showComments: !p.showComments } : p))
    );
  };

  // Optimistic Add Comment with MongoDB Synchronization
  const handleAddComment = async (postId, directText = null) => {
    const text = (directText !== null ? directText : commentInputs[postId])?.trim();
    if (!text) return;
    if (!user) {
      enqueueSnackbar('Please sign in to inscribe a response.', { variant: 'warning' });
      return;
    }

    playPageFlipSound();
    const authorName = user.username || user.name || 'Sanctuary Reader';
    const authorHandle = authorName.toLowerCase().replace(/\s+/g, '_');
    const tempCommentId = `c-${Date.now()}`;

    const newComment = {
      id: tempCommentId,
      _id: tempCommentId,
      author: authorName,
      handle: authorHandle,
      avatar: user.avatar || '/images/eleanor-avatar.jpg',
      text,
      time: 'Just now',
    };

    // Instant optimistic UI update
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id === postId || p._id === postId) {
          return {
            ...p,
            commentsCount: (p.commentsCount || 0) + 1,
            commentsList: [...(p.commentsList || []), newComment],
          };
        }
        return p;
      })
    );

    setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    enqueueSnackbar('Marginalia inscribed ✒️', { variant: 'success' });

    // Background sync to MongoDB
    try {
      const target = posts.find((p) => p.id === postId || p._id === postId);
      const postDocId = target?._id || target?.id || postId;
      const res = await communityService.addComment(postDocId, {
        author: authorName,
        handle: authorHandle,
        avatar: user.avatar || '/images/eleanor-avatar.jpg',
        text,
      });

      if (res.data?.comment) {
        setPosts((prev) =>
          prev.map((p) => {
            if (p.id === postId || p._id === postId) {
              return {
                ...p,
                commentsList: p.commentsList.map((c) =>
                  c.id === tempCommentId
                    ? {
                      ...c,
                      id: res.data.comment.id || res.data.comment._id,
                      _id: res.data.comment._id,
                    }
                    : c
                ),
              };
            }
            return p;
          })
        );
      }
    } catch (err) {
      console.error('Failed to post comment to database:', err);
      // Rollback comment on error
      setPosts((prev) =>
        prev.map((p) => {
          if (p.id === postId || p._id === postId) {
            return {
              ...p,
              commentsCount: Math.max(0, (p.commentsCount || 0) - 1),
              commentsList: (p.commentsList || []).filter((c) => c.id !== tempCommentId),
            };
          }
          return p;
        })
      );
      enqueueSnackbar('Could not save marginalia note. Please retry.', { variant: 'error' });
    }
  };

  // Optimistic Publish Reflection with MongoDB Persistence
  const handlePublishReflection = async (e) => {
    e.preventDefault();
    if (!newReflectionText.trim()) return;
    if (!user) {
      enqueueSnackbar('Please sign in to share a reflection.', { variant: 'warning' });
      return;
    }

    playWaxSealCrack();
    const authorName = user.username || user.name || 'Sanctuary Reader';
    const authorHandle = authorName.toLowerCase().replace(/\s+/g, '_');
    const tempPostId = `post-${Date.now()}`;

    const newPost = {
      id: tempPostId,
      _id: tempPostId,
      author: authorName,
      handle: authorHandle,
      avatar: user.avatar || '/images/eleanor-avatar.jpg',
      time: 'Just now',
      parlour: selectedComposeParlour,
      parlourTitle: selectedComposeParlour,
      parlourSlug: 'common-room',
      quote: newQuoteText.trim() ? `“${newQuoteText.trim()}”` : null,
      quoteAuthor: newQuoteAuthor.trim() || null,
      quoteImg: newQuoteText.trim() ? '/images/dorian-open-book-spread.jpg' : null,
      content: newReflectionText.trim(),
      likes: 1,
      commentsCount: 0,
      liked: true,
      bookmarked: false,
      showComments: false,
      commentsList: [],
    };

    // Instant optimistic update
    setPosts([newPost, ...posts]);
    setNewReflectionText('');
    setNewQuoteText('');
    setNewQuoteAuthor('');
    setShowCompose(false);
    enqueueSnackbar('Reflection inscribed to the Common Room ✒️', { variant: 'success' });

    // Background DB persistence
    try {
      const res = await communityService.createPost({
        parlourSlug: 'common-room',
        parlourTitle: selectedComposeParlour,
        author: authorName,
        handle: authorHandle,
        avatar: user.avatar || '/images/eleanor-avatar.jpg',
        tag: 'Community Reflection',
        quote: newPost.quote,
        quoteAuthor: newPost.quoteAuthor,
        quoteImg: newPost.quoteImg,
        content: newPost.content,
      });

      if (res.data) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === tempPostId
              ? {
                ...p,
                id: res.data.id || res.data._id,
                _id: res.data._id,
                liked: true,
              }
              : p
          )
        );
      }
    } catch (err) {
      console.error('Failed to persist reflection to database:', err);
      enqueueSnackbar('Note: Reflection saved locally.', {
        variant: 'warning',
      });
    }
  };

  // Optimistic Create Parlour with MongoDB Persistence
  const handleCreateParlour = async (e) => {
    e.preventDefault();
    if (!newParlourTitle.trim()) return;
    if (!user) {
      enqueueSnackbar('Please sign in to establish a parlour.', { variant: 'warning' });
      return;
    }

    playWaxSealCrack();
    const authorName = user.username || user.name || 'Sanctuary Curator';
    const authorHandle = authorName.toLowerCase().replace(/\s+/g, '_');
    const tempParlourId = `parlour-${Date.now()}`;
    const generatedSlug = newParlourTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const newParlour = {
      id: generatedSlug || tempParlourId,
      _id: tempParlourId,
      slug: generatedSlug,
      title: newParlourTitle.trim(),
      category: newParlourCategory,
      desc: newParlourDesc.trim() || 'A new literary parlour for kindred minds.',
      longDesc: newParlourDesc.trim() || 'A sanctuary for close reading and deep textual reflection.',
      curator: authorName,
      curatorHandle: authorHandle,
      curatorAvatar: user.avatar || '/images/eleanor-avatar.jpg',
      members: 1,
      activeNow: 1,
      joined: true,
      img: '/images/parlour-midnight.jpg',
      currentBook: 'Selected Canonical Volume',
      currentBookAuthor: 'Guild Curator',
      currentBookCover: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=200&auto=format&fit=crop&q=80',
      prompt: 'Opening session inquiry awaiting participant discourse.',
    };

    setParlours([newParlour, ...parlours]);
    setNewParlourTitle('');
    setNewParlourDesc('');
    setShowCreateParlourModal(false);
    enqueueSnackbar(`Literary Parlour "${newParlour.title}" established! 🕯️`, {
      variant: 'success',
    });

    try {
      const res = await communityService.createParlour({
        title: newParlour.title,
        category: newParlour.category,
        desc: newParlour.desc,
        longDesc: newParlour.longDesc,
        curator: newParlour.curator,
        curatorHandle: newParlour.curatorHandle,
        curatorAvatar: newParlour.curatorAvatar,
        img: newParlour.img,
        currentBook: newParlour.currentBook,
        currentBookAuthor: newParlour.currentBookAuthor,
        currentBookCover: newParlour.currentBookCover,
        prompt: newParlour.prompt,
      });

      if (res.data) {
        setParlours((prev) =>
          prev.map((p) =>
            p.id === tempParlourId || p.id === generatedSlug
              ? {
                ...p,
                id: res.data.slug || res.data.id || res.data._id,
                _id: res.data._id,
                slug: res.data.slug,
              }
              : p
          )
        );
      }
    } catch (err) {
      console.error('Failed to persist parlour to database:', err);
      enqueueSnackbar('Note: Parlour created locally.', {
        variant: 'warning',
      });
    }
  };

  const handleToggleAmbiance = (type) => {
    if (activeAmbiance === type) {
      stopAmbientSound();
      setActiveAmbiance('off');
      enqueueSnackbar('Ambiance silenced 🔇', { variant: 'info' });
    } else {
      startAmbientSound(type);
      setActiveAmbiance(type);
      enqueueSnackbar(
        type === 'rain'
          ? 'Listening to rain against cathedral window 🌧️'
          : 'Hearth fire crackling in the salon 🕯️',
        { variant: 'info' }
      );
    }
  };

  const handleWaxSealClick = () => {
    playWaxSealCrack();
    enqueueSnackbar('“A book is a dream you hold in your hands.” — Neil Gaiman', {
      variant: 'info',
    });
  };

  const readerName = user?.username || 'Sanctuary Guest';
  const userAvatar = user?.avatar || '/images/eleanor-avatar.jpg';

  const displayedMatches = realReaders.filter(
    (r) =>
      r.username?.toLowerCase() !== readerName?.toLowerCase() &&
      (!user?.email || r.email?.toLowerCase() !== user.email.toLowerCase())
  );

  // Filtered posts for feed with search, mood & parlour filters
  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      if (filterParlour !== 'All Parlours' && p.parlour !== filterParlour && p.parlourTitle !== filterParlour) {
        return false;
      }
      if (globalSearch.trim()) {
        const q = globalSearch.toLowerCase();
        const hit =
          p.content?.toLowerCase().includes(q) ||
          p.author?.toLowerCase().includes(q) ||
          p.quote?.toLowerCase().includes(q) ||
          p.parlour?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (selectedMood !== 'All') {
        const moodObj = LITERARY_MOODS.find((m) => m.id === selectedMood);
        const cats = moodObj?.matchCategories || [];
        if (cats.length > 0) {
          const hit = cats.some((c) => {
            const cl = c.toLowerCase();
            return (
              p.parlour?.toLowerCase().includes(cl) ||
              p.content?.toLowerCase().includes(cl) ||
              p.quote?.toLowerCase().includes(cl)
            );
          });
          if (!hit) return false;
        }
      }
      if (sortOption === 'Saved' && !p.bookmarked) return false;
      return true;
    });
  }, [posts, filterParlour, globalSearch, selectedMood, sortOption]);

  const sortedPosts = useMemo(() => {
    return [...filteredPosts].sort((a, b) => {
      if (sortOption === 'Top Reflections') return (b.likes || 0) - (a.likes || 0);
      if (sortOption === 'Most Discussed') return (b.commentsCount || 0) - (a.commentsCount || 0);
      return 0;
    });
  }, [filteredPosts, sortOption]);

  // Filtered parlours for Literary Parlours tab
  const filteredParloursList = parlours.filter((p) => {
    const matchesCat = parlourCategory === 'All' || p.category === parlourCategory;
    const matchesSearch =
      !parlourSearch.trim() ||
      p.title.toLowerCase().includes(parlourSearch.toLowerCase()) ||
      p.desc.toLowerCase().includes(parlourSearch.toLowerCase()) ||
      p.currentBook.toLowerCase().includes(parlourSearch.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const joinedParlours = parlours.filter((p) => p.joined);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6EE] text-[#30231F] selection:bg-[#8F1738]/20 font-sans">
      {/* ============================================================
          CINEMATIC OPENING CEREMONY (ANTIQUE 3D FOLIO DOORS & WAX SEAL)
          ============================================================ */}
      {entranceStage !== 'revealed' && (
        <div
          className={`fixed inset-0 z-[100] perspective-salon flex items-center justify-center overflow-hidden bg-[#0A0706] ${entranceStage === 'opening' ? 'animate-entrance-backdrop pointer-events-none' : ''
            }`}
        >
          {/* Ambient Candle Dust Particles drifting in the dark */}
          <div className="absolute inset-0 pointer-events-none opacity-40">
            <div className="absolute top-1/4 left-1/3 w-1.5 h-1.5 rounded-full bg-[#E0A96D] animate-dust-drift filter blur-[0.5px]" />
            <div className="absolute top-3/4 left-2/3 w-2 h-2 rounded-full bg-[#E0A96D] animate-dust-drift filter blur-[1px] [animation-delay:1.5s]" />
            <div className="absolute top-1/2 left-1/5 w-1 h-1 rounded-full bg-[#E0A96D] animate-dust-drift filter blur-[0.5px] [animation-delay:3s]" />
          </div>

          {/* Center Splitting Golden Light Ray Burst during Opening */}
          {entranceStage === 'opening' && (
            <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
              <div className="w-12 sm:w-28 h-full bg-gradient-to-r from-transparent via-[#FAD089]/60 to-transparent animate-light-rays filter blur-xl" />
              <div className="absolute w-[340px] h-[340px] rounded-full bg-[#F39C12]/40 animate-light-rays filter blur-3xl" />
            </div>
          )}

          {/* Fast Skip Pill (Top Right) */}
          <button
            type="button"
            onClick={handleSkipEntrance}
            className="absolute top-6 right-6 z-50 text-xs text-[#D8C7B0]/80 hover:text-[#FAF4E8] bg-black/60 hover:bg-black/90 px-4 py-1.5 rounded-full border border-[#C6A16B]/40 backdrop-blur-md transition-all cute-press cursor-pointer flex items-center gap-1.5 shadow-xl"
          >
            <span>Fast Enter</span>
            <PiXBold className="text-[10px]" />
          </button>

          {/* HORIZONTAL CRIMSON & GOLD RIBBON SASH (Across the seam) */}
          <div className="absolute top-1/2 left-0 right-0 -translate-y-1/2 h-14 z-20 pointer-events-none flex items-center justify-center">
            <div className="w-full h-10 bg-gradient-to-r from-transparent via-[#701828]/95 to-transparent border-y border-[#D4AF37]/50 shadow-[0_4px_25px_rgba(0,0,0,0.8)]" />
          </div>

          {/* LEFT GOTHIC FOLIO DOOR */}
          <div
            onClick={handleOpenSalon}
            className={`door-panel absolute top-0 left-0 w-1/2 h-full cursor-pointer select-none border-r-2 border-[#C6A16B]/50 bg-gradient-to-r from-[#120B07] via-[#1E130B] to-[#160E08] shadow-[inset_-25px_0_50px_rgba(0,0,0,0.92)] flex flex-col justify-between p-6 sm:p-12 ${entranceStage === 'opening' ? 'animate-folio-left' : ''
              }`}
          >
            {/* Ambient Candle Halo for Left Sconce */}
            <div className="absolute top-1/3 left-1/4 w-72 h-72 rounded-full bg-[#F39C12]/12 filter blur-3xl pointer-events-none" />

            {/* Gothic Arch Inner Wood Frame Molding */}
            <div className="absolute inset-4 sm:inset-8 border border-[#C6A16B]/25 rounded-l-2xl pointer-events-none" />
            <div className="absolute inset-6 sm:inset-12 border border-[#8C6D3F]/15 rounded-l-xl pointer-events-none" />

            {/* Antique Brass Corner Plates */}
            <div className="w-16 h-16 border-t-2 border-l-2 border-[#C6A16B]/60 rounded-tl-xl relative z-10">
              <div className="absolute top-1.5 left-1.5 w-2.5 h-2.5 rounded-full bg-[#C6A16B]/80 shadow-sm" />
            </div>

            {/* Left Door Mounted Candle Sconce */}
            <div className="absolute top-1/3 right-8 sm:right-16 flex flex-col items-center z-10">
              <div className="w-4 h-7 rounded-full bg-gradient-to-t from-[#D35400] via-[#F39C12] to-[#FFF9E6] filter drop-shadow-[0_0_16px_#F39C12] animate-candle-flame" />
              <div className="w-3 h-14 bg-gradient-to-b from-[#F5E6CC] to-[#D0BE9C] rounded-t-sm shadow-md border-t border-[#FFF]" />
              <div className="w-9 h-2.5 bg-[#8C6D3F] rounded-full shadow-lg mt-[-2px] border-b border-[#523C1B]" />
              <div className="w-2.5 h-8 bg-gradient-to-b from-[#634C2B] to-[#362612] rounded-b-sm" />
            </div>

            {/* Inset Gothic Latin Plaque (Placed high away from the seal) */}
            <div className="relative z-10 self-start max-w-xs mt-6 pl-2 sm:pl-4 opacity-60">
              <div className="font-serif italic text-base sm:text-xl text-[#E8D4B8] tracking-widest flex items-center gap-2">
                <span>❧</span>
                <span>Silentium et Sapientia</span>
              </div>
              <div className="font-mono text-[9px] sm:text-[11px] text-[#A89886] tracking-widest uppercase mt-1 pl-4">
                Libri Sunt Amici Vitae
              </div>
            </div>

            {/* Antique Brass Corner Plate (Bottom-Left) */}
            <div className="w-16 h-16 border-b-2 border-l-2 border-[#C6A16B]/60 rounded-bl-xl relative z-10">
              <div className="absolute bottom-1.5 left-1.5 w-2.5 h-2.5 rounded-full bg-[#C6A16B]/80 shadow-sm" />
            </div>
          </div>

          {/* RIGHT GOTHIC FOLIO DOOR */}
          <div
            onClick={handleOpenSalon}
            className={`door-panel absolute top-0 right-0 w-1/2 h-full cursor-pointer select-none border-l-2 border-[#C6A16B]/50 bg-gradient-to-l from-[#120B07] via-[#1E130B] to-[#160E08] shadow-[inset_25px_0_50px_rgba(0,0,0,0.92)] flex flex-col justify-between p-6 sm:p-12 ${entranceStage === 'opening' ? 'animate-folio-right' : ''
              }`}
          >
            {/* Ambient Candle Halo for Right Sconce */}
            <div className="absolute top-1/3 right-1/4 w-72 h-72 rounded-full bg-[#F39C12]/12 filter blur-3xl pointer-events-none" />

            {/* Gothic Arch Inner Wood Frame Molding */}
            <div className="absolute inset-4 sm:inset-8 border border-[#C6A16B]/25 rounded-r-2xl pointer-events-none" />
            <div className="absolute inset-6 sm:inset-12 border border-[#8C6D3F]/15 rounded-r-xl pointer-events-none" />

            {/* Antique Brass Corner Plates */}
            <div className="self-end w-16 h-16 border-t-2 border-r-2 border-[#C6A16B]/60 rounded-tr-xl relative z-10">
              <div className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#C6A16B]/80 shadow-sm" />
            </div>

            {/* Right Door Mounted Candle Sconce */}
            <div className="absolute top-1/3 left-8 sm:left-16 flex flex-col items-center z-10">
              <div className="w-4 h-7 rounded-full bg-gradient-to-t from-[#D35400] via-[#F39C12] to-[#FFF9E6] filter drop-shadow-[0_0_16px_#F39C12] animate-candle-flame [animation-delay:0.4s]" />
              <div className="w-3 h-14 bg-gradient-to-b from-[#F5E6CC] to-[#D0BE9C] rounded-t-sm shadow-md border-t border-[#FFF]" />
              <div className="w-9 h-2.5 bg-[#8C6D3F] rounded-full shadow-lg mt-[-2px] border-b border-[#523C1B]" />
              <div className="w-2.5 h-8 bg-gradient-to-b from-[#634C2B] to-[#362612] rounded-b-sm" />
            </div>

            {/* Inset Gothic Latin Plaque (Placed high away from the seal) */}
            <div className="relative z-10 self-end max-w-xs mt-6 pr-2 sm:pr-4 text-right opacity-60">
              <div className="font-serif italic text-base sm:text-xl text-[#E8D4B8] tracking-widest flex items-center justify-end gap-2">
                <span>Sanctuarium Litterarum</span>
                <span>☙</span>
              </div>
              <div className="font-mono text-[9px] sm:text-[11px] text-[#A89886] tracking-widest uppercase mt-1 pr-4">
                Est. MDCCCLXXXIV
              </div>
            </div>

            {/* Antique Brass Corner Plate (Bottom-Right) */}
            <div className="self-end w-16 h-16 border-b-2 border-r-2 border-[#C6A16B]/60 rounded-br-xl relative z-10">
              <div className="absolute bottom-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#C6A16B]/80 shadow-sm" />
            </div>
          </div>

          {/* ELEGANT TOP CALLIGRAPHIC HEADER (Positioned high above seal, zero overlap) */}
          <div className="absolute top-10 sm:top-14 left-0 right-0 z-40 text-center pointer-events-none select-none px-4">
            <div className="font-serif text-[#C6A16B] text-xs sm:text-sm tracking-[0.3em] uppercase opacity-85 flex items-center justify-center gap-3">
              <span>❦</span>
              <span>Archivum Litterarum</span>
              <span>❦</span>
            </div>
            <h1 className="font-serif italic text-3xl sm:text-5xl text-[#FDF6EA] tracking-wide mt-2 drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)]">
              The Readers’ Salon
            </h1>
            <p className="font-serif italic text-xs sm:text-base text-[#D4AF37] mt-1 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] max-w-md mx-auto">
              A private literary haven for kindred minds & fine bindings
            </p>
          </div>

          {/* CENTERPIECE MONOGRAM WAX SEAL & INVITATION TRIGGER */}
          <div
            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center justify-center text-center cursor-pointer ${entranceStage === 'opening' ? 'animate-seal-break pointer-events-none' : ''
              }`}
            onClick={handleOpenSalon}
          >
            {/* Glowing Candle Halo */}
            <div className="absolute w-56 h-56 rounded-full bg-[#F39C12]/20 filter blur-3xl animate-candle-glow pointer-events-none" />

            {/* Hanging Satin Ribbon Tails */}
            <div className="absolute top-16 flex items-start gap-3 pointer-events-none">
              <div className="w-5 h-20 bg-gradient-to-b from-[#8D263B] to-[#58101E] border-x border-[#D4AF37]/40 shadow-lg transform -rotate-6 [clip-path:polygon(0_0,100%_0,100%_100%,50%_80%,0_100%)]" />
              <div className="w-5 h-24 bg-gradient-to-b from-[#8D263B] to-[#58101E] border-x border-[#D4AF37]/40 shadow-lg transform rotate-6 [clip-path:polygon(0_0,100%_0,100%_100%,50%_80%,0_100%)]" />
            </div>

            {/* Large Intricate Crimson Wax Seal Medallion */}
            <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-gradient-to-br from-[#9B2C42] via-[#751B2E] to-[#4A101C] shadow-[0_16px_50px_rgba(0,0,0,0.95),0_0_30px_rgba(155,44,66,0.6)] border-4 border-[#C6A16B] flex items-center justify-center cute-press transform hover:scale-105 transition-transform duration-300 overflow-hidden">
              {/* Outer Scalloped Wax Ring */}
              <div className="absolute inset-1.5 rounded-full border border-dashed border-[#F3E5C8]/50 pointer-events-none z-10" />
              <div className="absolute inset-3 rounded-full border border-[#D4AF37]/40 pointer-events-none z-10" />

              {/* Embossed Open Book, Lantern & Cup Illustrated Emblem */}
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-[#F7EFE4] flex items-center justify-center shadow-inner">
                <img
                  src="/images/pageturner-emblem.png"
                  alt="PageTurner Seal"
                  className="w-full h-full object-cover mix-blend-multiply"
                />
              </div>
            </div>

            {/* Bottom Ceremony Prompt (Positioned safely below seal) */}
            <div className="mt-14 text-center">
              <div className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-black/75 border border-[#C6A16B]/60 text-[#FAF4E8] text-xs sm:text-sm font-medium backdrop-blur-md cute-press shadow-[0_4px_20px_rgba(0,0,0,0.8)] animate-pulse">
                <span className="w-2 h-2 rounded-full bg-[#E0A96D] animate-ping" />
                <span>Doors Parting... Tap to Enter Instantly</span>
                <span className="text-sm">🕯️</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <Navbar />

      <main className="flex-1 w-full max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">

        {/* ============================================================
            1. FABLE-INSPIRED DISCOVERY HEADER
            ============================================================ */}
        <CommunityDiscoveryHeader
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
          onOpenCompose={() => {
            playPaperUnwrap();
            setShowCompose((prev) => !prev);
          }}
          onOpenCreateParlour={() => {
            playBookSpineSlide();
            setShowCreateParlourModal(true);
          }}
          onOpenLetters={() => {
            playWaxSealCrack();
            setShowLetterModal(true);
          }}
          activeReadersCount={liveActiveReaders || communityStats.activeReaders || 1}
          totalReadersCount={communityStats.totalReaders || realReaders.length}
        />

        {/* ============================================================
            2. SALON NAVIGATION RIBBON (Single Clean Row)
            ============================================================ */}
        <nav className="anim-cascade-in mb-4 rounded-2xl bg-[#FFFDF9]/95 backdrop-blur-md border border-[#E5D7C2] px-3 sm:px-4 py-2 flex items-center justify-between gap-3 shadow-[0_4px_18px_rgba(48,35,31,0.04)]">
          <div className="flex items-center gap-1 text-xs font-medium overflow-x-auto scrollbar-none min-w-0">
            {[
              { id: 'feed', label: 'Feed', icon: PiHouseBold },
              { id: 'parlours', label: 'Parlours', icon: PiUsersBold },
              { id: 'rooms', label: 'Rooms', icon: PiHeadphonesBold },
              { id: 'marginalia', label: 'Marginalia', icon: PiNotePencilBold },
              { id: 'matches', label: 'Matches', icon: PiSparkleBold },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playPageFlipSound();
                    setActiveTab(tab.id);
                  }}
                  className={`h-8 px-3 rounded-full flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
                    activeTab === tab.id
                      ? 'bg-[#8F1738] text-[#FAF6EE] shadow-xs font-semibold'
                      : 'text-[#5C4A42] hover:text-[#8F1738] hover:bg-[#F3EBDD]/70'
                  }`}
                >
                  <Icon className="text-xs" />
                  <span>{tab.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                playPageFlipSound();
                setActiveTab('activity');
                loadActivityFeed(activityScope);
              }}
              className={`h-8 px-3 rounded-full flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
                activeTab === 'activity'
                  ? 'bg-[#8F1738] text-[#FAF6EE] shadow-xs font-semibold'
                  : 'text-[#5C4A42] hover:text-[#8F1738] hover:bg-[#F3EBDD]/70'
              }`}
            >
              <PiFlameBold className="text-xs" />
              <span>Activity</span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => navigate('/lists')}
              className="hidden sm:inline-flex h-8 px-3 rounded-full items-center gap-1.5 text-xs font-medium text-[#5C4A42] hover:text-[#8F1738] hover:bg-[#F3EBDD]/70 transition-colors cursor-pointer whitespace-nowrap"
            >
              <PiBookOpenBold className="text-xs" />
              <span>Lists</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/wrapped')}
              className="h-8 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-[#8F1738] bg-[#F8E2DF] hover:bg-[#F8E2DF]/80 border border-[#8F1738]/20 transition-all cursor-pointer whitespace-nowrap"
            >
              <PiSparkleBold className="text-xs" />
              <span>Wrapped</span>
            </button>

            <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-[#E5D7C2] text-xs whitespace-nowrap">
              <div className="flex -space-x-2 overflow-hidden items-center">
                {(communityStats.recentReaders?.length > 0
                  ? communityStats.recentReaders.slice(0, 3)
                  : [{ username: readerName, avatar: userAvatar }]
                ).map((r, i) => (
                  <img
                    key={r.username || i}
                    className="inline-block h-6 w-6 rounded-full ring-2 ring-[#FFFCF6] object-cover"
                    src={r.avatar || '/images/eleanor-avatar.jpg'}
                    alt={r.username}
                    title={r.username}
                  />
                ))}
              </div>
              <span className="text-[#7B695F] font-mono text-[11px] font-medium">
                {communityStats.totalReaders || realReaders.length}
              </span>
            </div>
          </div>
        </nav>

        {/* ============================================================
            3. LITERARY MOOD FILTER STRIP (Only on Feed / Parlours)
            ============================================================ */}
        {(activeTab === 'feed' || activeTab === 'parlours') && (
          <div className="mb-5">
            <LiteraryMoodPills
              selectedMood={selectedMood}
              onSelectMood={(m) => {
                playPageFlipSound();
                setSelectedMood(m);
              }}
            />
          </div>
        )}

        {/* ============================================================
            CREATE PARLOUR MODAL (INTERACTIVE)
            ============================================================ */}
        {showCreateParlourModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="relative w-full max-w-lg bg-[#FAF4EA] rounded-2xl border-2 border-[#D8C7B0] p-6 shadow-2xl text-left animate-drawer-spring">
              <button
                type="button"
                onClick={() => setShowCreateParlourModal(false)}
                className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-black/5 text-[#7A6A5E] cursor-pointer"
              >
                <PiXBold className="text-base" />
              </button>

              <h3 className="font-serif text-xl font-bold text-[#2F2620] mb-1 flex items-center gap-2">
                <PiUsersBold className="text-[#7D2235]" />
                <span>Establish a Literary Parlour</span>
              </h3>
              <p className="text-xs text-[#7A6A5E] mb-4">
                Found an intimate circle dedicated to an author, era, philosophical inquiry, or reading discipline.
              </p>

              <form onSubmit={handleCreateParlour} className="space-y-4">
                <div>
                  <label className="block text-xs font-serif font-bold text-[#2F2620] mb-1">
                    Parlour Name
                  </label>
                  <input
                    type="text"
                    value={newParlourTitle}
                    onChange={(e) => setNewParlourTitle(e.target.value)}
                    placeholder="e.g. The Dostoevsky Circle"
                    className="w-full p-2.5 rounded-xl border border-[#D9CDB8] bg-[#FFFDF9] text-xs sm:text-sm text-[#2F2620] focus:outline-none focus:border-[#7D2235]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-serif font-bold text-[#2F2620] mb-1">
                    Literary Movement / Category
                  </label>
                  <select
                    value={newParlourCategory}
                    onChange={(e) => setNewParlourCategory(e.target.value)}
                    className="w-full p-2 rounded-xl border border-[#D9CDB8] bg-[#FFFDF9] text-xs text-[#2F2620] focus:outline-none focus:border-[#7D2235]"
                  >
                    <option value="Gothic & Victorian">Gothic & Victorian</option>
                    <option value="Nocturnal Philosophy">Nocturnal Philosophy</option>
                    <option value="Slow Reading">Slow Reading</option>
                    <option value="Romantic Poetry">Romantic Poetry</option>
                    <option value="Russian Classics">Russian Classics</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-serif font-bold text-[#2F2620] mb-1">
                    Sanctuary Description & Vibe
                  </label>
                  <textarea
                    rows="3"
                    value={newParlourDesc}
                    onChange={(e) => setNewParlourDesc(e.target.value)}
                    placeholder="e.g. Delving into Russian existentialism, psychological torment, and the search for redemption..."
                    className="w-full p-2.5 rounded-xl border border-[#D9CDB8] bg-[#FFFDF9] text-xs text-[#2F2620] focus:outline-none focus:border-[#7D2235]"
                    required
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateParlourModal(false)}
                    className="px-4 py-2 text-xs text-[#7A6A5E] hover:text-[#2F2620]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-full bg-[#7D2235] hover:bg-[#92283F] text-white text-xs font-semibold shadow-md cute-press cursor-pointer flex items-center gap-1.5"
                  >
                    <PiPlusBold className="text-xs" />
                    <span>Open Parlour to Kindred Minds</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================
            SHARE A REFLECTION COMPOSER (EXPANDABLE)
            ============================================================ */}
        {showCompose && (
          <div className="mb-6 p-6 rounded-2xl bg-[#FAF5EB] border-2 border-[#7D2235]/30 shadow-lg text-left animate-drawer-spring">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-serif text-lg font-bold text-[#2F2620] flex items-center gap-2">
                <PiFeatherBold className="text-[#7D2235]" />
                <span>Inscribe a Reflection to the Common Room</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="p-1 rounded-full hover:bg-black/5 text-[#7A6A5E]"
              >
                <PiXBold className="text-sm" />
              </button>
            </div>

            <form onSubmit={handlePublishReflection} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={newQuoteText}
                  onChange={(e) => setNewQuoteText(e.target.value)}
                  placeholder="Quotation / passage (e.g. “To define is to limit...”)"
                  className="sm:col-span-2 w-full p-2.5 rounded-xl border border-[#D9CDB8] bg-[#FFFDF9] text-xs font-serif italic text-[#2F2620] focus:outline-none focus:border-[#7D2235]"
                />
                <input
                  type="text"
                  value={newQuoteAuthor}
                  onChange={(e) => setNewQuoteAuthor(e.target.value)}
                  placeholder="Author (e.g. Oscar Wilde)"
                  className="w-full p-2.5 rounded-xl border border-[#D9CDB8] bg-[#FFFDF9] text-xs text-[#2F2620] focus:outline-none focus:border-[#7D2235]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#76675B] mb-1">
                  Post to Literary Parlour:
                </label>
                <select
                  value={selectedComposeParlour}
                  onChange={(e) => setSelectedComposeParlour(e.target.value)}
                  className="w-full p-2 rounded-xl border border-[#D9CDB8] bg-[#FFFDF9] text-xs text-[#2F2620] focus:outline-none focus:border-[#7D2235]"
                >
                  {parlours.map((p) => (
                    <option key={p.id} value={p.title}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <textarea
                rows="3"
                value={newReflectionText}
                onChange={(e) => setNewReflectionText(e.target.value)}
                placeholder="What did this passage reveal? Share your thoughts with fellow readers..."
                className="w-full p-3 rounded-xl border border-[#D9CDB8] bg-[#FFFDF9] text-xs sm:text-[13px] text-[#2F2620] focus:outline-none focus:border-[#7D2235]"
                required
              />

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCompose(false)}
                  className="px-4 py-1.5 text-xs text-[#7A6A5E] hover:text-[#2F2620]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[#7D2235] hover:bg-[#92283F] text-white text-xs font-semibold shadow-xs cute-press cursor-pointer flex items-center gap-1.5"
                >
                  <PiFeatherBold className="text-xs text-[#F7D8A4]" />
                  <span>Publish to Common Room</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ============================================================
            TAB 1: SALON FEED (NATURAL 2-COLUMN SCROLL-ANIMATED FEED)
            ============================================================ */}
        {activeTab === 'feed' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-fadeIn">

            {/* MAIN STREAM (8 COLS) */}
            <div className="lg:col-span-8 space-y-5">
              {/* Quick Compose Prompt */}
              <div
                onClick={() => {
                  playPaperUnwrap();
                  setShowCompose(true);
                }}
                className="scroll-reveal-card p-4 rounded-2xl bg-[#FFFCF6] border border-[#E9DDCC] shadow-2xs hover:border-[#B18A51]/60 transition-all flex items-center justify-between gap-3 cursor-pointer group"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={userAvatar}
                    alt={readerName}
                    className="w-9 h-9 rounded-full object-cover border border-[#E9DDCC]"
                  />
                  <span className="anim-ink-cursor text-xs sm:text-[13px] text-[#827363] group-hover:text-[#32221D] font-serif italic transition-colors">
                    Inscribe a thought on what you are reading today
                  </span>
                </div>
                <button
                  type="button"
                  className="px-4 py-1.5 rounded-full bg-[#812638] text-white text-xs font-medium flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <PiFeatherBold className="text-xs text-[#F7D8A4]" />
                  <span>Share</span>
                </button>
              </div>

              {/* Feed Sort & Filter Bar (Clean Two-Line Hierarchy) */}
              <div className="space-y-3 pb-3 border-b border-[#E9DDCC]">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-serif text-lg font-bold text-[#32221D] flex items-center gap-2">
                    <span>From the Common Room</span>
                    <span className="text-xs font-mono font-normal text-[#827363]">
                      ({sortedPosts.length})
                    </span>
                  </h2>

                  {/* Pinterest Pinboard vs Stream Layout Toggle */}
                  <div className="inline-flex rounded-full bg-[#FFFDF9] p-0.5 border border-[#E5D7C2] flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => runViewTransition(() => setFeedLayout('masonry'))}
                      title="Pinterest Pinboard Grid"
                      className={`p-1.5 rounded-full transition-all cursor-pointer ${
                        feedLayout === 'masonry'
                          ? 'bg-[#30231F] text-white'
                          : 'text-[#7B695F] hover:text-[#30231F]'
                      }`}
                    >
                      <PiSquaresFourBold className="text-xs" />
                    </button>
                    <button
                      type="button"
                      onClick={() => runViewTransition(() => setFeedLayout('stream'))}
                      title="Editorial Stream"
                      className={`p-1.5 rounded-full transition-all cursor-pointer ${
                        feedLayout === 'stream'
                          ? 'bg-[#30231F] text-white'
                          : 'text-[#7B695F] hover:text-[#30231F]'
                      }`}
                    >
                      <PiListBulletsBold className="text-xs" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="inline-flex items-center rounded-full bg-[#FFFDF9] p-0.5 border border-[#E5D7C2] overflow-x-auto max-w-full">
                    {['Recent', 'Top Reflections', 'Most Discussed', 'Saved'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setSortOption(opt)}
                        className={`px-3 py-1 rounded-full text-xs whitespace-nowrap transition-all cursor-pointer ${sortOption === opt
                            ? 'bg-[#8F1738] text-[#FAF6EE] font-medium shadow-2xs'
                            : 'text-[#5C4A42] hover:text-[#30231F]'
                          }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>

                  <select
                    value={filterParlour}
                    onChange={(e) => setFilterParlour(e.target.value)}
                    className="h-8 px-3 rounded-full bg-[#FFFCF6] border border-[#E9DDCC] text-xs text-[#32221D] focus:outline-none focus:border-[#812638] cursor-pointer"
                  >
                    <option value="All Parlours">All Parlours</option>
                    {parlours.map((p) => (
                      <option key={p.id || p.slug} value={p.title}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Collapsible Weekly Socratic Debate Spotlight Bar */}
              <div className="rounded-2xl bg-gradient-to-r from-[#FFFDF9] via-[#FAF3E8] to-[#F8E2DF]/70 border border-[#E5D7C2] px-4 py-3 flex items-center justify-between gap-3 flex-wrap shadow-2xs">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-[#8D263B] text-[#FCE9D0] flex items-center justify-center flex-shrink-0">
                    <PiSparkleBold className="text-sm" />
                  </span>
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#8D263B] font-bold block">
                      Weekly Socratic Debate
                    </span>
                    <p className="font-serif text-xs sm:text-sm font-semibold text-[#2A1E17] truncate">
                      Aestheticism vs. Moral Truth in 19th-Century Decadence
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowDebatePanel((prev) => !prev)}
                  className="h-8 px-3.5 rounded-full bg-[#FFFDF9] hover:bg-[#8D263B] text-[#8D263B] hover:text-white border border-[#8D263B]/25 text-xs font-semibold transition-all cursor-pointer flex-shrink-0"
                >
                  {showDebatePanel ? 'Hide Debate' : 'Join Debate →'}
                </button>
              </div>

              {showDebatePanel && (
                <div className="scroll-reveal-card animate-fade-in">
                  <SocraticDebateLectern />
                </div>
              )}

              {/* Reflection Posts Stream / Pinterest Pinboard */}
              {loadingFeed ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="rounded-3xl bg-[#FFFDF9] border border-[#E5D7C2] p-6 space-y-3 animate-pulse"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#EAE2D5]" />
                        <div className="space-y-1.5 flex-1">
                          <div className="h-3.5 bg-[#EAE2D5] rounded w-1/3" />
                          <div className="h-2.5 bg-[#EFE8DD] rounded w-1/4" />
                        </div>
                      </div>
                      <div className="h-20 bg-[#F4EDE2] rounded-2xl" />
                      <div className="h-3 bg-[#EAE2D5] rounded w-4/5" />
                    </div>
                  ))}
                </div>
              ) : sortedPosts.length > 0 ? (
                <div
                  className={
                    feedLayout === 'masonry'
                      ? 'columns-1 md:columns-2 gap-4 space-y-4'
                      : 'space-y-4'
                  }
                >
                  {sortedPosts.map((post, idx) => (
                    <div
                      key={post.id || post._id || idx}
                      className={`anim-cascade-in ${
                        feedLayout === 'masonry' ? 'break-inside-avoid mb-4' : ''
                      }`}
                      style={{ '--stagger-index': Math.min(idx, 6) }}
                    >
                      <ReflectionPostCard
                        post={post}
                        user={user}
                        userAvatar={userAvatar}
                        readerName={readerName}
                        onLike={handleLike}
                        onBookmark={handleBookmark}
                        onDelete={handleDeletePost}
                        onShare={() => {
                          playPaperUnwrap();
                          navigator.clipboard?.writeText(window.location.href);
                          enqueueSnackbar('Copied reflection link to clipboard 📜', { variant: 'info' });
                        }}
                        onAddComment={(postId, commentText) => {
                          handleAddComment(postId, commentText);
                        }}
                        onOpenExcerpt={(p) => {
                          playBookSpineSlide();
                          const key =
                            p.parlourSlug === 'slow' || p.parlour?.includes('Slow')
                              ? 'slow'
                              : p.parlourSlug === 'midnight' || p.parlour?.includes('Midnight')
                                ? 'midnight'
                                : p.parlourSlug === 'poetry' || p.parlour?.includes('Poetry')
                                  ? 'poetry'
                                  : p.parlourSlug === 'dostoevsky' || p.parlour?.includes('Dostoevsky')
                                    ? 'dostoevsky'
                                    : 'gothic';
                          setActiveExcerptKey(key);
                        }}
                        onEnterParlour={(slug) => handleEnterParlour(slug)}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-12 rounded-2xl bg-[#FFFCF6] border border-[#E9DDCC] text-center space-y-3">
                  <PiFeatherBold className="text-3xl text-[#B18A51] mx-auto opacity-70" />
                  <h3 className="font-serif text-lg font-bold text-[#32221D]">No reflections found</h3>
                  <p className="text-xs text-[#827363] max-w-sm mx-auto">
                    Try clearing your search or mood filters, or inscribe the first reflection!
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setGlobalSearch('');
                      setSelectedMood('All');
                      setFilterParlour('All Parlours');
                    }}
                    className="px-4 py-2 rounded-full bg-[#812638] text-white text-xs font-medium cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              )}
            </div>

            {/* STICKY SIDEBAR (4 COLS) */}
            <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-24 self-start">
              <div className="scroll-reveal-card">
                <PersonalReadingIdentityCard
                  user={user}
                  userAvatar={userAvatar}
                  readerName={readerName}
                  passportXP={passportXP}
                  userStats={userStats}
                  claimedDailyXP={claimedDailyXP}
                  onClaimDailyXP={async () => {
                    playWaxSealCrack();
                    setClaimedDailyXP(true);
                    setPassportXP((x) => x + 25);
                    try {
                      const res = await communityService.claimDailyXp({ email: user?.email });
                      if (res.data?.sanctuaryXp) setPassportXP(res.data.sanctuaryXp);
                    } catch { }
                    enqueueSnackbar('✨ Claimed Daily Salon Inspiration: +25 Sanctuary XP!', { variant: 'success' });
                  }}
                  onOpenPassportDossier={() => {
                    playPaperUnwrap();
                    setShowPassportDossier(true);
                  }}
                  onChangeAvatar={() => {
                    playPaperUnwrap();
                    setShowChangeAvatarModal(true);
                  }}
                />
              </div>

              {/* Featured Parlours */}
              <div className="scroll-reveal-card rounded-2xl bg-[#FFFCF6] border border-[#E9DDCC] p-5 shadow-[0_2px_12px_rgba(50,34,29,0.03)] text-left">
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E9DDCC]">
                  <h3 className="font-serif font-bold text-sm text-[#32221D]">Featured Parlours</h3>
                  <button
                    type="button"
                    onClick={() => {
                      playPageFlipSound();
                      setActiveTab('parlours');
                    }}
                    className="text-xs text-[#812638] font-semibold hover:underline cursor-pointer"
                  >
                    View All →
                  </button>
                </div>

                <div className="space-y-3">
                  {parlours.slice(0, 3).map((parlour) => (
                    <div
                      key={parlour.id}
                      onClick={() => handleEnterParlour(parlour.id)}
                      className="p-3 rounded-xl bg-[#F7F2E9]/70 hover:bg-[#F7F2E9] border border-[#E9DDCC] transition-all flex items-start gap-3 cursor-pointer group"
                    >
                      <div className="w-12 h-14 rounded-lg overflow-hidden border border-[#E5D7C2] flex-shrink-0 bg-[#E5D7C2]">
                        <img
                          src={parlour.img || '/images/parlour-gothic.jpg'}
                          alt={parlour.title}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = '/images/parlour-gothic.jpg';
                          }}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-serif font-bold text-xs text-[#32221D] truncate group-hover:text-[#812638]">
                          {parlour.title}
                        </h4>
                        <p className="text-[11px] text-[#827363] line-clamp-1 mt-0.5">{parlour.desc}</p>
                        <div className="flex items-center justify-between mt-2 text-[10.5px]">
                          <span className="text-[#827363] font-mono">{parlour.members} members</span>
                          <span className="text-[#812638] font-semibold">Enter →</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sanctuary Destinations */}
              <div className="scroll-reveal-card rounded-2xl bg-[#FFFCF6] border border-[#E9DDCC] p-5 shadow-[0_2px_12px_rgba(50,34,29,0.03)] text-left space-y-2.5">
                <span className="font-serif font-bold text-xs uppercase tracking-wider text-[#32221D] block border-b border-[#E9DDCC] pb-2">
                  Sanctuary Destinations
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/wrapped')}
                  className="w-full p-2.5 rounded-xl bg-[#F7F2E9]/70 hover:bg-[#F7F2E9] border border-[#E9DDCC] text-xs font-medium flex items-center justify-between cursor-pointer"
                >
                  <span>✨ PageTurner Wrapped</span>
                  <span className="text-[#812638] font-bold">→</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/lists')}
                  className="w-full p-2.5 rounded-xl bg-[#F7F2E9]/70 hover:bg-[#F7F2E9] border border-[#E9DDCC] text-xs font-medium flex items-center justify-between cursor-pointer"
                >
                  <span>📚 Social Reading Lists</span>
                  <span className="text-[#812638] font-bold">→</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  className="w-full p-2.5 rounded-xl bg-[#812638]/10 hover:bg-[#812638]/20 border border-[#812638]/25 text-xs font-semibold text-[#812638] flex items-center justify-between cursor-pointer"
                >
                  <span>✦ Patron Membership (INR)</span>
                  <span>→</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 2: LITERARY PARLOURS SANCTUARY (FABLE-INSPIRED CAROUSELS)
            ============================================================ */}
        {activeTab === 'parlours' && (
          <div className="animate-fadeIn text-left">
            <ParlourDiscoverySections
              parlours={parlours}
              selectedMood={selectedMood}
              searchQuery={globalSearch}
              onEnterParlour={handleEnterParlour}
              onToggleJoin={handleToggleJoin}
              onOpenCreateModal={() => {
                playBookSpineSlide();
                setShowCreateParlourModal(true);
              }}
            />
          </div>
        )}

        {/* ============================================================
            TAB 3: READING ROOMS (LIVE SYNCHRONOUS CHAMBER)
            ============================================================ */}
        {activeTab === 'rooms' && (
          <div className="mb-8 space-y-6 animate-fade-in">
            <AmbientSoundboard parlourSlug="gothic" parlourTitle="The Grand Silent Reading Room" />
          </div>
        )}

        {/* ============================================================
            TAB 4: MARGINALIA EXCHANGE (REAL DATABASE SCRIBES)
            ============================================================ */}
        {activeTab === 'marginalia' && (
          <div className="mb-8 animate-fade-in">
            <MarginaliaBoard
              onOpenLetterModal={(email, subj) =>
                handleInitiateLetter({ email, name: 'Kindred Reader' }, subj)
              }
            />
          </div>
        )}

        {/* ============================================================
            TAB 5: READER MATCHES (REAL USERS FROM PAGETURNER DATABASE)
            ============================================================ */}
        {activeTab === 'matches' && (
          <div className="mb-8 p-6 rounded-2xl bg-[#FAF5EB] border-2 border-[#D8C7B0] shadow-sm text-left animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#E5D7C2] gap-2 mb-4">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#2F2620] flex items-center gap-2">
                  <PiSparkleBold className="text-[#7D2235]" />
                  <span>Kindred Reader Affinity Matches</span>
                </h3>
                <p className="text-xs text-[#7A6A5E] mt-0.5">
                  Real registered readers across the PageTurner database &bull; Matched by literary themes and reading velocities.
                </p>
              </div>
              <span className="font-mono text-[10px] text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full font-bold self-start sm:self-auto border border-emerald-300">
                ● Live Database Sync ({displayedMatches.length} Registered Readers)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {displayedMatches.map((m, idx) => (
                <div
                  key={m.handle || m.id}
                  style={{ '--stagger-index': Math.min(idx, 6) }}
                  className="anim-cascade-in editorial-card-hover p-5 rounded-3xl bg-[#FFFDF9] border border-[#E5D7C2] shadow-2xs hover:border-[#8F1738]/40 flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl overflow-hidden border-2 border-[#C59B63]/60 shadow-xs bg-[#2D241E] flex-shrink-0">
                          <img src={m.avatar} alt={m.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        </div>
                        <div>
                          <h4
                            onClick={() => navigate(`/reader/${m.handle}`)}
                            className="font-serif font-bold text-base text-[#2F2620] hover:text-[#7D2235] transition-colors leading-tight cursor-pointer"
                          >
                            {m.name}
                          </h4>
                          <span className="text-[11px] font-mono text-[#7A6A5E] block">@{m.handle}</span>
                        </div>
                      </div>

                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EADCCB] text-[#5A4535] border border-[#D5C3AF]">
                        {m.level || 'Lv. 4'}
                      </span>
                    </div>

                    <div className="mt-2 py-2 px-3 rounded-xl bg-[#FAF5EB] border border-[#E9DCB8] text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[#7A6A5E] text-[11px]">Literary Affinity:</span>
                        <strong className="text-[#7D2235] font-mono font-bold text-xs">{m.affinity || m.match || '95%'}</strong>
                      </div>
                      <p className="text-[11px] text-[#52443A] leading-snug">
                        <strong>Shared Canon:</strong> {m.shared}
                      </p>
                      {m.currentBook && (
                        <p className="text-[10px] text-[#8C7A68] italic font-serif pt-1 border-t border-[#EFE5D5]">
                          Currently reading: {m.currentBook} ({m.page})
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/reader/${m.handle}`)}
                      className="px-3.5 py-2 rounded-full border border-[#D8C7B0] bg-[#FAF5EB] hover:border-[#7D2235] text-[#2F2620] text-xs font-semibold cursor-pointer transition-all"
                    >
                      Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInitiateLetter(m)}
                      className="flex-1 py-2 rounded-full bg-[#7D2235] hover:bg-[#92283F] text-white text-xs font-semibold cute-press cursor-pointer shadow-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <PiPaperPlaneRightBold className="text-xs text-[#F7D8A4]" />
                      <span>Wax Letter ✉️</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 6: UNIFIED ACTIVITY FEED
            ============================================================ */}
        {activeTab === 'activity' && (
          <div className="mb-8 p-6 rounded-2xl bg-[#FAF5EB] border-2 border-[#D8C7B0] shadow-sm text-left animate-fade-in space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3 border-b border-[#E5D7C2] pb-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#2F2620] flex items-center gap-2">
                  <PiFlameBold className="text-[#7D2235]" />
                  <span>Sanctuary Activity Stream</span>
                </h3>
                <p className="text-xs text-[#7A6A5E] mt-0.5">
                  Live reading milestones, highlights, curated lists, and salon reflections across PageTurner.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-full bg-[#FFFDF9] border border-[#D8C7B0] p-0.5 text-xs">
                  {['global', 'following'].map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => loadActivityFeed(sc)}
                      className={`px-3 py-1 rounded-full capitalize cursor-pointer ${activityScope === sc ? 'bg-[#7D2235] text-white font-semibold' : 'text-[#645548]'
                        }`}
                    >
                      {sc}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/lists')}
                  className="px-4 py-1.5 rounded-full bg-[#7D2235] text-white text-xs font-semibold cursor-pointer"
                >
                  Social Lists →
                </button>
              </div>
            </div>

            {activityFeed.length === 0 ? (
              <p className="text-xs font-serif italic text-[#7A6A5E] py-6 text-center">
                No recent activity events yet. Open any book in the Reader or publish a Reading List to populate the stream!
              </p>
            ) : (
              <div className="space-y-3 relative pl-4 border-l-2 border-[#E5D7C2]">
                {activityFeed.map((act, idx) => (
                  <div
                    key={act._id}
                    style={{ '--stagger-index': Math.min(idx, 8) }}
                    className="anim-cascade-in editorial-card-hover p-4 rounded-2xl bg-[#FFFDF9] border border-[#E5D7C2] flex items-start justify-between gap-3 relative"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-[#8F1738] ring-4 ring-[#FAF6EE] absolute -left-[22px] top-5" />
                    <div className="flex items-start gap-3">
                      <img
                        src={act.actorAvatar || '/images/eleanor-avatar.jpg'}
                        alt={act.actorName}
                        className="w-9 h-9 rounded-full object-cover border border-[#D5C3AF]"
                      />
                      <div>
                        <p className="text-xs text-[#2F2620]">
                          <button
                            type="button"
                            onClick={() => navigate(`/reader/${act.actorHandle}`)}
                            className="font-serif font-bold hover:text-[#7D2235] cursor-pointer"
                          >
                            {act.actorName}
                          </button>{' '}
                          <span className="text-[#7A6A5E]">
                            {act.type === 'finished_book'
                              ? 'finished reading'
                              : act.type === 'started_book'
                                ? 'started reading'
                                : act.type === 'highlighted_passage'
                                  ? 'highlighted a passage in'
                                  : act.type === 'created_list'
                                    ? 'published reading list'
                                    : 'shared in'}
                          </span>{' '}
                          <strong className="font-serif text-[#7D2235]">{act.targetTitle}</strong>
                        </p>
                        {act.excerpt && (
                          <blockquote className="mt-1.5 text-xs font-serif italic text-[#52443A] border-l-2 border-[#C59B63] pl-2.5">
                            “{act.excerpt}”
                          </blockquote>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-[#7A6A5E] flex-shrink-0">
                      {formatTimeAgo(act.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            INTERACTIVE LECTERN CHAPTER EXCERPT READER MODAL
            ============================================================ */}
        {activeExcerptKey && CHAPTER_EXCERPTS[activeExcerptKey] && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-md animate-fadeIn">
            <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#FAF4EA] rounded-2xl border-2 border-[#C6A16B]/50 shadow-[0_25px_60px_rgba(0,0,0,0.55)] overflow-hidden">
              {/* Modal Antique Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#D8C7B0] bg-[#F2E7D5]/80 select-none">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-[#7D2235] text-white flex items-center justify-center text-sm shadow-xs">
                    <PiBookOpenBold />
                  </div>
                  <div>
                    <h3 className="font-serif font-bold text-base sm:text-lg text-[#2F241C] leading-tight">
                      {CHAPTER_EXCERPTS[activeExcerptKey].bookTitle}
                    </h3>
                    <span className="text-[11px] text-[#7A6A5E] font-serif italic block">
                      by {CHAPTER_EXCERPTS[activeExcerptKey].author} &bull; {CHAPTER_EXCERPTS[activeExcerptKey].era}
                    </span>
                  </div>
                </div>

                {/* Controls: Font Size, Ambiance, Close */}
                <div className="flex items-center gap-2">
                  <div className="flex items-center bg-[#E5D7C2] rounded-full p-0.5 border border-[#D5C2A5] text-[11px] font-serif font-bold">
                    <button
                      type="button"
                      onClick={() => setReadingFontSize('sm')}
                      className={`px-2 py-0.5 rounded-full ${readingFontSize === 'sm' ? 'bg-[#7D2235] text-white shadow-xs' : 'text-[#6E5F53] hover:text-black'}`}
                    >
                      A-
                    </button>
                    <button
                      type="button"
                      onClick={() => setReadingFontSize('base')}
                      className={`px-2 py-0.5 rounded-full ${readingFontSize === 'base' ? 'bg-[#7D2235] text-white shadow-xs' : 'text-[#6E5F53] hover:text-black'}`}
                    >
                      A
                    </button>
                    <button
                      type="button"
                      onClick={() => setReadingFontSize('lg')}
                      className={`px-2 py-0.5 rounded-full ${readingFontSize === 'lg' ? 'bg-[#7D2235] text-white shadow-xs' : 'text-[#6E5F53] hover:text-black'}`}
                    >
                      A+
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleAmbiance(CHAPTER_EXCERPTS[activeExcerptKey].audioPreset || 'rain')}
                    title="Toggle Sanctuary Reading Sound"
                    className={`p-2 rounded-full border transition-all cute-press ${activeAmbiance !== 'off'
                        ? 'bg-[#7D2235] text-white border-[#7D2235] shadow-xs'
                        : 'bg-[#E5D7C2] text-[#6E5F53] border-[#D5C2A5] hover:text-black'
                      }`}
                  >
                    <PiCloudRainBold className="text-sm" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveExcerptKey(null)}
                    className="p-1.5 rounded-full bg-[#E5D7C2] hover:bg-[#D5C2A5] text-[#2F241C] border border-[#D5C2A5] cute-press transition-colors"
                    title="Close Lectern"
                  >
                    <PiXBold className="text-sm" />
                  </button>
                </div>
              </div>

              {/* Scrollable Parchment Folio Reading Surface */}
              <div className="flex-1 overflow-y-auto p-6 sm:p-10 space-y-6 font-serif select-text">
                <div className="text-center pb-4 border-b border-[#E5D7C2]">
                  <span className="font-mono text-[11px] uppercase tracking-widest text-[#7D2235] block mb-1">
                    Canonical Lectern Focus
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#2F241C] italic tracking-wide">
                    {CHAPTER_EXCERPTS[activeExcerptKey].chapterTitle}
                  </h2>
                </div>

                <div
                  className={`text-[#2F241C] leading-relaxed transition-all ${readingFontSize === 'sm'
                      ? 'text-sm'
                      : readingFontSize === 'lg'
                        ? 'text-lg leading-loose'
                        : 'text-base sm:text-lg'
                    }`}
                >
                  {CHAPTER_EXCERPTS[activeExcerptKey].textParagraphs.map((para, idx) => (
                    <p key={idx} className="mb-5 indent-6 first-of-type:indent-0">
                      {idx === 0 ? (
                        <>
                          <span className="float-left text-5xl sm:text-6xl font-serif text-[#7D2235] leading-none pr-3 pt-1 font-bold">
                            {para.charAt(0)}
                          </span>
                          {para.slice(1)}
                        </>
                      ) : (
                        para
                      )}
                    </p>
                  ))}
                </div>

                {CHAPTER_EXCERPTS[activeExcerptKey].marginaliaNotes && (
                  <div className="mt-8 p-4 rounded-xl bg-[#F0E6D5] border-l-4 border-[#7D2235] space-y-3">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#7D2235] font-bold block">
                      Curator’s Margin Annotations
                    </span>
                    {CHAPTER_EXCERPTS[activeExcerptKey].marginaliaNotes.map((note, nIdx) => (
                      <div key={nIdx} className="text-xs text-[#4A3B30] font-sans flex items-start gap-2">
                        <span className="font-mono text-[10px] text-[#7D2235] font-semibold">{note.page}:</span>
                        <div>
                          <span className="font-bold font-serif text-[#2F2620]">{note.scribe}</span> — {note.note}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Bar */}
              <div className="px-6 py-4 border-t border-[#D8C7B0] bg-[#F2E7D5]/80 flex items-center justify-between flex-wrap gap-3 select-none">
                <span className="text-xs font-serif italic text-[#7A6A5E]">
                  Inscribe your thoughts into the Common Room feed below.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playWaxSealCrack();
                    const qText = CHAPTER_EXCERPTS[activeExcerptKey].quoteHighlight || '';
                    const qAuth = CHAPTER_EXCERPTS[activeExcerptKey].author || '';
                    setActiveExcerptKey(null);
                    setNewQuoteText(qText);
                    setNewQuoteAuthor(qAuth);
                    setShowCompose(true);
                  }}
                  className="px-5 py-2 rounded-full bg-[#7D2235] hover:bg-[#92283F] text-white text-xs font-medium tracking-wide flex items-center gap-2 shadow-sm cute-press cursor-pointer"
                >
                  <PiFeatherBold className="text-sm text-[#F7D8A4]" />
                  <span>Inscribe Reflection on this Passage ✒️</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            READER PASSPORT DOSSIER & PROGRESSION MODAL
            ============================================================ */}
        {showPassportDossier && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-fadeIn">
            <div className="relative w-full max-w-md bg-[#FAF4EA] rounded-2xl border-2 border-[#D8C7B0] p-6 shadow-2xl space-y-4 text-center">
              <button
                type="button"
                onClick={() => setShowPassportDossier(false)}
                className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-black/5 text-[#7A6A5E]"
              >
                <PiXBold className="text-sm" />
              </button>

              <div className="relative w-16 h-16 rounded-full mx-auto overflow-hidden border-2 border-[#C6A16B] shadow-md group/dossier">
                <img
                  src={userAvatar}
                  alt={readerName}
                  className="w-full h-full object-cover group-hover/dossier:scale-105 transition-transform"
                />
                <button
                  type="button"
                  onClick={() => {
                    setShowPassportDossier(false);
                    playPaperUnwrap();
                    setShowChangeAvatarModal(true);
                  }}
                  className="absolute inset-0 bg-black/50 opacity-0 group-hover/dossier:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[9px] font-mono cursor-pointer"
                  title="Change Reader Portrait"
                >
                  <PiCameraBold className="text-sm text-[#F7D8A4]" />
                  <span>Edit</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowPassportDossier(false);
                  playPaperUnwrap();
                  setShowChangeAvatarModal(true);
                }}
                className="text-[10px] font-mono font-semibold text-[#7D2235] hover:text-[#92283F] inline-flex items-center gap-1 hover:underline cursor-pointer"
              >
                <PiCameraBold className="text-xs" />
                <span>Change Portrait / PFP</span>
              </button>

              <div>
                <h3 className="font-serif font-bold text-xl text-[#2F2620]">
                  {readerName}
                </h3>
                <span className="text-xs text-[#7D2235] font-semibold">
                  Literary Level {userStats?.sanctuaryLevel || Math.floor(passportXP / 300) + 1} &bull; Sanctuary Reader
                </span>
                <span className="text-[11px] text-[#7A6A5E] block font-mono mt-0.5">
                  Member ID: {userStats?.memberId || (user?._id ? `PT-${String(user._id).slice(-5).toUpperCase()}` : 'GUEST')}
                </span>
              </div>

              {/* XP Progress Bar */}
              <div className="p-3.5 rounded-xl bg-[#F0E6D5] text-left text-xs font-sans space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[#7A6A5E]">Sanctuary XP Progress:</span>
                  <span className="font-bold text-[#7D2235]">{passportXP.toLocaleString()} XP</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#DECDB8] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#7D2235] to-[#C6A16B] rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, ((passportXP % 300) / 300) * 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10.5px] text-[#7A6A5E]">
                  <span>Next: Level {(userStats?.sanctuaryLevel || Math.floor(passportXP / 300) + 1) + 1}</span>
                  <span>{300 - (passportXP % 300)} XP remaining</span>
                </div>
              </div>

              {/* Unlocked Badges Dossier */}
              <div className="space-y-2 text-left">
                <span className="font-serif font-bold text-xs text-[#2F2620] block">
                  Earned Sanctuary Insignias:
                </span>
                <div className="space-y-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-[#F4ECDE] border border-[#DECDB8] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <PiMoonFill className="text-[#7D2235] text-base" />
                      <div>
                        <span className="font-bold block text-[#2F2620]">Reading Time</span>
                        <span className="text-[10.5px] text-[#7A6A5E]">
                          {(userStats?.totalMinutes ?? 0).toLocaleString()} reading minutes logged
                        </span>
                      </div>
                    </div>
                    <span className="text-emerald-700 font-bold text-[10px]">Live</span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#F4ECDE] border border-[#DECDB8] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <PiPenNibBold className="text-[#7D2235] text-base" />
                      <div>
                        <span className="font-bold block text-[#2F2620]">Marginalia Scribe</span>
                        <span className="text-[10.5px] text-[#7A6A5E]">
                          {userStats?.postsCount ?? 0} reflections &bull; {userStats?.annotationsCount ?? 0} annotations
                        </span>
                      </div>
                    </div>
                    <span className="text-emerald-700 font-bold text-[10px]">Live</span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#F4ECDE] border border-[#DECDB8] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <PiColumnsBold className="text-[#7D2235] text-base" />
                      <div>
                        <span className="font-bold block text-[#2F2620]">Shelf Completion</span>
                        <span className="text-[10.5px] text-[#7A6A5E]">
                          {userStats?.booksFinished ?? 0} of {userStats?.readingGoal ?? 24} volumes finished
                        </span>
                      </div>
                    </div>
                    <span className="text-emerald-700 font-bold text-[10px]">Live</span>
                  </div>
                </div>
              </div>

              {/* Daily XP Gift Button */}
              <button
                type="button"
                disabled={claimedDailyXP}
                onClick={async () => {
                  playWaxSealCrack();
                  setClaimedDailyXP(true);
                  setPassportXP((x) => x + 25);
                  try {
                    const res = await communityService.claimDailyXp({ email: user?.email });
                    if (res.data?.sanctuaryXp) {
                      setPassportXP(res.data.sanctuaryXp);
                    }
                  } catch (err) {
                    console.warn('Could not sync daily XP with database:', err);
                  }
                  enqueueSnackbar('✨ Claimed Daily Salon Inspiration: +25 Sanctuary XP saved to database! 🕯️', {
                    variant: 'success',
                  });
                }}
                className={`w-full py-2.5 rounded-full text-xs font-semibold shadow-xs cute-press cursor-pointer flex items-center justify-center gap-2 ${claimedDailyXP
                    ? 'bg-[#E5D7C2] text-[#8C7A6D] cursor-default'
                    : 'bg-[#7D2235] hover:bg-[#92283F] text-white'
                  }`}
              >
                <PiSparkleBold />
                <span>{claimedDailyXP ? 'Daily Inspiration Claimed ✓' : 'Claim Daily Salon Inspiration (+25 XP) 🕯️'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Change Reader Portrait / PFP Modal */}
        <ChangeAvatarModal
          isOpen={showChangeAvatarModal}
          onClose={() => setShowChangeAvatarModal(false)}
        />

        {/* Literary Letter / Poste Restante Modal */}
        <LiteraryLetterModal
          isOpen={showLetterModal}
          onClose={() => setShowLetterModal(false)}
          initialRecipient={letterRecipient}
          initialSubject={letterSubject}
        />

      </main>

      <Footer />
    </div>
  );
};

export default Community;
