import { readAuthSession, writeAuthSession } from '../utils/authSession';
import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { PiArrowRight, PiBookOpen, PiCheck, PiCrown, PiFeather, PiShieldCheck } from 'react-icons/pi';
import { useSnackbar } from 'notistack';
import Navbar from '../components/Navbar';
import BookCoverStack from '../components/home/BookCoverStack';
import { CommunityDialog } from '../components/community/CommunityUI';
import Footer from '../components/layout/Footer';
import { billingService } from '../services/api';
import { AuthContext } from '../context/AuthContext';
import { useLiveStream } from '../utils/liveEvents';
import { playWaxSealCrack, playPageFlipSound } from '../utils/soundEffects';

const FAQ_ITEMS = [
  {
    q: 'How do I change my membership?',
    a: 'Choose a plan and billing period above. To cancel a paid plan, open Your membership and use the cancellation option on your current plan.',
  },
  {
    q: 'What happens to my highlights, shelf, and margin notes if I downgrade?',
    a: 'Your personal Reading Shelf, saved books, highlights, and margin notes remain yours forever. You simply return to the Free Reader daily AI search quota.',
  },
  {
    q: 'How does annual billing work?',
    a: 'Annual plans are billed once per year. Select Annual to see the price and savings in your chosen currency.',
  },
  {
    q: 'When does paid access start?',
    a: 'Checkout uses the configured payment provider. Your membership updates after the payment is verified.',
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

const tierActions = {
  free: { icon: PiBookOpen, label: 'Browse the library' },
  patron: { icon: PiCrown, label: 'Choose Patron' },
  curator: { icon: PiFeather, label: 'Choose Curator' },
};

function formatPrice(value, currency) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency', currency, maximumFractionDigits: 2, minimumFractionDigits: 0,
  }).format(value);
}

