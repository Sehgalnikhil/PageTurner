import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../public/uploads');

/**
 * Cloud-agnostic storage adapter for PageTurner.
 * Supports Cloudinary (CLOUDINARY_CLOUD_NAME + CLOUDINARY_API_KEY + CLOUDINARY_API_SECRET)
 * and automatically falls back to local disk (/public/uploads) in local development.
 */
class StorageService {
  isCloudinaryConfigured() {
    return Boolean(
      process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
    );
  }

  async ensureLocalDir() {
    await fs.mkdir(LOCAL_UPLOADS_DIR, { recursive: true });
  }

  /**
   * Upload a cover image buffer to Cloudinary or local disk.
   * @param {Buffer} buffer
   * @param {string} originalname
   * @param {string} mimetype
   * @returns {Promise<{ url: string, publicId: string, provider: string }>}
   */
  async uploadCoverImage(buffer, originalname, mimetype = 'image/jpeg') {
    if (this.isCloudinaryConfigured()) {
      return this.uploadToCloudinary(buffer, originalname, mimetype, {
        folder: 'pageturner/covers',
        resourceType: 'image',
      });
    }

    await this.ensureLocalDir();
    const ext = path.extname(originalname || '.jpg') || '.jpg';
    const filename = `image-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    const destPath = path.join(LOCAL_UPLOADS_DIR, filename);
    await fs.writeFile(destPath, buffer);

    return {
      url: `/uploads/${filename}`,
      publicId: filename,
      provider: 'local',
    };
  }

  /**
   * Upload an authorized EPUB or PDF file to Cloudinary (raw) or local disk.
   */
  async uploadEbookAsset(buffer, originalname, mimetype = 'application/epub+zip') {
    if (this.isCloudinaryConfigured()) {
      return this.uploadToCloudinary(buffer, originalname, mimetype, {
        folder: 'pageturner/ebooks',
        resourceType: 'raw',
      });
    }

    await this.ensureLocalDir();
    const ext = path.extname(originalname || '.epub') || '.epub';
    const filename = `ebook-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    const destPath = path.join(LOCAL_UPLOADS_DIR, filename);
    await fs.writeFile(destPath, buffer);

    return {
      url: `/uploads/${filename}`,
      publicId: filename,
      provider: 'local',
    };
  }

  /**
   * Direct signed upload to Cloudinary REST API without heavy SDK dependencies.
   */
  async uploadToCloudinary(buffer, originalname, mimetype, { folder, resourceType = 'image' }) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    const timestamp = Math.floor(Date.now() / 1000);

    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

    const base64Data = `data:${mimetype};base64,${buffer.toString('base64')}`;
    const formData = new URLSearchParams();
    formData.append('file', base64Data);
    formData.append('api_key', apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('folder', folder);
    formData.append('signature', signature);

    const endpoint = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`;
    const response = await fetch(endpoint, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Cloudinary upload failed (${response.status}): ${errText}`);
    }

    const data = await response.json();
    return {
      url: data.secure_url,
      publicId: data.public_id,
      provider: 'cloudinary',
    };
  }

  /**
   * Delete a stored asset by publicId (Cloudinary or local).
   */
  async deleteAsset(publicId, resourceType = 'image') {
    if (!publicId) return;

    if (this.isCloudinaryConfigured() && publicId.includes('/')) {
      try {
        const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
        const apiKey = process.env.CLOUDINARY_API_KEY;
        const apiSecret = process.env.CLOUDINARY_API_SECRET;
        const timestamp = Math.floor(Date.now() / 1000);
        const signature = crypto
          .createHash('sha1')
          .update(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`)
          .digest('hex');

        const formData = new URLSearchParams();
        formData.append('public_id', publicId);
        formData.append('api_key', apiKey);
        formData.append('timestamp', String(timestamp));
        formData.append('signature', signature);

        await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`, {
          method: 'POST',
          body: formData,
        });
      } catch (err) {
        console.warn('Cloud asset cleanup warning:', err.message);
      }
      return;
    }

    // Local cleanup
    try {
      const safeName = path.basename(publicId);
      await fs.unlink(path.join(LOCAL_UPLOADS_DIR, safeName));
    } catch {
      // Ignore missing local file
    }
  }
}

export const storageService = new StorageService();
export default storageService;
