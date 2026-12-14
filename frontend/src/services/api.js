import axios from 'axios';
import { readAuthSession } from '../utils/authSession';

// Centralized Axios Instance with Interceptors
const developmentApi = () => {
  if (!import.meta.env.DEV || typeof window === 'undefined') return 'http://localhost:5555';
  const url = new URL(window.location.origin);
  url.port = '5555';
  return url.origin;
};
export const API_BASE_URL = import.meta.env.VITE_API_URL || developmentApi();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Inject JWT token into Authorization header if available
api.interceptors.request.use(
  (config) => {
    const userInfo = readAuthSession();
    if (userInfo) {
      try {
        const parsed = JSON.parse(userInfo);
        if (parsed.token && !config.headers.Authorization) {
          config.headers.Authorization = `Bearer ${parsed.token}`;
        }
      } catch (e) {
        console.error('Error parsing userInfo from localStorage', e);
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Standardize error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected network error occurred';

    // If unauthorized, could notify or clear expired token
    if (error.response?.status === 401) {
      console.warn('Unauthorized request - session may be expired');
    }

    return Promise.reject({ ...error, customMessage: message });
  }
);

export default api;

// ============================================================================
// Sub-Millisecond (<1ms) In-Memory SWR Cache & In-Flight Request Deduplication
// ============================================================================
const responseCache = new Map(); // cacheKey -> { response, fetchedAt }
const inFlightRequests = new Map(); // cacheKey -> Promise
const bookDetailCache = new Map();

const CACHEABLE_GET_PREFIXES = [
  '/books',
  '/community/parlours',
  '/community/posts',
  '/community/readers',
  '/community/stats',
  '/community/marginalia',
  '/community/debate',
  '/community/lists',
  '/community/feed',
  '/community/wrapped',
  '/admin/announcement/public',
  '/billing/plans',
  '/reader/books',
];

const STALE_TIME_MS = 15_000; // Serve instantaneously and refresh silently in background after 15s
const MAX_AGE_MS = 1_800_000; // 30-min persistent SWR window for instant cold-load rendering
const PERSIST_PREFIX = 'pt_swr_v1:';

function readPersistedCache(key) {
  try {
    const raw = localStorage.getItem(PERSIST_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.fetchedAt !== 'number') return null;
    return { response: { data: parsed.data, status: 200, fromCache: true }, fetchedAt: parsed.fetchedAt };
  } catch {
    return null;
  }
}

function writePersistedCache(key, res) {
  try {
    if (!key.endsWith('|') || !res?.data) return; // Persist public/anon responses only
    const payload = JSON.stringify({ data: res.data, fetchedAt: Date.now() });
    if (payload.length < 350_000) {
      localStorage.setItem(PERSIST_PREFIX + key, payload);
    }
  } catch { /* ignore quota errors */ }
}

function clearPersistedCache(rootSegment) {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PERSIST_PREFIX) && (!rootSegment || rootSegment === '/admin' || k.slice(PERSIST_PREFIX.length).startsWith(rootSegment))) {
        localStorage.removeItem(k);
      }
    }
  } catch { /* ignore */ }
}

function buildCacheKey(url, config = {}) {
  const params = config?.params ? JSON.stringify(config.params, Object.keys(config.params).sort()) : '';
  let token = '';
  try { token = JSON.parse(readAuthSession())?.token || ''; } catch { /* ignore an invalid session */ }
  return `${url}?${params}|${token}`;
}

function isCacheableGet(url, config) {
  if (config?.cache === false) return false;
  return CACHEABLE_GET_PREFIXES.some((prefix) => url.startsWith(prefix));
}

export function invalidateClientCache(url = '') {
  const rootSegment = '/' + (url.split('?')[0].split('/').filter(Boolean)[0] || '');
  if (!rootSegment || rootSegment === '/admin') {
    responseCache.clear();
    bookDetailCache.clear();
    clearPersistedCache('');
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(rootSegment)) {
      responseCache.delete(key);
    }
  }
  clearPersistedCache(rootSegment);
  if (rootSegment === '/books') {
    bookDetailCache.clear();
  }
}

