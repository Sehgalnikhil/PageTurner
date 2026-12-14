import { useState, useContext } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { AuthContext } from '../context/AuthContext';
import { authService } from '../services/api';
import Navbar from '../components/Navbar';
import BookCoverStack from '../components/home/BookCoverStack';
import Footer from '../components/layout/Footer';
import {
  PiEnvelopeBold,
  PiLockKeyBold,
  PiEyeBold,
  PiEyeSlashBold,
  PiArrowRightBold,
  PiShieldCheckBold,
} from 'react-icons/pi';
import { playWaxSealCrack, playRevealChime } from '../utils/soundEffects';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [resending, setResending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const navigate = useNavigate();
  const location = useLocation();
  const { enqueueSnackbar } = useSnackbar();
  const { login } = useContext(AuthContext);

  const from = location.state?.from?.pathname || '/';

  const validate = () => {
    const errs = {};
    if (!email.trim()) {
      errs.email = 'Email address is required';
    } else if (!/\S+@\S+\.\S+/.test(email.trim())) {
      errs.email = 'Please provide a valid email';
    }

    if (!password) {
      errs.password = 'Password is required';
    } else if (password.length < 5) {
      errs.password = 'Password must be at least 5 characters';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      playWaxSealCrack();
      const { data } = await authService.login({ email: email.trim(), password });
      if (data?.otpRequired) {
        setOtpStep(true);
        setOtp('');
        enqueueSnackbar(data.message || 'Verification code sent to your email.', {
          variant: data.previewUrl ? 'warning' : 'info',
          autoHideDuration: 6000,
        });
        return;
      }
      playRevealChime();
      login(data);
      enqueueSnackbar(`Welcome back to your sanctuary, ${data.username}!`, {
        variant: 'success',
        autoHideDuration: 4000,
      });
      navigate(from, { replace: true });
    } catch (error) {
      enqueueSnackbar(
        error.customMessage || error.response?.data?.message || 'Invalid reader credentials',
        { variant: 'error' }
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    const cleaned = otp.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setErrors({ otp: 'Please enter the 6-digit code sent to your email' });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      playWaxSealCrack();
      const { data } = await authService.verifyLoginOtp({ email: email.trim(), otp: cleaned });
      playRevealChime();
      login(data);
      enqueueSnackbar(`Welcome back to your sanctuary, ${data.username}!`, {
        variant: 'success',
        autoHideDuration: 4000,
      });
      navigate(from, { replace: true });
    } catch (error) {
      enqueueSnackbar(
        error.customMessage || error.response?.data?.message || 'Invalid or expired verification code',
        { variant: 'error' }
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setResending(true);
    try {
      const { data } = await authService.resendLoginOtp(email.trim());
      enqueueSnackbar(data?.message || 'A new 6-digit code has been sent.', { variant: 'info' });
    } catch (error) {
      enqueueSnackbar(error.customMessage || error.response?.data?.message || 'Could not resend code', {
        variant: 'error',
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="library-route min-h-screen flex flex-col bg-[#F7F2E9] text-[#302722] selection:bg-[#92283F]/15 relative overflow-x-hidden">
      {/* 1. Global Navigation Bar */}
      <Navbar />

      {/* 2. Main Login Arena matching Reference Image 1 with ZERO overlapping elements */}
      <main className="library-auth-page flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex items-center justify-center relative animate-fade-in">
        
        {/* 3. The Central Split Floating Sanctuary Card (804 x 504 proportion) */}
        <div className="library-auth-layout">
          <div className="library-auth-photo">
            <BookCoverStack books={['pride-and-prejudice', 'the-secret-history', 'the-great-gatsby']} />
          </div>
          <div className="library-auth-form">
            
            <div>
              {/* Top Row: Navigation Tabs + Transparent Postmark Stamp */}
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E9DED0]/60">
                
                {/* Tabs */}
                <div className="flex items-center gap-6 text-xs sm:text-[13px] font-medium">
                  <span className="text-[#92283F] font-semibold pb-1 border-b-2 border-[#92283F] cursor-default">
                    Sign In
                  </span>
                  <Link
                    to="/register"
                    className="text-[#84766B] hover:text-[#302722] pb-1 transition-colors"
                  >
                    Create account
                  </Link>
                </div>

                {/* Circular Reader Passport Postmark Stamp from Reference */}
              </div>

              <h1>{otpStep ? 'Enter verification code' : 'Welcome back'}</h1>
              {/* Description */}
              <p className="text-xs text-[#84766B] mt-1 leading-relaxed font-normal">
                {otpStep
                  ? `We sent a 6-digit login code to ${email.trim()}. Enter it below to complete sign-in.`
                  : 'Sign in to access your shelf and reading notes.'}
              </p>

              {/* The Sign In / OTP Form */}
              {otpStep ? (
                <form onSubmit={handleVerifyOtp} className="mt-4 space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#302722] mb-1">
                      6-Digit Email Code
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      autoFocus
                      className="w-full px-4 py-3 rounded-xl border border-[#E9DED0] bg-[#FFFDF9] text-center font-mono text-lg tracking-[0.4em] text-[#302722] placeholder:text-[#84766B]/40 focus:outline-none focus:border-[#92283F] focus:ring-1 focus:ring-[#92283F]"
                    />
                    {errors.otp && (
                      <p className="text-[11px] text-[#92283F] font-medium mt-1">{errors.otp}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 sm:h-[50px] rounded-full bg-[#92283F] hover:bg-[#702338] text-white text-[13.5px] sm:text-sm font-semibold tracking-wide flex items-center justify-center gap-2.5 shadow-[0_4px_16px_rgba(146,40,63,0.22)] transition-all cursor-pointer disabled:opacity-60"
                  >
                    {loading ? 'Verifying…' : 'Verify & Sign In'}
                  </button>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpStep(false);
                        setOtp('');
                        setErrors({});
                      }}
                      className="text-[#84766B] hover:text-[#302722] cursor-pointer"
                    >
                      &larr; Change email
                    </button>
                    <button
                      type="button"
                      disabled={resending}
                      onClick={handleResendOtp}
                      className="font-semibold text-[#92283F] hover:underline cursor-pointer disabled:opacity-50"
                    >
                      {resending ? 'Sending…' : 'Resend code'}
                    </button>
                  </div>
                </form>
              ) : (
              <form onSubmit={handleLogin} className="mt-3.5 space-y-3">
                
                {/* 1. Email Address Field */}
                <div>
                  <label className="block text-xs font-semibold text-[#302722] mb-1">
                    Email Address
                  </label>
                  <div className="relative group/emailfield">
                    <PiEnvelopeBold className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#84766B] group-focus-within/emailfield:text-[#92283F] group-focus-within/emailfield:scale-115 text-sm pointer-events-none transition-all duration-200" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9DED0] bg-[#FFFDF9] text-xs text-[#302722] placeholder:text-[#84766B]/50 focus:outline-none focus:border-[#92283F] focus:ring-1 focus:ring-[#92283F] transition-all shadow-2xs focus:shadow-md"
                    />
                  </div>
                  {errors.email && (
                    <p className="text-[11px] text-[#92283F] font-medium mt-1">{errors.email}</p>
                  )}
                </div>

                {/* 2. Password Field with Forgot Password Link */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#302722]">
                      Password
                    </label>
                    <Link
                      to="/forgot-password"
                      className="text-[11px] font-medium text-[#92283F] hover:text-[#702338] italic hover:underline"
                    >
                      Forgot your password?
                    </Link>
                  </div>
                  <div className="relative group/passfield">
                    <PiLockKeyBold className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#84766B] group-focus-within/passfield:text-[#92283F] group-focus-within/passfield:scale-115 text-sm pointer-events-none transition-all duration-200" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-[#E9DED0] bg-[#FFFDF9] text-xs text-[#302722] placeholder:text-[#84766B]/50 focus:outline-none focus:border-[#92283F] focus:ring-1 focus:ring-[#92283F] transition-all shadow-2xs focus:shadow-md"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#84766B] hover:text-[#302722] p-1 transition-colors cursor-pointer"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <PiEyeSlashBold className="text-sm" />
                      ) : (
                        <PiEyeBold className="text-sm" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-[11px] text-[#92283F] font-medium mt-1">{errors.password}</p>
                  )}
                </div>

                {/* 3. Primary Sign In CTA Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 sm:h-[50px] rounded-full bg-[#92283F] hover:bg-[#702338] text-white text-[13.5px] sm:text-sm font-semibold tracking-wide flex items-center justify-center gap-2.5 shadow-[0_4px_16px_rgba(146,40,63,0.22)] hover:shadow-[0_6px_22px_rgba(146,40,63,0.32)] cute-press transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-5 group overflow-hidden relative"
                >
                  {/* Subtle foil gleam across button */}
                  <div className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 animate-foil-gleam" />
                  {loading ? (
                    <span className="flex items-center gap-2.5">
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Signing in…</span>
                    </span>
                  ) : (
                    <>
                      <span>Sign In to PageTurner</span>
                      <PiArrowRightBold className="text-sm group-hover:translate-x-1 transition-transform duration-200" />
                    </>
                  )}
                </button>
              </form>
              )}

              {/* Bottom New User Link */}
              <div className="mt-5 text-center text-xs text-[#84766B]">
                <span>New to PageTurner? </span>
                <Link
                  to="/register"
                  className="font-semibold text-[#92283F] hover:text-[#702338] hover:underline"
                >
                  Create your Reader Passport →
                </Link>
              </div>
            </div>

            {/* Subtle Security Reassurance at bottom */}
            <div className="mt-4 pt-2.5 border-t border-[#E9DED0]/60 flex items-center justify-center gap-1.5 text-[10px] text-[#84766B]/80 text-center">
              <PiShieldCheckBold className="text-xs text-[#8B9B84] flex-shrink-0" />
              <span>Protected by archival session hashing &amp; TLS encryption.</span>
            </div>
          </div>
        </div>
      </main>

      {/* 4. Global Footer */}
      <Footer />
    </div>
  );
};

export default Login;
