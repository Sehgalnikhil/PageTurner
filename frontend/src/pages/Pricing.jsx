import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PiCheckBold,
  PiCrownBold,
  PiSparkleBold,
  PiShieldCheckBold,
  PiArrowRightBold,
  PiBookOpenBold,
  PiFeatherBold,
  PiCaretDownBold,
  PiQuotesBold,
  PiLockOpenBold,
  PiUsersThreeBold,
  PiStarFill,
  PiClockBold,
  PiColumnsBold,
  PiBookmarkSimpleBold,
} from 'react-icons/pi';
import { useSnackbar } from 'notistack';
import Navbar from '../components/Navbar';
import Footer from '../components/layout/Footer';
import { billingService, communityService } from '../services/api';
import { AuthContext } from '../context/AuthContext';
import { useLiveStream } from '../utils/liveEvents';
import { playWaxSealCrack, playPageFlipSound } from '../utils/soundEffects';

const FAQ_ITEMS = [
  {
    q: 'Can I switch plans, switch to annual, or cancel anytime?',
    a: 'Yes. You can upgrade, switch between Monthly and Annual, or downgrade back to Free Reader at any time with a single click—zero lock-in or cancellation fees.',
  },
  {
    q: 'What happens to my highlights, shelf, and margin notes if I downgrade?',
    a: 'Your personal Reading Shelf, saved books, highlights, and margin notes remain yours forever. You simply return to the Free Reader daily AI search quota.',
  },
  {
    q: 'How does Annual billing save 25%?',
    a: 'Annual plans are billed once per year at roughly 9 months of the monthly rate (₹1,799/yr vs ₹2,388/yr for Patron; ₹4,499/yr vs ₹5,988/yr for Curator Host).',
  },
  {
    q: 'How does payment work right now?',
    a: 'When Stripe keys are not configured in local/preview environments, checkout runs in Instant Sandbox Mode so you can test Patron & Curator entitlements immediately without a card. In production, checkout uses encrypted Stripe Checkout.',
  },
  {
    q: 'Does PageTurner show ads or sell reading data?',
    a: 'Never. PageTurner is funded solely by Patron and Curator memberships—no third-party ad networks, sponsored book placements, or tracking pixels.',
  },
  {
    q: 'What extra tools do Curator Hosts get for book clubs?',
    a: 'Curator Hosts can launch private or featured Literary Parlours, configure spoiler-guarded reading schedules and chapter milestones, and publish clonable Reading Lists.',
  },
];

const COMPARISON_ROWS = [
  { category: 'Catalog & Reading', feature: 'Curated Literary Catalog & Discovery', free: 'Full Access', patron: 'Full Access', curator: 'Full Access' },
  { category: 'Catalog & Reading', feature: 'Cloud-Synced My Shelf & Reader Passport', free: 'Included', patron: 'Included', curator: 'Included' },
  { category: 'Catalog & Reading', feature: 'EPUB & PDF Reader, Highlights & Margin Notes', free: 'Chapter Preview', patron: 'Full Access', curator: 'Full Access' },
  { category: 'Catalog & Reading', feature: 'Custom Vintage Ex-Libris Bookplates', free: 'Standard', patron: 'Full Studio', curator: 'Full Studio' },
  { category: 'AI & Personalization', feature: 'AI Literary Search & Mood Curation', free: '5 / day', patron: 'Unlimited', curator: 'Unlimited' },
  { category: 'AI & Personalization', feature: 'Personalized Blind Date with a Book Clues', free: 'Standard', patron: 'Unlimited AI', curator: 'Unlimited AI' },
  { category: 'AI & Personalization', feature: 'PageTurner Wrapped Story Cards', free: 'Summary', patron: 'Full Export', curator: 'Full Export' },
  { category: 'Community & Hosting', feature: 'Literary Parlours & Reading Sprints', free: 'Join up to 2', patron: 'Unlimited', curator: 'Host Private & Featured' },
  { category: 'Community & Hosting', feature: 'Spoiler-Guarded Club Milestones & Schedules', free: '—', patron: 'Participate', curator: 'Create & Moderate' },
  { category: 'Community & Hosting', feature: 'Public & Clonable Reading Lists', free: 'Up to 3', patron: 'Unlimited', curator: 'Featured Placement' },
];

