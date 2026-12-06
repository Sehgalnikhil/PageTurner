import React, { useEffect, useState, useContext } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PiCrownBold, PiArrowRightBold, PiXCircleBold } from 'react-icons/pi';
import Navbar from '../components/Navbar';
import Footer from '../components/layout/Footer';
import { billingService } from '../services/api';
import { AuthContext } from '../context/AuthContext';
import { playRevealChime } from '../utils/soundEffects';

const BillingSuccess = ({ canceled = false }) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setUser } = useContext(AuthContext);
  const [activating, setActivating] = useState(!canceled);

  const sessionId = searchParams.get('session_id');
  const planId = searchParams.get('plan') || 'patron';
  const cycle = searchParams.get('cycle') || 'monthly';
  const isSandbox = searchParams.get('sandbox') === '1';

  useEffect(() => {
    if (canceled) return;

    const finalize = async () => {
      try {
        if (isSandbox && sessionId) {
          const res = await billingService.completeSandboxSession({
            sessionId,
            planId,
            billingCycle: cycle,
          });
          if (res.data?.user) {
            const stored = JSON.parse(localStorage.getItem('userInfo') || '{}');
            const merged = { ...stored, ...res.data.user };
            localStorage.setItem('userInfo', JSON.stringify(merged));
            if (setUser) setUser(merged);
          }
        }
        playRevealChime();
      } catch (err) {
        console.warn('Finalize billing warning:', err);
      } finally {
        setActivating(false);
      }
    };

    finalize();
  }, [canceled, isSandbox, sessionId, planId, cycle]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F2E9] text-[#32221D]">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full rounded-3xl bg-[#FFFCF6] border-2 border-[#E9DDCC] p-8 text-center shadow-sm space-y-4">
          {canceled ? (
            <>
              <PiXCircleBold className="text-4xl text-[#827363] mx-auto" />
              <h1 className="font-serif text-2xl font-bold">Checkout Canceled</h1>
              <p className="text-xs text-[#827363]">
                No charge was made. You can upgrade to Sanctuary Patron anytime.
              </p>
              <button
                type="button"
                onClick={() => navigate('/pricing')}
                className="px-6 py-2.5 rounded-full bg-[#812638] text-white text-xs font-semibold cursor-pointer"
              >
                Return to Plans
              </button>
            </>
          ) : (
            <>
              <div className="w-16 h-16 rounded-full bg-[#812638] text-[#F7D8A4] flex items-center justify-center mx-auto shadow-md">
                <PiCrownBold className="text-2xl" />
              </div>
              <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#B18A51] font-bold block">
                Patronage Confirmed
              </span>
              <h1 className="font-serif text-2xl font-bold">
                {activating
                  ? 'Sealing Your Patronage...'
                  : `Welcome, ${planId === 'curator' ? 'Curator Host' : 'Sanctuary Patron'}!`}
              </h1>
              <p className="text-xs sm:text-[13px] font-serif italic text-[#63554A] leading-relaxed">
                Your membership is now active (+250 Sanctuary XP awarded). Enjoy unlimited AI curation, full EPUB/PDF reading, and your Patron Wax Seal.
              </p>
              <div className="pt-3 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/community')}
                  className="px-5 py-2.5 rounded-full bg-[#812638] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Enter The Salon</span>
                  <PiArrowRightBold />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="px-5 py-2.5 rounded-full bg-[#F7F2E9] border border-[#E9DDCC] text-xs font-semibold cursor-pointer"
                >
                  Discover Books
                </button>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default BillingSuccess;
