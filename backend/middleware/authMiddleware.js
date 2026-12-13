import jwt from 'jsonwebtoken';
import { User } from '../models/userModel.js';
import { JWT_SECRET } from '../config.js';

export const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      // Get token from header
      token = req.headers.authorization.split(' ')[1];

      // Verify token
      const decoded = jwt.verify(token, JWT_SECRET);

      // Get user from the token
      req.user = await User.findById(decoded.id).select('-password');

      if (!req.user) {
        return res.status(401).json({ message: 'User belonging to this token no longer exists' });
      }

      if (req.user.suspendedAt) {
        return res.status(403).json({ code: 'ACCOUNT_SUSPENDED', message: 'This account is suspended.' });
      }
      const issued = decoded.issuedAtMs ?? decoded.iat * 1000;
      if (req.user.sessionsRevokedAt && issued <= req.user.sessionsRevokedAt.getTime()) {
        return res.status(401).json({ code: 'SESSION_REVOKED', message: 'This session was revoked. Sign in again.' });
      }
      return next();
    } catch (error) {
      console.error('Auth protect error:', error.message);
      return res.status(401).json({ message: 'Not authorized, token failed or expired' });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }
};

export const admin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    return res.status(403).json({ message: 'Not authorized as an administrator' });
  }
};
