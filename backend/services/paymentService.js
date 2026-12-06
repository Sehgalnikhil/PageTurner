import crypto from 'crypto';

export const PLANS = [
  {
    id: 'free',
    name: 'Free Reader',
    tagline: 'Begin your personal reading sanctuary',
    monthlyUSD: 0,
    annualUSD: 0,
    monthlyINR: 0,
    annualINR: 0,
    badge: 'Reader',
    features: [
      'Browse full 50+ curated literary catalog',
      'My Shelf & Personal Reader Passport',
      'Join up to 2 Literary Parlours',
      '5 AI Literary Curator searches per day',
      'Sanctuary Edition chapter previewer',
    ],
  },
  {
    id: 'patron',
    name: 'Sanctuary Patron',
    tagline: 'For devoted readers & nocturnal scholars',
    monthlyUSD: 6,
    annualUSD: 54,
    monthlyINR: 199,
    annualINR: 1799,
    badge: 'Patron Seal',
    popular: true,
    features: [
      'Unlimited AI Literary Search & Mood Recommendations',
      'Unlimited Personalized Blind Date with a Book clues',
      'Full EPUB/PDF Reader with unlimited Highlights & Margin Notes',
      'Shareable PageTurner Wrapped story cards',
      'Join unlimited Literary Parlours & Reading Sprints',
      'Gold & Burgundy Patron Wax Seal on your profile',
    ],
  },
  {
    id: 'curator',
    name: 'Curator Host',
    tagline: 'Lead book clubs, parlours & literary circles',
    monthlyUSD: 15,
    annualUSD: 135,
    monthlyINR: 499,
    annualINR: 4499,
    badge: 'Grand Curator',
    features: [
      'Everything in Sanctuary Patron',
      'Host private & featured Literary Parlours',
      'Spoiler-guarded Reading Schedules & Club Milestones',
      'Curate unlimited public & clonable Reading Lists',
      'Priority placement in Readers’ Salon Discovery',
    ],
  },
];

class PaymentService {
  isStripeConfigured() {
    return Boolean(process.env.STRIPE_SECRET_KEY);
  }

  getPlan(planId) {
    return PLANS.find((p) => p.id === planId) || PLANS[0];
  }

  getPriceAmount(planId, billingCycle = 'monthly', currency = 'INR') {
    const plan = this.getPlan(planId);
    if (currency === 'INR') {
      return billingCycle === 'annual' ? plan.annualINR : plan.monthlyINR;
    }
    return billingCycle === 'annual' ? plan.annualUSD : plan.monthlyUSD;
  }

  /**
   * Create a Stripe Checkout Session via REST API, or a local Sandbox session if Stripe keys are absent.
   */
  async createCheckoutSession({ user, planId, billingCycle = 'monthly', currency = 'INR', frontendUrl }) {
    const plan = this.getPlan(planId);
    const amount = this.getPriceAmount(planId, billingCycle, currency);
    const baseFrontend = frontendUrl || process.env.FRONTEND_URL || 'http://localhost:5173';

    if (this.isStripeConfigured()) {
      const unitAmount = Math.round(amount * 100);
      const interval = billingCycle === 'annual' ? 'year' : 'month';

      const params = new URLSearchParams();
      params.append('mode', 'subscription');
      params.append('customer_email', user.email);
      params.append(
        'success_url',
        `${baseFrontend}/billing/success?session_id={CHECKOUT_SESSION_ID}&plan=${plan.id}&cycle=${billingCycle}`
      );
      params.append('cancel_url', `${baseFrontend}/billing/cancel`);
      params.append('line_items[0][price_data][currency]', currency.toLowerCase());
      params.append('line_items[0][price_data][product_data][name]', `PageTurner ${plan.name}`);
      params.append('line_items[0][price_data][product_data][description]', plan.tagline);
      params.append('line_items[0][price_data][unit_amount]', String(unitAmount));
      params.append('line_items[0][price_data][recurring][interval]', interval);
      params.append('line_items[0][quantity]', '1');
      params.append('metadata[userId]', String(user._id));
      params.append('metadata[planId]', plan.id);
      params.append('metadata[billingCycle]', billingCycle);

      const resp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params,
      });

      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(`Stripe Checkout error (${resp.status}): ${errText}`);
      }

      const session = await resp.json();
      return {
        provider: 'stripe',
        sessionId: session.id,
        checkoutUrl: session.url,
        amount,
        currency,
      };
    }

    // Local / Staging Sandbox Checkout
    const sandboxSessionId = `sbx_${crypto.randomBytes(8).toString('hex')}`;
    return {
      provider: 'sandbox',
      sessionId: sandboxSessionId,
      checkoutUrl: `${baseFrontend}/billing/success?session_id=${sandboxSessionId}&plan=${plan.id}&cycle=${billingCycle}&sandbox=1`,
      amount,
      currency,
    };
  }

  /**
   * Create a Stripe Customer Portal Session for self-serve billing management.
   */
  async createPortalSession({ customerId, returnUrl }) {
    if (!this.isStripeConfigured() || !customerId) {
      return {
        provider: 'sandbox',
        url: returnUrl || 'http://localhost:5173/pricing',
      };
    }

    const params = new URLSearchParams();
    params.append('customer', customerId);
    params.append('return_url', returnUrl || 'http://localhost:5173/pricing');

    const resp = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params,
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Stripe Portal error (${resp.status}): ${errText}`);
    }

    const portal = await resp.json();
    return { provider: 'stripe', url: portal.url };
  }

  /**
   * Verify Stripe webhook signature using HMAC-SHA256.
   */
  verifyStripeSignature(rawBody, signatureHeader, webhookSecret) {
    if (!signatureHeader || !webhookSecret) return false;
    const parts = signatureHeader.split(',').reduce((acc, item) => {
      const [k, v] = item.split('=');
      acc[k] = v;
      return acc;
    }, {});

    if (!parts.t || !parts.v1) return false;
    const payload = `${parts.t}.${rawBody}`;
    const expected = crypto.createHmac('sha256', webhookSecret).update(payload).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));
  }
}

export const paymentService = new PaymentService();
export default paymentService;