const SUSTAINABILITY_PILLARS = [
  {
    icon: PiSparkleBold,
    title: 'Ad-Free Gemini Curation',
    desc: 'Covers semantic mood search, personalized Blind Date clues, and literary recommendations without sponsored placements or data harvesting.',
  },
  {
    icon: PiBookmarkSimpleBold,
    title: 'Archival Reader & Cloud Sync',
    desc: 'Powers the EPUB/PDF reader, persistent MongoDB Reading Shelf, margin annotations, and high-resolution Wrapped exports across sessions.',
  },
  {
    icon: PiColumnsBold,
    title: 'Live Parlours & Sprints',
    desc: 'Keeps real-time Server-Sent Events, Socratic debate lecterns, and spoiler-guarded book club milestones responsive for every circle.',
  },
];

const READER_FITS = [
  {
    planId: 'free',
    persona: 'Casual Browser',
    fitTitle: 'Exploring your next great read',
    summary: 'Ideal if you want to browse the catalog, save books to My Shelf, join up to two parlours, and run up to 5 AI mood searches a day.',
  },
  {
    planId: 'patron',
    persona: 'Devoted Reader',
    fitTitle: 'Daily deep reading & annotation',
    summary: 'Best for readers who read full EPUB/PDF works in-app, collect highlights and margin notes, export Wrapped cards, and use unlimited AI discovery.',
  },
  {
    planId: 'curator',
    persona: 'Salon & Club Host',
    fitTitle: 'Running reading circles & lists',
    summary: 'Built for organizers hosting private or featured Literary Parlours with chapter milestones, spoiler guards, and clonable reading lists.',
  },
];

const TIER_VISUALS = {
  free: {
    icon: PiBookOpenBold,
    crestBg: 'bg-[#F3EBDD] text-[#5C4A42] border-[#E5D7C2]',
    dailyNote: 'Always free for every reader',
    ctaLabel: 'Start Reading',
    watermark: PiBookOpenBold,
  },
  patron: {
    icon: PiCrownBold,
    crestBg: 'bg-[#8F1738] text-[#F7D8A4] border-[#C6A36A]/60 shadow-md',
    dailyNoteINR: 'Just ₹6.60/day — less than a cup of chai',
    dailyNoteUSD: 'Just $0.20/day for unlimited curation',
    ctaLabel: 'Become a Patron',
    watermark: PiCrownBold,
  },
  curator: {
    icon: PiFeatherBold,
    crestBg: 'bg-[#30231F] text-[#F7D8A4] border-[#C6A36A]/40 shadow-sm',
    dailyNoteINR: 'Built for circle hosts & literary salons',
    dailyNoteUSD: 'Built for circle hosts & literary salons',
    ctaLabel: 'Become a Curator',
    watermark: PiUsersThreeBold,
  },
};

