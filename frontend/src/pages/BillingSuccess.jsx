import { useContext, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/layout/Footer';
import { billingService } from '../services/api';
import { AuthContext } from '../context/AuthContext';

const headlines = {
  canceled: 'Checkout canceled',
  checking: 'Checking your payment',
  completed: 'Membership confirmed',
  pending: 'Payment confirmation pending',
  failed: 'Payment could not be confirmed',
  signedOut: 'Sign in to check your payment',
};

const BillingSuccess = ({ canceled = false }) => {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const location = useLocation();
  const { user, loading } = useContext(AuthContext);
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    if (canceled || loading) return;
    if (!user) {
      setStatus('signedOut');
      return;
    }
    if (!sessionId) {
      setStatus('failed');
      return;
    }

    let current = true;
    let timer;
    let attempts = 0;
    setStatus('checking');

    const verify = async () => {
      try {
        const { data } = await billingService.getCheckoutSession(sessionId);
        if (!current) return;
        if (data.status === 'completed') {
          setStatus('completed');
        } else if (data.status === 'pending' && ++attempts < 8) {
          timer = setTimeout(verify, 2000);
        } else {
          setStatus(data.status === 'pending' ? 'pending' : 'failed');
        }
      } catch {
        if (current) setStatus('failed');
      }
    };

    verify();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [canceled, loading, sessionId, user]);

  const outcome = canceled ? 'canceled' : status;

  return (
    <div className="library-route min-h-screen flex flex-col">
      <Navbar />
      <main className="catalog-main flex-1 py-12">
        <div className="library-masthead p-6 sm:p-9 max-w-xl mx-auto">
          <h1 role="status">{headlines[outcome]}</h1>
          {outcome === 'pending' && <p className="mt-3">Check your membership page for the latest status.</p>}
          <div className="library-hero-actions">
            {outcome === 'signedOut' ? (
              <Link className="library-primary" to="/login" state={{ from: { pathname: location.pathname + location.search } }}>Sign in</Link>
            ) : (
              <Link className="library-primary" to="/pricing">Membership</Link>
            )}
            <Link to="/">Browse books</Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default BillingSuccess;