const Pricing = () => {
  const navigate = useNavigate();
  const { user, setUser } = useContext(AuthContext);
  const { enqueueSnackbar } = useSnackbar();

  const [plans, setPlans] = useState([]);
  const [provider, setProvider] = useState(null);
  const [serverRazorpayKey, setServerRazorpayKey] = useState(null);
  const [billingCycle, setBillingCycle] = useState('monthly'); // 'monthly' | 'annual'
  const [currency, setCurrency] = useState('INR'); // 'INR' | 'USD'
  const [statusData, setStatusData] = useState(null);
  const [plansError, setPlansError] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState(null);


  const loadPlans = () => {
    setPlansError(false);
    billingService.getPlans().then(({ data }) => {
      setPlans(data.plans || []);
      setProvider(data.provider || 'unavailable');
      if (data.razorpayKeyId) setServerRazorpayKey(data.razorpayKeyId);
    }).catch(() => setPlansError(true));
  };

  const userId = user?._id;
  const accountPlan = user?.plan;
  useEffect(loadPlans, []);
  useEffect(() => {
    let active = true;
    if (userId) {
      billingService.getStatus().then(({ data }) => {
        if (active) setStatusData(data);
      }).catch(() => {});
    } else {
      setStatusData(null);
    }
    return () => { active = false; };
  }, [userId, accountPlan]);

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
      enqueueSnackbar('Sign in to choose a paid membership.', { variant: 'info' });
      navigate('/login');
      return;
    }

    if (!provider || provider === 'unavailable') {
      enqueueSnackbar('Checkout is unavailable right now.', { variant: 'info' });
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

      // Ensure Razorpay checkout script is loaded even on slow connections
      if (provider === 'razorpay' && typeof window.Razorpay !== 'function') {
        await new Promise((resolve, reject) => {
          const existing = document.querySelector('script[src*="checkout.razorpay.com"]');
          if (existing && typeof window.Razorpay === 'function') return resolve();
          const s = document.createElement('script');
          s.src = 'https://checkout.razorpay.com/v1/checkout.js';
          s.onload = resolve;
          s.onerror = () => reject(new Error('Could not load Razorpay checkout script.'));
          document.head.appendChild(s);
        });
      }

      const razorpayKeyId = import.meta.env.VITE_RAZORPAY_KEY_ID || serverRazorpayKey;
      if (provider === 'razorpay' && (!razorpayKeyId || typeof window.Razorpay !== 'function')) {
        throw new Error('Razorpay checkout is unavailable right now.');
      }
      if (provider === 'razorpay' && razorpayKeyId && typeof window.Razorpay === 'function' && priceValue > 0) {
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
                  const stored = JSON.parse(readAuthSession() || '{}');
                  const merged = { ...stored, ...verifyRes.data.user };
                  writeAuthSession(merged);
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

      throw new Error('Razorpay checkout is currently unavailable.');
    } catch (err) {
      enqueueSnackbar(
        err?.response?.data?.message || err.customMessage || err.message || 'Could not start checkout session.',
        { variant: 'error' }
      );
      setLoadingPlan(null);
    }
  };

  const handleCancel = async () => {
    setCanceling(true);
    try {
      const res = await billingService.cancelSubscription();
      if (res.data?.user) {
        const stored = JSON.parse(readAuthSession() || '{}');
        const merged = { ...stored, ...res.data.user };
        writeAuthSession(merged);
        if (setUser) setUser(merged);
      }
      const { data } = await billingService.getStatus().catch(() => ({}));
      setStatusData(data || null);
      setConfirmCancel(false);
      enqueueSnackbar('Subscription canceled.', { variant: 'info' });
    } catch {
      enqueueSnackbar('Could not cancel subscription.', { variant: 'error' });
    } finally {
      setCanceling(false);
    }
  };

  const format = (amount) => formatPrice(amount, currency);
  const currentName = plans.find((plan) => plan.id === currentPlan)?.name || currentPlan;
  const checkoutAvailable = provider && provider !== 'unavailable';

  return (
    <div className="library-route membership-page">
      <Navbar />
      <main className="edition-container">
        <header className="membership-hero">
          <div>
            <h1>Membership</h1>
            <p>Browse the catalog and save to your shelf for free. Compare plans for full-book reading, AI discovery, and hosting reading circles.</p>
            <div className="membership-links">
              <a className="edition-button edition-primary" href="#membership-plans">View plans <PiArrowRight /></a>
              {user && statusData && <a className="edition-button" href="#membership-account">Your membership</a>}
            </div>
          </div>
          <div className="membership-covers" aria-hidden="true">
            <BookCoverStack books={['pachinko', 'the-shadow-of-the-wind', 'circe']} />
          </div>
        </header>

        <section id="membership-plans" className="membership-section" aria-labelledby="membership-plans-title">
          <div className="membership-section-heading">
            <h2 id="membership-plans-title">Choose a plan</h2>
            <div className="membership-controls">
              <div className="edition-segments" role="group" aria-label="Billing period">
                {['monthly', 'annual'].map((cycle) => <button type="button" key={cycle} aria-pressed={billingCycle === cycle}
                  onClick={() => { playPageFlipSound(); setBillingCycle(cycle); }}>{cycle === 'monthly' ? 'Monthly' : 'Annual'}</button>)}
              </div>
              <label>Currency <select value={currency} onChange={(event) => setCurrency(event.target.value)}>
                <option value="INR">INR (₹)</option><option value="USD">USD ($)</option>
              </select></label>
            </div>
          </div>
          {plansError && <p className="edition-note" role="alert">Membership plans could not load. <button type="button" className="edition-button" onClick={loadPlans}>Retry</button></p>}
          {!plansError && !provider && <p className="edition-note" role="status">Loading membership plans…</p>}
          {provider === 'unavailable' && <p className="edition-note" role="status">Paid checkout is currently unavailable.</p>}
          <div className="membership-plans">
            {plans.map((plan) => {
              const action = tierActions[plan.id] || tierActions.free;
              const Icon = action.icon;
              const isFree = plan.id === 'free';
              const isCurrent = Boolean(user && currentPlan === plan.id);
              const monthly = currency === 'INR' ? plan.monthlyINR : plan.monthlyUSD;
              const annual = currency === 'INR' ? plan.annualINR : plan.annualUSD;
              const price = billingCycle === 'annual' ? annual : monthly;
              const savings = monthly * 12 - annual;
              return <article className="edition-panel membership-plan" data-featured={Boolean(plan.popular)} key={plan.id}>
                <div className="membership-plan-mark"><Icon aria-hidden="true" />
                  {isCurrent && <span>Current plan</span>}
                </div>
                <h3>{plan.name}</h3>
                <p>{plan.tagline}</p>
                <div className="membership-price"><strong>{format(price)}</strong>{!isFree && <span> / {billingCycle === 'annual' ? 'year' : 'month'}</span>}</div>
                {billingCycle === 'annual' && savings > 0 && <p className="membership-savings">Save {format(savings)} per year</p>}
                <ul>{plan.features?.map((feature) => <li key={feature}><PiCheck aria-hidden="true" />{feature}</li>)}</ul>
                {!isCurrent && <button type="button" className={`edition-button${plan.popular ? ' edition-primary' : ''}`}
                  disabled={Boolean(loadingPlan) || (!isFree && !checkoutAvailable)}
                  onClick={() => isFree ? navigate('/') : handleSelectPlan(plan.id)}>
                  {loadingPlan === plan.id ? 'Preparing checkout…' : action.label}<PiArrowRight aria-hidden="true" />
                </button>}
                {statusData?.billingPlan === plan.id && !isFree && statusData?.subscriptionStatus === 'active' && (
                  <button type="button" className="edition-button" onClick={() => setConfirmCancel(true)}>Cancel paid membership</button>
                )}
              </article>;
            })}
          </div>
          {checkoutAvailable && <p className="membership-verified"><PiShieldCheck aria-hidden="true" /> Membership activates after payment verification.</p>}
        </section>

        {user && statusData && <section id="membership-account" className="membership-section edition-panel membership-detail" aria-labelledby="membership-account-title">
          <div className="membership-section-heading"><h2 id="membership-account-title">Your membership</h2><span>{currentName}</span></div>
          <dl className="membership-account">
            <div><dt>Status</dt><dd>{statusData.subscriptionStatus || 'Free'}</dd></div>
            <div><dt>Billing period</dt><dd>{statusData.billingCycle || 'No recurring charge'}</dd></div>
            <div><dt>AI searches today</dt><dd>{statusData.aiQueriesToday ?? 0}{currentPlan === 'free' ? ' / 5' : ''}</dd></div>
            {statusData.currentPeriodEnd && <div><dt>Current period ends</dt><dd>{new Date(statusData.currentPeriodEnd).toLocaleDateString()}</dd></div>}
          </dl>
          <h3>Payment history</h3>
          {statusData.transactions?.length ? (
            <div className="membership-table" tabIndex={0} role="region" aria-label="Payment history">
              <table>
                <thead><tr>{['Date', 'Plan', 'Amount', 'Status'].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
                <tbody>{statusData.transactions.map((tx) => <tr key={tx._id}>
                  <td>{tx.createdAt ? new Date(tx.createdAt).toLocaleDateString() : '—'}</td>
                  <td>{tx.planId || tx.plan || tx.type || 'Membership'}</td>
                  <td>{formatPrice(tx.amount, tx.currency || 'INR')}</td>
                  <td>{tx.status || '—'}</td>
                </tr>)}</tbody>
              </table>
            </div>
          ) : <p className="edition-note">No payments recorded.</p>}
        </section>}

        {!!plans.length && <section className="membership-section edition-panel membership-detail" aria-labelledby="membership-comparison-title">
          <h2 id="membership-comparison-title">Compare benefits</h2>
          <div className="membership-table" tabIndex={0} role="region" aria-label="Plan comparison">
            <table>
              <thead><tr><th scope="col">Feature</th>{plans.map((plan) => <th scope="col" key={plan.id}>{plan.name}</th>)}</tr></thead>
              <tbody>{COMPARISON_ROWS.map((row) => <tr key={row.feature}>
                <th scope="row">{row.feature}</th>{plans.map((plan) => <td key={plan.id}>{row[plan.id] || '—'}</td>)}
              </tr>)}</tbody>
            </table>
          </div>
        </section>}

        <section className="membership-section edition-panel membership-detail" aria-labelledby="membership-faq-title">
          <h2 id="membership-faq-title">Membership questions</h2>
          {FAQ_ITEMS.map(({ q, a }) => <details className="edition-faq" key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </section>
      </main>
      <Footer />
      {confirmCancel && <CommunityDialog title="Cancel paid membership?" onClose={() => { if (!canceling) setConfirmCancel(false); }}>
        <p>Your account will return to Free Reader.</p>
        <div className="comm-dialog-actions">
          <button type="button" disabled={canceling} onClick={() => setConfirmCancel(false)}>Keep membership</button>
          <button type="button" className="comm-danger" disabled={canceling} onClick={handleCancel}>{canceling ? 'Canceling…' : 'Cancel membership'}</button>
        </div>
      </CommunityDialog>}
    </div>
  );
};

export default Pricing;
