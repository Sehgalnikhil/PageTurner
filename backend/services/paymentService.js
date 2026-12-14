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
}

export const paymentService = new PaymentService();
export default paymentService;
