import 'dotenv/config';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { mongoDBURL } from '../config.js';
import { Book } from '../models/bookModel.js';
import { storageService } from '../services/storageService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, '../public/uploads');

async function migrateCovers() {
  if (!storageService.isCloudinaryConfigured()) {
    console.error('❌ CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must be set.');
    process.exit(1);
  }

  await mongoose.connect(mongoDBURL);
  console.log('✅ Connected to MongoDB for cover migration');

  const books = await Book.find({ image: { $regex: '^/uploads/' } });
  console.log(`Found ${books.length} books with local /uploads/ covers.`);

  let migrated = 0;
  for (const book of books) {
    const filename = path.basename(book.image);
    const localPath = path.join(UPLOADS_DIR, filename);
    try {
      const buffer = await fs.readFile(localPath);
      const ext = path.extname(filename).toLowerCase();
      const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      const uploaded = await storageService.uploadCoverImage(buffer, filename, mime);
      book.image = uploaded.url;
      book.imagePublicId = uploaded.publicId;
      await book.save();
      migrated++;
      console.log(`☁️  Migrated "${book.title}" -> ${uploaded.url}`);
    } catch (err) {
      console.warn(`⚠️  Skipped "${book.title}" (${filename}): ${err.message}`);
    }
  }

  console.log(`🎉 Migration complete: ${migrated}/${books.length} covers uploaded to cloud storage.`);
  await mongoose.disconnect();
}

migrateCovers().catch((err) => {
  console.error('Migration error:', err);
  process.exit(1);
});