const rawGet = api.get.bind(api);
const rawPost = api.post.bind(api);
const rawPut = api.put.bind(api);
const rawPatch = api.patch.bind(api);
const rawDelete = api.delete.bind(api);

api.get = (url, config = {}) => {
  if (!isCacheableGet(url, config)) {
    return rawGet(url, config);
  }

  const key = buildCacheKey(url, config);
  const now = Date.now();
  let cached = responseCache.get(key);
  if (!cached) {
    cached = readPersistedCache(key);
    if (cached) responseCache.set(key, cached);
  }

  if (cached && now - cached.fetchedAt < MAX_AGE_MS) {
    // Stale-while-revalidate: refresh quietly in background if older than STALE_TIME_MS
    if (now - cached.fetchedAt > STALE_TIME_MS && !inFlightRequests.has(key)) {
      const bgReq = rawGet(url, config)
        .then((res) => {
          responseCache.set(key, { response: res, fetchedAt: Date.now() });
          writePersistedCache(key, res);
          return res;
        })
        .catch(() => { })
        .finally(() => inFlightRequests.delete(key));
      inFlightRequests.set(key, bgReq);
    }
    return Promise.resolve(cached.response);
  }

  // Deduplicate concurrent identical GET requests
  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key);
  }

  const reqPromise = rawGet(url, config)
    .then((res) => {
      responseCache.set(key, { response: res, fetchedAt: Date.now() });
      writePersistedCache(key, res);
      if (responseCache.size > 250) {
        responseCache.delete(responseCache.keys().next().value);
      }
      return res;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, reqPromise);
  return reqPromise;
};

api.post = (url, data, config) => {
  invalidateClientCache(url);
  return rawPost(url, data, config);
};
api.put = (url, data, config) => {
  invalidateClientCache(url);
  return rawPut(url, data, config);
};
api.patch = (url, data, config) => {
  invalidateClientCache(url);
  return rawPatch(url, data, config);
};
api.delete = (url, config) => {
  invalidateClientCache(url);
  return rawDelete(url, config);
};

