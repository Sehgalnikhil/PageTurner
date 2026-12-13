import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

import { PORT, mongoDBURL, NODE_ENV } from './config.js';
import booksRoute from './routes/booksRoute.js';
import authRoute from './routes/authRoute.js';
import systemRoute from './routes/systemRoute.js';
import adminRoute from './routes/adminRoute.js';
import communityRoute from './routes/communityRoute.js';
import readerRoute from './routes/readerRoute.js';
import billingRoute from './routes/billingRoute.js';
import razorpayRoute from './routes/razorpayRoute.js';
import liveRoomRoute from './routes/liveRoomRoute.js';
import readingWorkbenchRoute from './routes/readingWorkbenchRoute.js';
import studioRoute from './routes/studioRoute.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';
import { fastCacheMiddleware } from './middleware/fastCache.js';
import { seedDemoUsers } from './utils/seedDemoUsers.js';
import { seedComprehensiveBooks } from './utils/seedComprehensiveBooks.js';
import { seedCommunityData } from './utils/seedCommunityData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
app.set('etag', 'weak');

// Mount Stripe raw-body webhook before JSON parser
app.use('/billing/webhook', (req, res, next) => billingRoute(req, res, next));

// Body Parsing Middleware (support generous payloads for high-res reader portraits & avatars)
app.use((req, res, next) => {
  if (req.originalUrl === '/billing/webhook') return next();
  return express.json({ limit: '50mb' })(req, res, next);
});
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// CORS Middleware
app.use(cors());

// HTTP Request-Response Lifecycle Timing Middleware (sub-ms precision)
app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    if (NODE_ENV !== 'test') {
      console.log(`[HTTP ${req.method}] ${req.originalUrl} - ${res.statusCode} (${durationMs.toFixed(2)}ms)`);
    }
  });
  next();
});

// Ultra-fast <1ms in-memory + gzip response cache for read-heavy routes
app.use(fastCacheMiddleware);

// Static File Serving (Multer upload destination & fast cover cache with 30-day browser caching)
app.use(
  '/uploads',
  express.static(path.join(__dirname, 'public/uploads'), {
    maxAge: '30d',
    immutable: true,
  })
);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    service: 'PageTurner Backend API',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

// Base API welcome endpoint
app.get('/', (request, response) => {
  return response.status(200).json({
    project: 'PageTurner — Modern Book Management System',
    version: '1.0.0',
    status: 'online',
    endpoints: {
      books: '/books',
      auth: '/auth',
      systemDiagnostics: '/system/info',
      exportCsv: '/books/export/csv',
      healthCheck: '/health',
    },
  });
});

// Mount modular routes
app.use('/books', booksRoute);
app.use('/auth', authRoute);
app.use('/system', systemRoute);
app.use('/admin', adminRoute);
app.use('/community', communityRoute);
app.use('/reader', readerRoute);
app.use('/billing', billingRoute);
app.use('/api', razorpayRoute);
app.use('/live-rooms', liveRoomRoute);
app.use('/reading-workbench', readingWorkbenchRoute);
app.use('/studio', studioRoute);

// Centralized error handling
app.use(notFound);
app.use(errorHandler);

// Start HTTP server immediately on 0.0.0.0:PORT so Render/Docker port checks pass
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 PageTurner server listening on port: ${PORT}`);
});

// Connect to MongoDB with retry so transient network/startup delays never exit early
const connectDatabase = async () => {
  try {
    await mongoose.connect(mongoDBURL, { serverSelectionTimeoutMS: 10000 });
    console.log('✅ Connected to MongoDB database');
    await seedDemoUsers();
    await seedComprehensiveBooks();
    await seedCommunityData();
  } catch (error) {
    console.error('❌ MongoDB Connection Error:', error.message);
    if (!process.env.MONGODB_URI) {
      console.warn('⚠️  MONGODB_URI env var is not set; defaulting to 127.0.0.1:27017');
    }
    setTimeout(connectDatabase, 10000);
  }
};

connectDatabase();

// Graceful Process Termination
const gracefulShutdown = () => {
  console.log('\n🛑 Closing server gracefully...');
  server.close(async () => {
    await mongoose.connection.close(false);
    console.log('MongoDB connection closed.');
    process.exit(0);
  });
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

export default app;