const Pricing = () => {
  const navigate = useNavigate();
  const { user, setUser } = useContext(AuthContext);
  const { enqueueSnackbar } = useSnackbar();

  const [plans, setPlans] = useState([]);
  const [provider, setProvider] = useState('sandbox');
  const [billingCycle, setBillingCycle] = useState('monthly'); // 'monthly' | 'annual'
  const [currency, setCurrency] = useState('INR'); // 'INR' | 'USD'
  const [statusData, setStatusData] = useState(null);
  const [sanctuaryStats, setSanctuaryStats] = useState(null);
  const [loadingPlan, setLoadingPlan] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);

  const loadBillingAndStats = () => {
    billingService
      .getPlans()
      .then((res) => {
        setPlans(res.data?.plans || []);
        setProvider(res.data?.provider || 'sandbox');
      })
      .catch(() => {});

    communityService
      .getStats()
      .then((res) => setSanctuaryStats(res.data || null))
      .catch(() => {});

    if (user) {
      billingService
        .getStatus()
        .then((res) => setStatusData(res.data))
        .catch(() => {});
    }
  };

  useEffect(() => {
    loadBillingAndStats();
  }, [user]);

  useLiveStream({
    'billing:upgraded': () => {
      if (user) {
        billingService
          .getStatus()
          .then((res) => setStatusData(res.data))
          .catch(() => {});
      }
    },
  });

  const currentPlan = statusData?.plan || user?.plan || 'free';

  const handleSelectPlan = async (planId) => {
    if (planId === 'free') return;
    if (!user) {
      enqueueSnackbar('Please sign in to become a Sanctuary Patron.', { variant: 'info' });
      navigate('/login');
      return;
    }

    setLoadingPlan(planId);
    playWaxSealCrack();
    try {
      const selectedPlan = plans.find((p) => p.id === planId);
      const priceValue =
        currency === 'INR'
          ? billingCycle === 'annual'
            ? selectedPlan?.annualINR
            : selectedPlan?.monthlyINR
          : billingCycle === 'annual'
          ? selectedPlan?.annualUSD
          : selectedPlan?.monthlyUSD;

      const razorpayKeyId = import.meta.env.VITE_RAZORPAY_KEY_ID;
      if (razorpayKeyId && typeof window.Razorpay === 'function' && priceValue > 0) {
        const amountInPaise = Math.round(Number(priceValue) * 100);
        const orderRes = await billingService.createRazorpayOrder({
          amount: amountInPaise,
          currency,
          receipt: `pt_${planId}_${Date.now()}`,
          planId,
          billingCycle,
        });

        const { order_id, amount, currency: orderCurrency } = orderRes.data || {};
        if (!order_id) {
          throw new Error('Could not initialize Razorpay order.');
        }

        const rzp = new window.Razorpay({
          key: razorpayKeyId,
          amount,
          currency: orderCurrency,
          name: 'PageTurner Sanctuary',
          description: `${selectedPlan?.name || planId} (${billingCycle})`,
          order_id,
          prefill: {
            name: user.username || '',
            email: user.email || '',
          },
          theme: { color: '#8F1738' },
          modal: {
            ondismiss: () => {
              setLoadingPlan(null);
              enqueueSnackbar('Payment modal closed. No charge was made.', { variant: 'info' });
            },
          },
          handler: async (response) => {
            try {
              const verifyRes = await billingService.verifyRazorpayPayment({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                planId,
                billingCycle,
              });

              if (verifyRes.data?.success) {
                if (verifyRes.data?.user) {
                  const stored = JSON.parse(localStorage.getItem('userInfo') || '{}');
                  const merged = { ...stored, ...verifyRes.data.user };
                  localStorage.setItem('userInfo', JSON.stringify(merged));
                  if (setUser) setUser(merged);
                }
                const statusRes = await billingService.getStatus().catch(() => null);
                if (statusRes?.data) setStatusData(statusRes.data);
                enqueueSnackbar(`Welcome to ${selectedPlan?.name || 'Sanctuary Patron'}! Payment verified.`, {
                  variant: 'success',
                });
              } else {
                enqueueSnackbar('Payment verification failed. Please contact support.', {
                  variant: 'error',
                });
              }
            } catch (verifyErr) {
              enqueueSnackbar(
                verifyErr?.response?.data?.message ||
                  verifyErr.customMessage ||
                  'Payment signature verification failed.',
                { variant: 'error' }
              );
            } finally {
              setLoadingPlan(null);
            }
          },
        });

        rzp.on('payment.failed', (failureResp) => {
          setLoadingPlan(null);
          const reason =
            failureResp?.error?.description ||
            failureResp?.error?.reason ||
            'Payment failed. Please try another method.';
          enqueueSnackbar(reason, { variant: 'error' });
        });

        rzp.open();
        return;
      }

      const res = await billingService.createCheckoutSession({
        planId,
        billingCycle,
        currency,
        frontendUrl: window.location.origin,
      });
      if (res.data?.checkoutUrl) {
        window.location.href = res.data.checkoutUrl;
      }
    } catch (err) {
      enqueueSnackbar(
        err?.response?.data?.message || err.customMessage || 'Could not start checkout session.',
        { variant: 'error' }
      );
      setLoadingPlan(null);
    }
  };

  const handleCancel = async () => {
    try {
      const res = await billingService.cancelSubscription();
      if (res.data?.user) {
        const stored = JSON.parse(localStorage.getItem('userInfo') || '{}');
        const merged = { ...stored, ...res.data.user };
        localStorage.setItem('userInfo', JSON.stringify(merged));
        if (setUser) setUser(merged);
      }
      setStatusData((prev) => ({ ...prev, plan: 'free', subscriptionStatus: 'canceled' }));
      enqueueSnackbar('Subscription canceled. You remain on Free Reader.', { variant: 'info' });
    } catch {
      enqueueSnackbar('Could not cancel subscription.', { variant: 'error' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6EE] text-[#30231F]">
      <Navbar />

      <main className="flex-1 max-w-[1260px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9">
        {/* ============================================================
            1. TWO-COLUMN EDITORIAL PATRON HERO (Cream-to-Blush)
            ============================================================ */}
        <header className="relative rounded-3xl border border-[#E5D7C2] bg-gradient-to-br from-[#FAF6EE] via-[#FDF9F3] to-[#F8E2DF]/75 shadow-[0_12px_40px_rgba(48,35,31,0.06)] overflow-hidden mb-10">
          {/* Delicate Bottom-Left Botanical Flourish */}
          <svg
            aria-hidden="true"
            viewBox="0 0 120 120"
            className="anim-scroll-drift anim-candle-breath absolute bottom-2 left-2 w-24 h-24 text-[#8F1738]/12 pointer-events-none hidden sm:block"
            fill="currentColor"
          >
            <path d="M18 104 C22 76, 36 56, 60 44 C50 66, 36 86, 18 104 Z M14 96 C10 72, 18 52, 34 36 C32 58, 24 78, 14 96 Z M30 108 C48 96, 68 88, 90 88 C70 98, 50 106, 30 108 Z" />
          </svg>
          {/* Floating Dust Motes */}
          <span aria-hidden="true" className="anim-mote-drift absolute top-8 left-1/2 w-2 h-2 rounded-full bg-[#C6A36A]/45 pointer-events-none" />
          <span aria-hidden="true" className="anim-mote-drift absolute bottom-10 left-1/3 w-1.5 h-1.5 rounded-full bg-[#8F1738]/25 pointer-events-none [animation-delay:2s]" />

          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            {/* Left Side: Badge, Heading, Controls */}
            <div className="lg:col-span-7 p-6 sm:p-10 lg:py-11 lg:pl-11 lg:pr-6 text-left relative z-10">
              {/* Guild Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F3EBDD] border border-[#E5D7C2] text-[#8F1738] font-mono text-[10px] font-bold uppercase tracking-[0.18em] mb-4">
                <PiCrownBold className="text-xs text-[#C6A36A]" />
                <span>PageTurner Guild &amp; Patronage</span>
              </div>

              {/* Headline & Italic Burgundy Subtitle */}
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-[44px] font-bold text-[#30231F] tracking-tight leading-[1.12]">
                Support the Sanctuary.
                <span className="anim-gold-shimmer block italic font-normal mt-1">
                  Unlock Deeper Reading.
                </span>
              </h1>

              <p className="text-xs sm:text-[14px] text-[#5C4A42] mt-4 max-w-xl leading-relaxed font-sans">
                Core discovery and the Readers’ Salon remain free forever. Become a Patron for unlimited Gemini curation, full EPUB/PDF reading, and private parlour hosting.
              </p>

              {/* Billing Cycle & Currency Controls */}
              <div className="mt-6 flex items-center gap-3 flex-wrap">
                <div className="inline-flex rounded-full bg-[#F3EBDD] border border-[#E5D7C2] p-1 text-xs shadow-2xs">
                  <button
                    type="button"
                    onClick={() => {
                      playPageFlipSound();
                      setBillingCycle('monthly');
                    }}
                    className={`px-4 py-1.5 rounded-full font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                      billingCycle === 'monthly'
                        ? 'bg-[#8F1738] text-[#FAF6EE] shadow-xs'
                        : 'text-[#5C4A42] hover:text-[#30231F]'
                    }`}
                  >
                    <PiCrownBold className="text-xs" />
                    <span>Monthly</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playPageFlipSound();
                      setBillingCycle('annual');
                    }}
                    className={`px-4 py-1.5 rounded-full font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                      billingCycle === 'annual'
                        ? 'bg-[#8F1738] text-[#FAF6EE] shadow-xs'
                        : 'text-[#5C4A42] hover:text-[#30231F]'
                    }`}
                  >
                    <span>Annual</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F8E2DF] text-[#8F1738] font-bold">
                      Save 25%
                    </span>
                  </button>
                </div>

                <div className="inline-flex rounded-full bg-[#F3EBDD] border border-[#E5D7C2] p-1 text-xs font-mono shadow-2xs">
                  {['INR', 'USD'].map((cur) => (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => setCurrency(cur)}
                      className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                        currency === cur ? 'bg-[#30231F] text-[#FAF6EE] font-bold' : 'text-[#5C4A42]'
                      }`}
                    >
                      {cur === 'INR' ? '₹ INR' : '$ USD'}
                    </button>
                  ))}
                </div>
              </div>

              {provider === 'razorpay' ? (
                <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F8E2DF]/80 border border-[#8F1738]/15 text-[11px] font-medium text-[#570D25]">
                  <PiShieldCheckBold className="text-[#8F1738] text-xs" />
                  <span>Razorpay Standard Checkout Active &bull; Test Mode Ready</span>
                </div>
              ) : provider === 'sandbox' ? (
                <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F8E2DF]/80 border border-[#8F1738]/15 text-[11px] font-medium text-[#570D25]">
                  <PiLockOpenBold className="text-[#8F1738] text-xs" />
                  <span>Instant Sandbox Preview Active &bull; Test Patron upgrade with 1 click</span>
                </div>
              ) : null}

              {/* Live Sanctuary Telemetry Strip (real MongoDB counts) */}
              {sanctuaryStats && (
                <div className="mt-5 pt-4 border-t border-[#E5D7C2]/80 flex flex-wrap items-center gap-4 text-[11px] font-mono text-[#6D5D53]">
                  <span>
                    <strong className="text-[#30231F]">{sanctuaryStats.totalBooks ?? 0}</strong> curated works
                  </span>
                  <span aria-hidden="true">&bull;</span>
                  <span>
                    <strong className="text-[#30231F]">{sanctuaryStats.totalParlours ?? 0}</strong> literary parlours
                  </span>
                  <span aria-hidden="true">&bull;</span>
                  <span>
                    <strong className="text-[#30231F]">{sanctuaryStats.totalReaders ?? 0}</strong> sanctuary readers
                  </span>
                </div>
              )}
            </div>

            {/* Right Side: Premium Literary Still-Life Image */}
            <div className="lg:col-span-5 relative h-64 sm:h-80 lg:h-full lg:min-h-[370px] overflow-hidden group">
              {/* Curved Burgundy Arch Backdrop */}
              <div className="anim-candle-breath absolute -right-10 -top-10 w-72 h-72 rounded-full bg-[#570D25]/15 blur-2xl pointer-events-none" />
              <img
                src="/images/patron_hero_still_life.jpg"
                alt="PageTurner vintage books, e-reader, and warm library desk"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/images/hero_issue_21_craft.jpg';
                }}
                className="anim-cover-zoom w-full h-full object-cover object-center"
              />
              {/* Soft Left Feather Blend into Cream/Blush Hero */}
              <div className="absolute inset-0 bg-gradient-to-r from-[#FAF6EE] via-[#FAF6EE]/20 to-transparent pointer-events-none hidden lg:block" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#FAF6EE]/40 via-transparent to-transparent pointer-events-none lg:hidden" />
            </div>
          </div>
        </header>

        {/* ============================================================
            2. THREE-TIER PRICING CARDS
            ============================================================ */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-7 items-stretch text-left mb-14 pt-2">
          {plans.map((plan, idx) => {
            const isCurrent = currentPlan === plan.id;
            const isPopular = Boolean(plan.popular);
            const visual = TIER_VISUALS[plan.id] || TIER_VISUALS.free;
            const TierIcon = visual.icon;
            const WatermarkIcon = visual.watermark;

            const price =
              currency === 'INR'
                ? billingCycle === 'annual'
                  ? plan.annualINR
                  : plan.monthlyINR
                : billingCycle === 'annual'
                ? plan.annualUSD
                : plan.monthlyUSD;
            const symbol = currency === 'INR' ? '₹' : '$';
            const annualSavings =
              currency === 'INR'
                ? plan.monthlyINR * 12 - plan.annualINR
                : plan.monthlyUSD * 12 - plan.annualUSD;

            const dailyCaption =
              plan.id === 'free'
                ? visual.dailyNote
                : currency === 'INR'
                ? visual.dailyNoteINR
                : visual.dailyNoteUSD;

            return (
              <div
                key={plan.id}
                style={{ '--stagger-index': idx }}
                className={`anim-cascade-in anim-3d-tilt anim-scroll-focus rounded-3xl flex flex-col justify-between relative transition-all duration-300 ${
                  isPopular
                    ? 'anim-border-glow bg-gradient-to-b from-[#FAF6EE] via-[#FFFDF9] to-[#F8E2DF]/75 border-2 border-[#8F1738] shadow-[0_20px_50px_rgba(143,23,56,0.14)] md:-translate-y-2'
                    : 'bg-[#FFFDF9] border border-[#E5D7C2] shadow-[0_4px_20px_rgba(48,35,31,0.04)] hover:border-[#C6A36A]/70'
                }`}
              >
                {/* Floating MOST POPULAR Pill on Featured Card */}
                {isPopular && (
                  <div className="anim-ribbon-sway anim-wax-halo absolute -top-3.5 left-1/2 -translate-x-1/2 z-20 px-4 py-1 rounded-full bg-gradient-to-r from-[#570D25] via-[#8F1738] to-[#570D25] text-[#FAF6EE] font-mono text-[10px] font-bold uppercase tracking-[0.16em] shadow-md inline-flex items-center gap-1.5 whitespace-nowrap">
                    <PiStarFill className="text-[#C6A36A] text-[10px]" />
                    <span>Most Popular</span>
                  </div>
                )}

                {/* Subtle Bottom-Right Decorative Watermark */}
                <WatermarkIcon
                  aria-hidden="true"
                  className={`absolute bottom-4 right-5 text-6xl pointer-events-none ${
                    isPopular ? 'text-[#8F1738]/10' : 'text-[#C6A36A]/12'
                  }`}
                />

                <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between relative z-10">
                  <div>
                    {/* Icon Crest & Tier Badge */}
                    <div className="flex items-center justify-between gap-2 mb-5">
                      <div className={`w-11 h-11 rounded-full border flex items-center justify-center text-lg ${visual.crestBg}`}>
                        <TierIcon />
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-[10.5px] font-mono font-semibold border ${
                          isPopular
                            ? 'bg-white text-[#8F1738] border-[#8F1738]/25'
                            : 'bg-[#F8E2DF]/60 text-[#8F1738] border-[#E5D7C2]'
                        }`}
                      >
                        {plan.badge}
                      </span>
                    </div>

                    <h2 className="font-serif text-2xl font-bold text-[#30231F]">{plan.name}</h2>
                    <p className="text-xs font-serif italic text-[#7B695F] mt-1">{plan.tagline}</p>

                    {/* Framed Price Box */}
                    <div
                      className={`my-5 p-4 rounded-2xl border ${
                        isPopular
                          ? 'bg-white/85 border-[#8F1738]/20'
                          : 'bg-[#F3EBDD]/65 border-[#E5D7C2]'
                      }`}
                    >
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-serif text-4xl font-bold text-[#30231F]">
                          {symbol}
                          {price.toLocaleString()}
                        </span>
                        <span className="text-xs text-[#7B695F]">
                          {price === 0 ? 'forever' : billingCycle === 'annual' ? '/ year' : '/ month'}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-[#8F1738] mt-1.5">
                        {billingCycle === 'annual' && annualSavings > 0
                          ? `Save ${symbol}${annualSavings.toLocaleString()}/year with annual billing`
                          : dailyCaption}
                      </p>
                    </div>

                    {/* Feature List */}
                    <ul className="space-y-2.5 text-xs text-[#30231F]">
                      {plan.features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="w-4 h-4 rounded-full bg-[#8F1738]/10 text-[#8F1738] flex items-center justify-center flex-shrink-0 mt-0.5">
                            <PiCheckBold className="text-[10px]" />
                          </span>
                          <span className="leading-snug">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Action CTA */}
                  <div className="mt-8 pt-4 border-t border-[#E5D7C2]/70">
                    {isCurrent ? (
                      <div className="space-y-2">
                        <div className="w-full py-2.5 rounded-full bg-[#2D5A3C]/10 text-[#2D5A3C] border border-[#2D5A3C]/30 text-xs font-bold text-center">
                          ✓ Current Active Plan
                        </div>
                        {plan.id !== 'free' && (
                          <button
                            type="button"
                            onClick={handleCancel}
                            className="w-full py-1.5 text-[11px] text-[#7B695F] hover:text-[#8F1738] cursor-pointer"
                          >
                            Downgrade to Free Reader
                          </button>
                        )}
                      </div>
                    ) : plan.id === 'free' ? (
                      <button
                        type="button"
                        onClick={() => navigate('/')}
                        className="px-6 py-2.5 rounded-full bg-[#FFFDF9] hover:bg-[#F3EBDD] border border-[#8F1738]/30 text-[#30231F] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-all"
                      >
                        <span>{visual.ctaLabel}</span>
                        <PiArrowRightBold className="text-xs text-[#8F1738]" />
                      </button>
                    ) : isPopular ? (
                      <button
                        type="button"
                        disabled={loadingPlan === plan.id}
                        onClick={() => handleSelectPlan(plan.id)}
                        className="foil-sheen anim-spring-press px-6 py-3 rounded-full bg-gradient-to-r from-[#8F1738] to-[#570D25] hover:from-[#9E1C40] hover:to-[#66112C] text-[#FAF6EE] text-xs font-semibold inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(143,23,56,0.3)] cursor-pointer transition-all"
                      >
                        <PiSparkleBold className="text-[#C6A36A]" />
                        <span>
                          {loadingPlan === plan.id ? 'Preparing Checkout...' : visual.ctaLabel}
                        </span>
                        <PiArrowRightBold />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={loadingPlan === plan.id}
                        onClick={() => handleSelectPlan(plan.id)}
                        className="px-6 py-2.5 rounded-full bg-[#FFFDF9] hover:bg-[#F3EBDD] border border-[#8F1738]/30 text-[#30231F] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-all active:scale-95"
                      >
                        <span>
                          {loadingPlan === plan.id ? 'Preparing Checkout...' : visual.ctaLabel}
                        </span>
                        <PiArrowRightBold className="text-xs text-[#8F1738]" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        {/* ============================================================
            3. WHICH TIER FITS YOUR READING? (Editorial Persona Guide)
            ============================================================ */}
        <section className="mb-12 text-left">
          <div className="mb-5">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8F1738] font-bold">
              Membership Guide
            </span>
            <h2 className="font-serif text-2xl font-bold text-[#30231F] mt-1">
              Which Tier Fits Your Reading?
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {READER_FITS.map((fit) => (
              <div
                key={fit.planId}
                className="rounded-2xl bg-[#FFFDF9] border border-[#E5D7C2] p-5 flex flex-col justify-between hover:border-[#C6A36A] transition-colors"
              >
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#F3EBDD] text-[#8F1738] font-mono text-[10px] font-semibold uppercase tracking-wider mb-2.5">
                    {fit.persona}
                  </span>
                  <h3 className="font-serif text-base font-bold text-[#30231F]">
                    {fit.fitTitle}
                  </h3>
                  <p className="text-xs text-[#5C4A42] leading-relaxed mt-2">
                    {fit.summary}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#E5D7C2]/60 flex items-center justify-between text-[11px] font-mono text-[#7B695F]">
                  <span>Recommended tier</span>
                  <span className="font-bold text-[#8F1738] uppercase">{fit.planId}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ============================================================
            4. WHAT YOUR PATRONAGE SUSTAINS
            ============================================================ */}
        <section className="rounded-3xl bg-[#F3EBDD]/70 border border-[#E5D7C2] p-6 sm:p-8 mb-12 text-left">
          <div className="max-w-2xl mb-6">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8F1738] font-bold">
              Reader-Funded Sanctuary
            </span>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#30231F] mt-1">
              What Your Membership Sustains
            </h2>
            <p className="text-xs text-[#5C4A42] mt-1.5 leading-relaxed">
              PageTurner has no display ads, sponsored book rankings, or third-party trackers. Memberships directly cover infrastructure and AI curation costs.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {SUSTAINABILITY_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-2xl bg-[#FFFDF9] border border-[#E5D7C2] p-5"
                >
                  <div className="w-9 h-9 rounded-full bg-[#F8E2DF] text-[#8F1738] flex items-center justify-center mb-3">
                    <Icon className="text-base" />
                  </div>
                  <h3 className="font-serif text-sm font-bold text-[#30231F]">{pillar.title}</h3>
                  <p className="text-xs text-[#5C4A42] leading-relaxed mt-1.5">{pillar.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ============================================================
            5. COMPARE SANCTUARY PRIVILEGES MATRIX
            ============================================================ */}
        <section className="scroll-reveal-card rounded-3xl bg-[#FFFDF9] border border-[#E5D7C2] p-6 sm:p-8 mb-12 text-left shadow-2xs">
          <div className="mb-5 pb-3 border-b border-[#E5D7C2] flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="font-serif text-xl font-bold text-[#30231F]">
                Compare Sanctuary Privileges
              </h2>
              <p className="text-xs text-[#7B695F] mt-0.5">
                Every tier includes access to our curated catalog and warm reading interface.
              </p>
            </div>
            <span className="text-[11px] font-mono text-[#8F1738] font-semibold">
              {currency === 'INR' ? 'Prices shown in INR (₹)' : 'Prices shown in USD ($)'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E5D7C2] text-[#7B695F] font-mono uppercase text-[10px]">
                  <th className="py-3 pr-4 text-left">Privilege</th>
                  <th className="py-3 px-4 text-center">Free Reader</th>
                  <th className="py-3 px-4 text-center text-[#8F1738] font-bold">Sanctuary Patron</th>
                  <th className="py-3 pl-4 text-center">Curator Host</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5D7C2]/60">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-[#FAF6EE] transition-colors">
                    <td className="py-3 pr-4">
                      <span className="block font-medium text-[#30231F]">{row.feature}</span>
                      <span className="text-[10px] font-mono text-[#8A796D]">{row.category}</span>
                    </td>
                    <td className="py-3 px-4 text-center text-[#7B695F]">{row.free}</td>
                    <td className="py-3 px-4 text-center font-semibold text-[#8F1738]">{row.patron}</td>
                    <td className="py-3 pl-4 text-center font-medium text-[#30231F]">{row.curator}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ============================================================
            6. LIVE MEMBERSHIP & BILLING LEDGER (Signed-in Users)
            ============================================================ */}
        {user && statusData && (
          <section className="rounded-3xl bg-[#FFFDF9] border border-[#E5D7C2] p-6 sm:p-8 mb-12 text-left shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-5 border-b border-[#E5D7C2]">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8F1738] font-bold">
                  Your Account Ledger
                </span>
                <h2 className="font-serif text-xl font-bold text-[#30231F] mt-0.5">
                  Active Membership &amp; Billing History
                </h2>
              </div>
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F3EBDD] border border-[#E5D7C2] text-xs font-mono font-semibold text-[#30231F]">
                <PiClockBold className="text-[#8F1738]" />
                <span>
                  Plan: <strong className="uppercase text-[#8F1738]">{currentPlan}</strong>
                </span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="rounded-2xl bg-[#FAF6EE] border border-[#E5D7C2] p-4">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#7B695F]">
                  Subscription Status
                </span>
                <p className="font-serif text-base font-bold text-[#30231F] mt-1 capitalize">
                  {statusData.subscriptionStatus || (currentPlan === 'free' ? 'Free Tier' : 'Active')}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FAF6EE] border border-[#E5D7C2] p-4">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#7B695F]">
                  Billing Cycle / Renewal
                </span>
                <p className="font-serif text-base font-bold text-[#30231F] mt-1 capitalize">
                  {currentPlan === 'free'
                    ? 'No recurring charge'
                    : `${statusData.billingCycle || 'monthly'}${
                        statusData.currentPeriodEnd
                          ? ` • ${new Date(statusData.currentPeriodEnd).toLocaleDateString()}`
                          : ''
                      }`}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FAF6EE] border border-[#E5D7C2] p-4">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#7B695F]">
                  AI Searches Used Today
                </span>
                <p className="font-serif text-base font-bold text-[#30231F] mt-1">
                  {statusData.aiQueriesToday ?? 0}{' '}
                  <span className="text-xs font-sans font-normal text-[#7B695F]">
                    {currentPlan === 'free' ? '/ 5 daily limit' : '(Unlimited)'}
                  </span>
                </p>
              </div>
            </div>

            {Array.isArray(statusData.transactions) && statusData.transactions.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#E5D7C2] text-[#7B695F] font-mono uppercase text-[10px]">
                      <th className="py-2.5 pr-4 text-left">Date</th>
                      <th className="py-2.5 px-4 text-left">Plan / Item</th>
                      <th className="py-2.5 px-4 text-left">Amount</th>
                      <th className="py-2.5 pl-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5D7C2]/60">
                    {statusData.transactions.map((tx) => (
                      <tr key={tx._id}>
                        <td className="py-2.5 pr-4 font-mono text-[#5C4A42]">
                          {tx.createdAt ? new Date(tx.createdAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-[#30231F] capitalize">
                          {tx.planId || tx.type || 'Membership'} ({tx.billingCycle || 'monthly'})
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[#30231F]">
                          {tx.currency === 'USD' ? '$' : '₹'}
                          {Number(tx.amount || 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 pl-4 text-right">
                          <span className="px-2 py-0.5 rounded-full bg-[#2D5A3C]/10 text-[#2D5A3C] font-mono text-[10px] font-semibold uppercase">
                            {tx.status || 'paid'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-[#7B695F] font-serif italic">
                No past membership transactions recorded on your ledger yet.
              </p>
            )}
          </section>
        )}

        {/* ============================================================
            4. LITERARY QUOTE & FAQ ACCORDION
            ============================================================ */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-left mb-8">
          <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-[#8F1738] to-[#570D25] text-[#FAF6EE] p-7 shadow-sm relative overflow-hidden">
            <PiQuotesBold className="text-3xl text-[#C6A36A]/60 mb-3" />
            <blockquote className="font-serif italic text-lg leading-relaxed">
              “A library is not a luxury, but one of the necessities of life.”
            </blockquote>
            <p className="font-mono text-[11px] text-[#C6A36A] mt-4">
              — Henry Ward Beecher &bull; PageTurner Sanctuary
            </p>
          </div>

          <div className="lg:col-span-7 rounded-3xl bg-[#FFFDF9] border border-[#E5D7C2] p-6 space-y-2.5">
            <h3 className="font-serif font-bold text-base text-[#30231F] mb-2">
              Frequently Asked Questions
            </h3>
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-[#E5D7C2] bg-[#FAF6EE]/70 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-4 py-3 text-left text-xs font-semibold text-[#30231F] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <PiCaretDownBold
                      className={`text-xs text-[#8F1738] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="px-4 pb-3 text-xs text-[#5C4A42] leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Trust Footer */}
        <div className="text-center text-xs text-[#7B695F] flex items-center justify-center gap-2">
          <PiShieldCheckBold className="text-base text-[#8F1738]" />
          <span>Encrypted checkout &bull; Cancel anytime &bull; Instant Patron Wax Seal activation</span>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Pricing;
