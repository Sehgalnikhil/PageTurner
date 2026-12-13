import { User } from '../models/userModel.js';

const PLAN_RANK = {
  free: 0,
  patron: 1,
  curator: 2,
};

const FREE_DAILY_AI_LIMIT = 5;

export const effectivePlan = (user) => user?.adminPlanOverride ?? user?.plan ?? 'free';

/**
 * Middleware requiring a minimum subscription tier ('patron' or 'curator').
 */
export const requirePlan = (minPlan = 'patron') => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required.' });
      }
      const userPlan = effectivePlan(req.user);
      if ((PLAN_RANK[userPlan] || 0) < (PLAN_RANK[minPlan] || 1) && req.user.role !== 'admin') {
        return res.status(403).json({
          code: 'PLAN_UPGRADE_REQUIRED',
          requiredPlan: minPlan,
          currentPlan: userPlan,
          message: `This feature requires the ${minPlan === 'curator' ? 'Curator Host' : 'Sanctuary Patron'} membership.`,
        });
      }
      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Optional soft-quota tracker for AI Discovery endpoints.
 * Free users get FREE_DAILY_AI_LIMIT queries/day; Patron+ and Admins are unlimited.
 */
export const checkAiQuota = async (req, res, next) => {
  try {
    if (!req.user) {
      return next(); // Anonymous browsing allowed on public search
    }
    if (req.user.role === 'admin' || (PLAN_RANK[effectivePlan(req.user)] || 0) >= 1) {
      return next();
    }

    const user = await User.findById(req.user._id);
    if (!user) return next();

    const now = new Date();
    const lastReset = user.aiQueriesResetAt ? new Date(user.aiQueriesResetAt) : new Date(0);
    const sameDay =
      now.getUTCFullYear() === lastReset.getUTCFullYear() &&
      now.getUTCMonth() === lastReset.getUTCMonth() &&
      now.getUTCDate() === lastReset.getUTCDate();

    if (!sameDay) {
      user.aiQueriesToday = 0;
      user.aiQueriesResetAt = now;
    }

    if (user.aiQueriesToday >= FREE_DAILY_AI_LIMIT) {
      return res.status(429).json({
        code: 'AI_QUOTA_EXCEEDED',
        limit: FREE_DAILY_AI_LIMIT,
        message: `You have reached your ${FREE_DAILY_AI_LIMIT} free daily AI curator queries. Upgrade to Sanctuary Patron for unlimited discovery.`,
      });
    }

    user.aiQueriesToday += 1;
    await user.save();
    next();
  } catch (error) {
    next(error);
  }
};
