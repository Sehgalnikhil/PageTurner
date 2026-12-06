import express from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import Razorpay from 'razorpay';
import { User } from '../models/userModel.js';
import { Transaction } from '../models/transactionModel.js';
import { auditEmitter } from '../utils/eventBus.js';

const router = express.Router();

const getRazorpayClient = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return null;
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
};

// Optional auth helper so both logged-in PageTurner checkout and direct API calls work
const resolveOptionalUser = async (req) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded?.id) return null;
    return await User.findById(decoded.id).select('-password');
  } catch {
    return null;
  }
};

// @route   POST /api/create-order
// @desc    Create a Razorpay Standard Checkout order
// @access  Public / Optional Auth
router.post('/create-order', async (req, res) => {
  try {
    const razorpay = getRazorpayClient();
    if (!razorpay) {
      return res.status(401).json({
        message: 'Razorpay credentials are not configured on the server.',
      });
    }

    const { amount, currency = 'INR', receipt, planId, billingCycle = 'monthly' } = req.body || {};
    const parsedAmount = Math.round(Number(amount));

    if (!Number.isFinite(parsedAmount) || parsedAmount < 100) {
      return res.status(400).json({
        message: 'Amount is required and must be at least 100 paise.',
      });
    }

    const order = await razorpay.orders.create({
      amount: parsedAmount,
      currency: String(currency || 'INR').toUpperCase(),
      receipt: receipt || `pt_rcpt_${Date.now()}`,
      notes: planId ? { planId, billingCycle } : undefined,
    });

    const user = await resolveOptionalUser(req);
    if (user && ['patron', 'curator'].includes(planId)) {
      await Transaction.create({
        userId: user._id,
        provider: 'razorpay',
        sessionId: order.id,
        type: 'subscription',
        plan: planId,
        billingCycle,
        amount: order.amount / 100,
        currency: order.currency,
        status: 'pending',
      });
    }

    return res.status(200).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (error) {
    const statusCode = error?.statusCode === 401 ? 401 : 500;
    const message =
      error?.error?.description || error?.message || 'Failed to create Razorpay order.';
    return res.status(statusCode).json({ message });
  }
});

// @route   POST /api/verify-payment
// @desc    Verify Razorpay HMAC-SHA256 payment signature
// @access  Public / Optional Auth
router.post('/verify-payment', async (req, res) => {
  try {
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return res.status(401).json({
        success: false,
        message: 'Razorpay secret key is not configured on the server.',
      });
    }

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      planId = 'patron',
      billingCycle = 'monthly',
    } = req.body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: 'Missing razorpay_order_id, razorpay_payment_id, or razorpay_signature.',
      });
    }

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature, 'utf8');
    const actualBuf = Buffer.from(String(razorpay_signature), 'utf8');
    const signaturesMatch =
      expectedBuf.length === actualBuf.length &&
      crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!signaturesMatch) {
      return res.status(400).json({
        success: false,
        message: 'Payment signature verification failed.',
      });
    }

    let updatedUser = null;
    const user = await resolveOptionalUser(req);
    if (user) {
      const targetPlan = ['patron', 'curator'].includes(planId) ? planId : 'patron';
      const periodEnd = new Date();
      periodEnd.setDate(periodEnd.getDate() + (billingCycle === 'annual' ? 365 : 30));

      updatedUser = await User.findByIdAndUpdate(
        user._id,
        {
          $set: {
            plan: targetPlan,
            subscriptionStatus: 'active',
            billingCycle,
            currentPeriodEnd: periodEnd,
          },
          $addToSet: {
            badges: targetPlan === 'curator' ? 'Grand Curator' : 'Sanctuary Patron',
          },
        },
        { new: true }
      ).select('-password');

      await Transaction.findOneAndUpdate(
        { sessionId: razorpay_order_id },
        { $set: { status: 'completed' } }
      );

      auditEmitter.logEvent('billing:upgraded', {
        userId: user._id.toString(),
        plan: targetPlan,
        billingCycle,
        provider: 'razorpay',
        paymentId: razorpay_payment_id,
      });
    }

    return res.status(200).json({
      success: true,
      order_id: razorpay_order_id,
      payment_id: razorpay_payment_id,
      user: updatedUser,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error?.message || 'Failed to verify Razorpay payment.',
    });
  }
});

export default router;
