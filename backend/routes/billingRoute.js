import express from 'express';
import { User } from '../models/userModel.js';
import { Transaction } from '../models/transactionModel.js';
import { protect } from '../middleware/authMiddleware.js';
import { effectivePlan } from '../middleware/entitlementMiddleware.js';
import { paymentService, PLANS } from '../services/paymentService.js';

const router = express.Router();

const billingProvider = () => paymentService.isStripeConfigured()
  ? 'stripe'
  : process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
    ? 'razorpay'
    : 'unavailable';

// @route   GET /billing/plans
// @desc    Get membership plans & feature matrix
// @access  Public
router.get('/plans', (req, res) => {
  res.status(200).json({
    provider: billingProvider(),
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

// @route   POST /billing/create-checkout-session
// @desc    Start Stripe subscription checkout
// @access  Private
router.post('/create-checkout-session', protect, async (req, res, next) => {
  try {
    const { planId = 'patron', billingCycle = 'monthly', currency = 'INR', frontendUrl } = req.body || {};

    if (!['patron', 'curator'].includes(planId)) {
      return res.status(400).json({ message: 'Invalid paid plan selected.' });
    }

    if (!paymentService.isStripeConfigured()) {
      return res.status(503).json({ message: 'Stripe checkout is unavailable.' });
    }

    const session = await paymentService.createCheckoutSession({
      user: req.user,
      planId,
      billingCycle,
      currency,
      frontendUrl,
    });

    await Transaction.create({
      userId: req.user._id,
      provider: session.provider,
      sessionId: session.sessionId,
      type: 'subscription',
      plan: planId,
      billingCycle,
      amount: session.amount,
      currency: session.currency,
      status: 'pending',
    });

    res.status(200).json(session);
  } catch (error) {
    next(error);
  }
});

router.get('/checkout-session/:id', protect, async (req, res, next) => {
  try {
    const transaction = await Transaction.findOne({
      sessionId: req.params.id,
      userId: req.user._id,
      provider: 'stripe',
    }).select('status plan').lean();

    if (!transaction) {
      return res.status(404).json({ message: 'Checkout session not found.' });
    }

    return res.json(transaction);
  } catch (error) {
    next(error);
  }
});

// @route   POST /billing/create-portal-session
// @desc    Create Stripe Customer Portal session (or return pricing URL in sandbox)
// @access  Private
router.post('/create-portal-session', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('stripeCustomerId').lean();
    const portal = await paymentService.createPortalSession({
      customerId: user?.stripeCustomerId,
      returnUrl: req.body?.returnUrl,
    });
    res.status(200).json(portal);
  } catch (error) {
    next(error);
  }
});

// @route   POST /billing/cancel
// @desc    Cancel subscription in sandbox or downgrade at period end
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

// @route   POST /billing/webhook
// @desc    Stripe Webhook receiver for subscription lifecycle events
// @access  Public (Stripe signature verified)
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);

    if (!webhookSecret) return res.sendStatus(503);
    const signature = req.headers['stripe-signature'];
    if (!signature || !paymentService.verifyStripeSignature(rawBody, signature, webhookSecret)) {
      return res.status(400).send('Invalid Stripe webhook signature');
    }

    const event = typeof req.body === 'string' || Buffer.isBuffer(req.body) ? JSON.parse(rawBody) : req.body;

    if (event.type === 'checkout.session.completed') {
      const session = event.data?.object || {};
      const { userId, planId = 'patron', billingCycle = 'monthly' } = session.metadata || {};

      if (userId) {
        const periodEnd = new Date();
        periodEnd.setDate(periodEnd.getDate() + (billingCycle === 'annual' ? 365 : 30));

        await User.findByIdAndUpdate(userId, {
          $set: {
            plan: planId,
            subscriptionStatus: 'active',
            billingCycle,
            stripeCustomerId: session.customer || '',
            stripeSubscriptionId: session.subscription || '',
            currentPeriodEnd: periodEnd,
          },
          $addToSet: {
            badges: planId === 'curator' ? 'Grand Curator' : 'Sanctuary Patron',
          },
        });

        await Transaction.findOneAndUpdate(
          { sessionId: session.id },
          { $set: { status: 'completed' } }
        );
      }
    } else if (event.type === 'customer.subscription.deleted') {
      const sub = event.data?.object || {};
      if (sub.id) {
        await User.findOneAndUpdate(
          { stripeSubscriptionId: sub.id },
          { $set: { plan: 'free', subscriptionStatus: 'canceled' } }
        );
      }
    }

    res.status(200).json({ received: true });
  } catch (err) {
    console.error('Webhook processing error:', err.message);
    res.status(400).send(`Webhook Error: ${err.message}`);
  }
});

export default router;
