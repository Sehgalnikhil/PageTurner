import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { User } from '../models/userModel.js';

import { JWT_SECRET } from '../config.js';
import { protect } from '../middleware/authMiddleware.js';
import { effectivePlan } from '../middleware/entitlementMiddleware.js';
import {
  sendWelcomeEmail,
  generateWelcomeEmailHtml,
  generateMemberId,
  sendLoginNotificationEmail,
  generateLoginNotificationEmailHtml,
  sendPasswordResetEmail,
  generatePasswordResetEmailHtml,
  sendLoginOtpEmail,
} from '../services/emailService.js';

const router = express.Router();

// Generate JWT (Lectures 57, 60: JWT Authentication & Storage)
const generateToken = (id) => {
  return jwt.sign({ id, issuedAtMs: Date.now() }, JWT_SECRET, {
    expiresIn: '30d',
  });
};

// @route   POST /auth/register
// @desc    Register a new user
// @access  Public
router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim().toLowerCase();

    // 1. Check if email already registered (case-insensitive)
    const emailExists = await User.findOne({
      email: { $regex: new RegExp(`^${trimmedEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    });

    if (emailExists) {
      return res.status(400).json({
        message: 'A reader account with this email address already exists. Please sign in or use another email.',
        field: 'email',
      });
    }

    // 2. Check if username / reader handle already taken (case-insensitive)
    const usernameExists = await User.findOne({
      username: { $regex: new RegExp(`^${trimmedUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    });

    if (usernameExists) {
      return res.status(400).json({
        message: `The reader handle "@${trimmedUsername}" is already taken. Please choose another username.`,
        field: 'username',
      });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user (first user will be admin for simplicity, others user)
    const isFirstUser = (await User.countDocuments({})) === 0;
    const role = isFirstUser ? 'admin' : 'user';

    const user = await User.create({
      username: trimmedUsername,
      email: trimmedEmail,
      password: hashedPassword,
      role,
    });

    if (user) {
      // Send beautiful welcome email asynchronously in background (non-blocking)
      sendWelcomeEmail(user.email, user.username, {
        frontendUrl: req.headers.origin || req.headers.referer || '',
      }).catch((err) => {
        console.warn('Welcome email background send note:', err.message);
      });

      res.status(201).json({
        _id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        token: generateToken(user._id),
      });
    } else {
      res.status(400).json({ message: 'Invalid reader data' });
    }
  } catch (error) {
    console.error('Registration error:', error);
    if (error.code === 11000) {
      const isUsername = error.keyPattern?.username || error.message?.includes('username');
      return res.status(400).json({
        message: isUsername
          ? 'The reader handle / username is already taken. Please choose another.'
          : 'A reader account with this email already exists. Please sign in.',
        field: isUsername ? 'username' : 'email',
      });
    }
    res.status(500).json({ message: error.message || 'Server error during registration' });
  }
});

// @route   POST /auth/login
// @desc    Step 1: Verify password and dispatch real-time 6-digit email OTP
// @access  Public
router.post('/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim();
    const password = String(req.body?.password || '');

    const user = await User.findOne({ email });

    if (user && (await bcrypt.compare(password, user.password))) {
      if (user.suspendedAt) {
        return res.status(403).json({ code: 'ACCOUNT_SUSPENDED', message: 'This account is suspended.' });
      }

      const otpCode = String(crypto.randomInt(100000, 1000000));
      user.loginOtpHash = crypto.createHash('sha256').update(otpCode).digest('hex');
      user.loginOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
      await user.save();

      const emailResult = await sendLoginOtpEmail(user.email, user.username, otpCode, {
        frontendUrl: req.headers.origin || req.headers.referer || '',
      });

      if (!emailResult?.success) {
        user.loginOtpHash = null;
        user.loginOtpExpires = null;
        await user.save();
        return res.status(502).json({
          message: emailResult?.error
            ? `Could not send verification email: ${emailResult.error}`
            : 'Could not deliver verification code to your email.',
        });
      }

      return res.status(200).json({
        otpRequired: true,
        email: user.email,
        expiresInSeconds: 600,
        provider: emailResult.provider || 'smtp',
        previewUrl: emailResult.previewUrl || null,
        message: emailResult.previewUrl
          ? 'Email key not set on server — OTP sent to Ethereal preview inbox.'
          : 'A 6-digit verification code has been sent to your email.',
      });
    }

    return res.status(401).json({ message: 'Invalid credentials' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /auth/verify-login-otp
// @desc    Step 2: Verify 6-digit email OTP and issue JWT token
// @access  Public
router.post('/verify-login-otp', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim();
    const otp = String(req.body?.otp || '').trim();

    if (!email || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: 'Please enter a valid 6-digit verification code.' });
    }

    const user = await User.findOne({ email });
    if (!user || !user.loginOtpHash || !user.loginOtpExpires || user.loginOtpExpires <= new Date()) {
      return res.status(401).json({ message: 'Verification code is invalid or has expired.' });
    }

    const submittedHash = crypto.createHash('sha256').update(otp).digest('hex');
    const expectedBuf = Buffer.from(user.loginOtpHash, 'utf8');
    const actualBuf = Buffer.from(submittedHash, 'utf8');

    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      return res.status(401).json({ message: 'Incorrect verification code.' });
    }

    user.loginOtpHash = null;
    user.loginOtpExpires = null;
    await user.save();

    sendLoginNotificationEmail(user.email, user.username, {
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip || '127.0.0.1',
      userAgent: req.headers['user-agent'] || 'Web Browser',
      time: new Date(),
      frontendUrl: req.headers.origin || req.headers.referer || '',
    });

    return res.status(200).json({
      _id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      avatar: user.avatar || 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=200&auto=format&fit=crop&q=80',
      token: generateToken(user._id),
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /auth/resend-login-otp
// @desc    Resend a fresh 6-digit login OTP for an active login attempt
// @access  Public
router.post('/resend-login-otp', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim();
    const user = await User.findOne({ email });

    if (!user || !user.loginOtpExpires) {
      return res.status(400).json({ message: 'Please enter your email and password first.' });
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    user.loginOtpHash = crypto.createHash('sha256').update(otpCode).digest('hex');
    user.loginOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    const emailResult = await sendLoginOtpEmail(user.email, user.username, otpCode, {
      frontendUrl: req.headers.origin || req.headers.referer || '',
    });

    if (!emailResult?.success) {
      return res.status(502).json({ message: emailResult?.error || 'Could not resend verification code.' });
    }

    return res.status(200).json({
      otpRequired: true,
      expiresInSeconds: 600,
      message: 'A new 6-digit verification code has been sent to your email.',
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /auth/avatar
// @desc    Update the signed-in reader’s avatar
// @access  Private
router.put('/avatar', protect, async (req, res) => {
  try {
    const { avatar } = req.body;
    if (!avatar) {
      return res.status(400).json({ message: 'Avatar image URL or data is required' });
    }

    const user = req.user;
    user.avatar = avatar;
    await user.save();

    const freshToken = generateToken(user._id);

    res.json({
      success: true,
      _id: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      token: freshToken,
      message: 'Avatar updated and persisted successfully',
    });
  } catch (error) {
    console.error('Error updating avatar:', error);
    res.status(500).json({ message: 'Server error updating avatar' });
  }
});

// @route   GET /auth/me
// @desc    Get current logged in user profile
// @access  Private (Demonstrates Protected Route & JWT verification)
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password -resetPasswordToken -resetPasswordExpires -loginOtpHash -loginOtpExpires -sessionsRevokedAt');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const userObj = user.toObject();
    if (!userObj.avatar) {
      userObj.avatar = 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=200&auto=format&fit=crop&q=80';
    }
    res.json({ ...userObj, plan: effectivePlan(user) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error retrieving user profile' });
  }
});

// @route   GET /auth/email/preview
// @desc    Interactive live browser preview of the PageTurner Welcome Email & Reader Passport
// @access  Public
router.get('/email/preview', (req, res) => {
  const username = req.query.username || 'Alex Rivera';
  const email = req.query.email || 'alex.rivera@example.com';
  const memberId = req.query.memberId || generateMemberId(username);

  const frontendUrl = req.query.frontendUrl || req.headers.origin || req.headers.referer || '';

  const emailHtml = generateWelcomeEmailHtml({
    username,
    email,
    memberId,
    frontendUrl,
  });

  // If ?raw=true, return pure HTML for testing/crawlers
  if (req.query.raw === 'true') {
    return res.setHeader('Content-Type', 'text/html').send(emailHtml);
  }

  // Wrap in a sleek interactive inspector frame
  const inspectorHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>PageTurner — Welcome Email & Reader Passport Preview</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,700;1,400&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #1C1917;
      color: #FAF7F2;
      font-family: 'Plus Jakarta Sans', sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    .top-inspector {
      background: #292524;
      border-bottom: 1px solid #44403C;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      position: sticky;
      top: 0;
      z-index: 50;
    }
    .brand-group {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .badge {
      background: #7B1826;
      color: #FFF;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 999px;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      font-family: 'JetBrains Mono', monospace;
    }
    .title {
      font-family: 'Playfair Display', serif;
      font-size: 16px;
      font-weight: 700;
    }
    .meta-pills {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-family: 'JetBrains Mono', monospace;
      color: #A8A29E;
    }
    .meta-pills strong { color: #FAF7F2; }
    .controls {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .btn {
      padding: 7px 14px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      border: 1px solid #57534E;
      background: #3A3533;
      color: #FAF7F2;
      transition: all 0.15s ease;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
    }
    .btn:hover {
      background: #44403C;
      border-color: #78716C;
    }
    .btn-primary {
      background: #7B1826;
      border-color: #962334;
      color: #FFF;
    }
    .btn-primary:hover {
      background: #8E1C2C;
    }
    .preview-canvas {
      flex: 1;
      padding: 32px 16px;
      display: flex;
      justify-content: center;
      background: radial-gradient(circle at 50% 10%, #2A2421 0%, #151312 100%);
    }
    .preview-frame-wrap {
      width: 100%;
      max-width: 680px;
      transition: max-width 0.3s ease;
    }
    .preview-frame-wrap.mobile {
      max-width: 390px;
    }
    iframe {
      width: 100%;
      height: 980px;
      border: 1px solid #44403C;
      border-radius: 16px;
      background: #FAF7F2;
      box-shadow: 0 20px 50px rgba(0,0,0,0.5);
    }
  </style>
</head>
<body>
  <header class="top-inspector">
    <div class="brand-group">
      <span class="badge">Live Preview</span>
      <h1 class="title">Welcome Email &amp; Reader Passport</h1>
    </div>

    <div class="meta-pills">
      <span>To: <strong>${username}</strong> (&lt;${email}&gt;)</span>
      <span>•</span>
      <span>ID: <strong style="color: #F8E8CD;">${memberId}</strong></span>
    </div>

    <div class="controls">
      <button class="btn" id="toggleView" onclick="toggleViewport()">📱 Mobile View</button>
      <a href="/auth/email/preview?raw=true&username=${encodeURIComponent(username)}&email=${encodeURIComponent(email)}&frontendUrl=${encodeURIComponent(frontendUrl)}" target="_blank" class="btn">↗ Open Raw HTML</a>
      <button class="btn btn-primary" onclick="sendTestEmail()">✉️ Send to My Email</button>
    </div>
  </header>

  <main class="preview-canvas">
    <div class="preview-frame-wrap" id="frameWrap">
      <iframe src="/auth/email/preview?raw=true&username=${encodeURIComponent(username)}&email=${encodeURIComponent(email)}&memberId=${encodeURIComponent(memberId)}&frontendUrl=${encodeURIComponent(frontendUrl)}" title="Email Live Preview"></iframe>
    </div>
  </main>

  <script>
    let isMobile = false;
    function toggleViewport() {
      isMobile = !isMobile;
      const wrap = document.getElementById('frameWrap');
      const btn = document.getElementById('toggleView');
      if (isMobile) {
        wrap.classList.add('mobile');
        btn.textContent = '💻 Desktop View';
      } else {
        wrap.classList.remove('mobile');
        btn.textContent = '📱 Mobile View';
      }
    }

    async function sendTestEmail() {
      const target = prompt('Enter the destination email address to receive this live welcome email:', '${email}');
      if (!target) return;
      try {
        const res = await fetch('/auth/send-welcome-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: target, username: '${username}' })
        });
        const data = await res.json();
        if (data.success) {
          alert('✅ Welcome email dispatched successfully to ' + target + '! Check your inbox.');
        } else {
          alert('❌ Error dispatching email: ' + (data.error || data.message || 'Unknown error'));
        }
      } catch (e) {
        alert('❌ Network error: ' + e.message);
      }
    }
  </script>
</body>
</html>
  `;

  res.setHeader('Content-Type', 'text/html').send(inspectorHtml);
});

// @route   GET /auth/email/login-preview
// @desc    Live browser preview of the PageTurner Login Notification Email
// @access  Public
router.get('/email/login-preview', (req, res) => {
  const username = req.query.username || 'Alex Rivera';
  const email = req.query.email || 'alex.rivera@example.com';
  const ip = req.query.ip || '192.168.1.42';
  const userAgent = req.headers['user-agent'] || 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
  const frontendUrl = req.query.frontendUrl || req.headers.origin || req.headers.referer || '';

  const emailHtml = generateLoginNotificationEmailHtml({
    username,
    email,
    ip,
    userAgent,
    frontendUrl,
  });

  res.setHeader('Content-Type', 'text/html').send(emailHtml);
});

// @route   POST /auth/send-welcome-email
// @desc    Dispatch or resend official welcome package to any specified email
// @access  Public
router.post('/send-welcome-email', async (req, res) => {
  try {
    const { email, username } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Target email address is required' });
    }

    const recipientUsername = username || email.split('@')[0];
    const frontendUrl = req.body.frontendUrl || req.headers.origin || req.headers.referer || '';
    const result = await sendWelcomeEmail(email.trim(), recipientUsername.trim(), {
      frontendUrl,
    });

    if (result.success) {
      return res.status(200).json({
        success: true,
        message: `Official Welcome Package dispatched to ${email}`,
        messageId: result.messageId,
        memberId: result.memberId,
        previewUrl: result.previewUrl,
      });
    } else {
      return res.status(500).json({
        success: false,
        message: 'Could not send welcome email',
        error: result.error,
      });
    }
  } catch (error) {
    console.error('[Auth API] send-welcome-email error:', error);
    res.status(500).json({ success: false, message: 'Server error sending email', error: error.message });
  }
});

// @route   POST /auth/send-login-alert
// @desc    Dispatch a sample or live session security login alert
// @access  Public
router.post('/send-login-alert', async (req, res) => {
  try {
    const { email, username } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Target email address is required' });
    }

    const recipientUsername = username || email.split('@')[0];
    const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1';
    const userAgent = req.headers['user-agent'] || 'Mozilla/5.0';
    const frontendUrl = req.body.frontendUrl || req.headers.origin || req.headers.referer || '';

    const result = await sendLoginNotificationEmail(email.trim(), recipientUsername.trim(), {
      ip,
      userAgent,
      frontendUrl,
    });

    if (result.success) {
      return res.status(200).json({
        success: true,
        message: `Session security notification dispatched to ${email}`,
        messageId: result.messageId,
      });
    } else {
      return res.status(500).json({
        success: false,
        message: 'Could not send session security notification',
        error: result.error,
      });
    }
  } catch (error) {
    console.error('[Auth API] send-login-alert error:', error);
    res.status(500).json({ success: false, message: 'Server error sending alert email', error: error.message });
  }
});

// @route   POST /auth/forgot-password
// @desc    Initiate password reset flow & dispatch reset email
// @access  Public
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Please provide an email address' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });

    if (!user) {
      // Security standard: don't reveal if user exists, but give clear response
      return res.status(200).json({
        success: true,
        message: 'If an account exists with this email, a password reset link has been dispatched.',
      });
    }

    // Generate secure random reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour expiration
    await user.save();

    // Dispatch reset email asynchronously
    const frontendUrl = req.body.frontendUrl || req.headers.origin || req.headers.referer || '';
    sendPasswordResetEmail(user.email, user.username, resetToken, {
      frontendUrl,
    });

    res.status(200).json({
      success: true,
      message: `A password reset link has been dispatched to ${user.email}.`,
      token: process.env.NODE_ENV === 'development' ? resetToken : undefined,
    });
  } catch (error) {
    console.error('[Auth API] forgot-password error:', error);
    res.status(500).json({ message: 'Server error processing password reset request' });
  }
});

// @route   POST /auth/reset-password
// @desc    Verify reset token & update user password
// @access  Public
router.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({ message: 'Token and new password are required' });
    }

    if (newPassword.length < 5) {
      return res.status(400).json({ message: 'Password must be at least 5 characters long' });
    }

    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        message: 'Password reset link is invalid or has expired. Please request a new one.',
      });
    }

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    console.log(`[Auth API] ✅ Password reset successfully for user: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Password updated successfully! You may now sign in with your new password.',
    });
  } catch (error) {
    console.error('[Auth API] reset-password error:', error);
    res.status(500).json({ message: 'Server error updating password' });
  }
});

// @route   GET /auth/email/reset-preview
// @desc    Live browser preview of the Password Reset Email
// @access  Public
router.get('/email/reset-preview', (req, res) => {
  const username = req.query.username || 'Alex Rivera';
  const email = req.query.email || 'alex.rivera@example.com';
  const token = req.query.token || 'demo_secure_reset_token_68294';
  const frontendUrl = req.query.frontendUrl || req.headers.origin || req.headers.referer || '';

  const emailHtml = generatePasswordResetEmailHtml({
    username,
    email,
    resetToken: token,
    frontendUrl,
  });

  res.setHeader('Content-Type', 'text/html').send(emailHtml);
});

export default router;