// Modular API Services
export const bookService = {
  getAll: (params, { fresh = false } = {}) =>
    api.get('/books', fresh ? { params, cache: false, headers: { 'Cache-Control': 'no-cache' } } : { params }),
  getById: (id, { fresh = false } = {}) => {
    if (!fresh && bookDetailCache.has(id)) {
      return Promise.resolve({ data: bookDetailCache.get(id), fromCache: true });
    }
    return api.get(`/books/${id}`, fresh ? { cache: false, headers: { 'Cache-Control': 'no-cache' } } : {}).then((res) => {
      bookDetailCache.set(id, res.data);
      return res;
    });
  },
  prefetchById: (id) => {
    if (!id || bookDetailCache.has(id)) return;
    api.get(`/books/${id}`)
      .then((res) => {
        bookDetailCache.set(id, res.data);
      })
      .catch(() => { });
  },
  create: (formData) =>
    api.post('/books', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  update: (id, formData) =>
    api.put(`/books/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  delete: (id) => api.delete(`/books/${id}`),
  addReview: (id, reviewData) => api.post(`/books/${id}/reviews`, reviewData),
  updateReview: (id, reviewId, reviewData) => api.put(`/books/${id}/reviews/${reviewId}`, reviewData),
  deleteReview: (id, reviewId) => api.delete(`/books/${id}/reviews/${reviewId}`),
  getExportCsvUrl: () => `${API_BASE_URL}/books/export/csv`,
  aiSearch: (query, limit = 8) => api.post('/books/ai-search', { query, limit }),
  recommendByMood: (mood, favorites = []) =>
    api.get('/books/recommendations/mood', {
      params: { mood, favorites: favorites.join(',') },
    }),
  getPersonalizedBlindDate: (payload) => api.post('/books/blind-date/personalized', payload),
  getAiInsights: (id, favorites = []) =>
    api.get(`/books/${id}/ai-insights`, { params: { favorites: favorites.join(',') } }),
  autofillMetadata: (payload) => api.post('/books/ai/autofill', payload),
};

export const authService = {
  login: (credentials) => api.post('/auth/login', credentials),
  verifyLoginOtp: (data) => api.post('/auth/verify-login-otp', data),
  resendLoginOtp: (email) => api.post('/auth/resend-login-otp', { email }),
  register: (userData) => api.post('/auth/register', userData),
  getProfile: () => api.get('/auth/me'),
  sendWelcomeEmail: (data) => api.post('/auth/send-welcome-email', data),
  sendLoginAlert: (data) => api.post('/auth/send-login-alert', data),
  updateAvatar: (payload) => {
    const data = typeof payload === 'string' ? { avatar: payload } : payload;
    return api.put('/auth/avatar', data);
  },
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (data) => api.post('/auth/reset-password', data),
  getEmailPreviewUrl: (username, email) =>
    `${API_BASE_URL}/auth/email/preview?username=${encodeURIComponent(username || '')}&email=${encodeURIComponent(email || '')}&frontendUrl=${encodeURIComponent(typeof window !== 'undefined' ? window.location.origin : '')}`,
  getLoginEmailPreviewUrl: (username, email) =>
    `${API_BASE_URL}/auth/email/login-preview?username=${encodeURIComponent(username || '')}&email=${encodeURIComponent(email || '')}&frontendUrl=${encodeURIComponent(typeof window !== 'undefined' ? window.location.origin : '')}`,
  getResetEmailPreviewUrl: (username, email) =>
    `${API_BASE_URL}/auth/email/reset-preview?username=${encodeURIComponent(username || '')}&email=${encodeURIComponent(email || '')}&frontendUrl=${encodeURIComponent(typeof window !== 'undefined' ? window.location.origin : '')}`,
};

export const systemService = {
  getInfo: () => api.get('/system/info'),
  getEvents: () => api.get('/system/events'),
  getFsDemo: () => api.get('/system/fs-demo'),
  subscribeToDispatch: (email) => api.post('/system/dispatch/subscribe', { email }),
  getHealth: () => api.get('/health'),
  getSiteSettings: () => api.get('/system/site-settings'),
};

export const adminService = {
  getStats: () => api.get('/admin/stats'),
  createBook: (data) => api.post('/admin/books', data),
  updateAccount: (id, data) => api.patch(`/admin/users/${id}`, data),
  getModeration: (kind, params) => api.get(`/admin/moderation/${kind}`, { params }),
  updateModeration: (kind, id, data) => api.patch(`/admin/moderation/${kind}/${id}`, data),
  deleteModeration: (kind, id) => api.delete(`/admin/moderation/${kind}/${id}`),
  deleteReply: (id, replyId) => api.delete(`/admin/moderation/posts/${id}/replies/${replyId}`),
  createDebate: (data) => api.post('/admin/moderation/debates', data),
  getOperations: (params) => api.get('/admin/operations', { params }),
  removeSubscriber: (id) => api.delete(`/admin/subscribers/${id}`),
  updateSiteSettings: (data) => api.put('/admin/site-settings', data),
  downloadBackup: () => api.get('/admin/backup/json', { responseType: 'blob' }),
  getUsers: (params) => api.get('/admin/users', { params }),
  updateUserRole: (id, role) => api.put(`/admin/users/${id}/role`, { role }),
  deleteUser: (id) => api.delete(`/admin/users/${id}`),
  getReviews: () => api.get('/admin/reviews'),
  deleteReview: (bookId, reviewId) => api.delete(`/admin/reviews/${bookId}/${reviewId}`),
  bulkDeleteReviews: (items) => api.post('/admin/reviews/bulk-delete', { items }),
  sendWelcomeEmail: (id) => api.post(`/admin/users/${id}/welcome-email`),
  toggleFeatureBook: (id) => api.put(`/admin/books/${id}/toggle-feature`),
  quickEditBook: (id, data) => api.put(`/admin/books/${id}/quick-edit`, data),
  bulkDeleteBooks: (ids) => api.post('/admin/books/bulk-delete', { ids }),
  bulkUpdateCategory: (ids, category) => api.post('/admin/books/bulk-category', { ids, category }),
  getAuditLogs: (params) => api.get('/admin/audit-logs', { params }),
  getAnnouncement: () => api.get('/admin/announcement'),
  getPublicAnnouncement: () => api.get('/admin/announcement/public', { cache: false, headers: { 'Cache-Control': 'no-cache' } }),
  updateAnnouncement: (data) => api.put('/admin/announcement', data),
  reseedCatalog: () => api.post('/admin/reseed'),
  getBackupJsonUrl: () => `${API_BASE_URL}/admin/backup/json`,
  getExportCsvUrl: () => `${API_BASE_URL}/books/export/csv`,
};

const communityRead = (url, params) => api.get(url, {
  params,
  cache: false,
  headers: { 'Cache-Control': 'no-cache' },
});

export const studioService = {
  getState: (room) => communityRead(`/studio/${encodeURIComponent(room)}`),
  action: (room, action, data) => api.post(`/studio/${encodeURIComponent(room)}/${action}`, data),
  update: (room, action, data) => api.put(`/studio/${encodeURIComponent(room)}/${action}`, data),
  deleteSealed: (room, id) => api.delete(`/studio/${encodeURIComponent(room)}/sealed/${encodeURIComponent(id)}`),
};

export const communityService = {
  getParlours: (params) => communityRead('/community/parlours', params),
  getParlourBySlug: (slug) => communityRead(`/community/parlours/${encodeURIComponent(slug)}`),
  createParlour: (data) => api.post('/community/parlours', data),
  toggleJoinParlour: (slug) => api.post(`/community/parlours/${slug}/join`),
  getPosts: (params) => communityRead('/community/posts', params),
  createPost: (data) => api.post('/community/posts', data),
  deletePost: (id) => api.delete(`/community/posts/${id}`),
  toggleLikePost: (id) => api.post(`/community/posts/${id}/like`),
  toggleBookmarkPost: (id) => api.post(`/community/posts/${id}/bookmark`),
  addComment: (id, data) => api.post(`/community/posts/${id}/comments`, data),
  getCommunityReaders: () => api.get('/community/readers'),
  getStats: () => api.get('/community/stats'),
  // 1. Marginalia Exchange
  getMarginalia: (params) => communityRead('/community/marginalia', params),
  createMarginalia: (data) => api.post('/community/marginalia', data),
  reactMarginalia: (id, reactionType) => api.post(`/community/marginalia/${id}/react`, { reactionType }),
  // 2. Literary Mailbox & Letters
  getLetterRecipients: () => communityRead('/community/letters/recipients'),
  getLetters: () => communityRead('/community/letters'),
  sendLetter: (data) => api.post('/community/letters', data),
  openLetter: (id) => api.patch(`/community/letters/${id}/open`),
  // 3. Socratic Debate
  getDebate: () => communityRead('/community/debate'),
  voteDebate: (side) => api.post('/community/debate/vote', { side }),
  addDebateArgument: (data) => api.post('/community/debate/argument', data),
  // 4. Silent Reading Sprints
  getSprint: (slug) => communityRead(`/community/sprint/${encodeURIComponent(slug)}`),
  joinSprint: (slug) => api.post(`/community/sprint/${slug}/join`),
  completeSprint: (slug, data) => api.post(`/community/sprint/${slug}/complete`, data),
  // 5. Sanctuary XP & Progression
  claimDailyXp: () => api.post('/community/claim-daily-xp'),
  getUserProgress: (email) => api.get(`/community/user-progress/${encodeURIComponent(email)}`),
  // 6. Phase 3: Wrapped
  getWrapped: (year = 2026) => api.get(`/community/wrapped/${year}`),
  // 7. Phase 4: Reader Profiles, Social Lists, Activity Feed & Book Club Schedule
  getReaderProfile: (handle) => api.get(`/community/readers/${encodeURIComponent(handle)}`),
  toggleFollowReader: (handle) => api.post(`/community/readers/${encodeURIComponent(handle)}/follow`),
  getSocialLists: (params) => communityRead('/community/lists', params),
  getSocialListById: (id) => communityRead(`/community/lists/${id}`),
  createSocialList: (data) => api.post('/community/lists', data),
  toggleLikeSocialList: (id) => api.post(`/community/lists/${id}/like`),
  cloneSocialList: (id) => api.post(`/community/lists/${id}/clone`),
  getActivityFeed: (scope = 'global') => communityRead('/community/feed', { scope }),
  addParlourMilestone: (slug, data) => api.post(`/community/parlours/${slug}/milestones`, data),
  getDebateAiSynthesis: () => api.post('/community/debate/ai-synthesis'),
  aiCurateList: (theme) => api.post('/community/lists/ai-curate', { theme }),
};

export const readerService = {
  getBookForReading: (bookId) => communityRead(`/reader/books/${bookId}`),
  getProgress: (bookId) => api.get(`/reader/progress/${bookId}`),
  saveProgress: (bookId, data) => api.put(`/reader/progress/${bookId}`, data),
  getAnnotations: (bookId) => api.get(`/reader/annotations/${bookId}`),
  createAnnotation: (bookId, data) => api.post(`/reader/annotations/${bookId}`, data),
  deleteAnnotation: (annotationId) => api.delete(`/reader/annotations/${annotationId}`),
  askCurator: (payload) => api.post('/reader/ai/curator', payload),
  getShelf: () => api.get('/reader/shelf'),
  saveShelf: (shelf) => api.put('/reader/shelf', { shelf }),
};

export const billingService = {
  getPlans: () => api.get('/billing/plans'),
  getStatus: () => api.get('/billing/status'),
  cancelSubscription: () => api.post('/billing/cancel'),
  createRazorpayOrder: (data) => api.post('/api/create-order', data),
  verifyRazorpayPayment: (data) => api.post('/api/verify-payment', data),
};

export const workbenchService = {
  getRecap: (book) => communityRead(`/reading-workbench/checkpoints/${book}`),
  saveChapter: (book, data) => api.put(`/reading-workbench/checkpoints/${book}`, data),
  getQueue: (minutes) => communityRead('/reading-workbench/queue', { minutes }),
  getPassages: () => communityRead('/reading-workbench/passages'),
  getConnections: () => communityRead('/reading-workbench/connections'),
  connectPassages: (data) => api.post('/reading-workbench/connections', data),
  removeConnection: (id) => api.delete(`/reading-workbench/connections/${id}`),
  getCircles: (filters) => communityRead('/reading-workbench/circles', filters),
  saveCircle: (slug, data) => api.put(`/reading-workbench/rooms/${encodeURIComponent(slug)}/circle`, data),
  getThreads: (slug) => communityRead(`/reading-workbench/rooms/${encodeURIComponent(slug)}/threads`),
  createThread: (slug, data) => api.post(`/reading-workbench/rooms/${encodeURIComponent(slug)}/threads`, data),
  reply: (slug, thread, text) => api.post(`/reading-workbench/rooms/${encodeURIComponent(slug)}/threads/${thread}/replies`, { text }),
  removeThread: (slug, thread) => api.delete(`/reading-workbench/rooms/${encodeURIComponent(slug)}/threads/${thread}`),
};

const liveRoomRequest = (slug, action, data, token) => api.post(
  `/live-rooms/${encodeURIComponent(slug)}/${action}`, data, { headers: { Authorization: `Bearer ${token}` } },
);

export const liveRoomService = {
  active: (room) => api.get('/live-rooms/active', { cache: false, params: { room } }),
  hand: (slug, data, token) => liveRoomRequest(slug, 'hand', data, token),
  message: (slug, data, token) => liveRoomRequest(slug, 'messages', data, token),
  timer: (slug, data, token) => liveRoomRequest(slug, 'timer', data, token),
  join: (slug, token) => liveRoomRequest(slug, 'join', {}, token),
  sync: (slug, data, token) => liveRoomRequest(slug, 'sync', data, token),
  signal: (slug, data, token) => liveRoomRequest(slug, 'signal', data, token),
  leave: (slug, session, token) => liveRoomRequest(slug, 'leave', { session }, token),
};
