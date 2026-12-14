import express from 'express';
import { User } from '../models/userModel.js';
import { Transaction } from '../models/transactionModel.js';
import { protect } from '../middleware/authMiddleware.js';
import { effectivePlan } from '../middleware/entitlementMiddleware.js';
import { PLANS } from '../services/paymentService.js';

const router = express.Router();

const billingProvider = () =>
  process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
    ? 'razorpay'
    : 'unavailable';

// @route   GET /billing/plans
// @desc    Get membership plans & feature matrix
// @access  Public
router.get('/plans', (req, res) => {
  res.status(200).json({
    provider: billingProvider(),
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || null,
    plans: PLANS,
  });
});

// @route   GET /billing/status
// @desc    Get authenticated user's active plan, quota, and recent transactions
// @access  Private
router.get('/status', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .select('username email plan subscriptionStatus billingCycle currentPeriodEnd aiQueriesToday adminPlanOverride')
      .lean();

    const transactions = await Transaction.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    res.status(200).json({
      ...user,
      billingPlan: user.plan,
      plan: effectivePlan(user),
      provider: billingProvider(),
      transactions,
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /billing/cancel
// @desc    Cancel active subscription and downgrade to free tier
// @access  Private
router.post('/cancel', protect, async (req, res, next) => {
  try {
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          plan: 'free',
          subscriptionStatus: 'canceled',
        },
      },
      { new: true }
    ).select('-password');

    res.status(200).json({ success: true, user: updatedUser });
  } catch (error) {
    next(error);
  }
});

export default router;
