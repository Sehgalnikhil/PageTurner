import { useState, useContext } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { AuthContext } from '../context/AuthContext';
import { authService } from '../services/api';
import Navbar from '../components/Navbar';
import BookCoverStack from '../components/home/BookCoverStack';
import Footer from '../components/layout/Footer';
import {
  PiUserBold,
  PiEnvelopeBold,
  PiLockKeyBold,
  PiEyeBold,
  PiEyeSlashBold,
  PiArrowRightBold,
  PiSparkleBold,
} from 'react-icons/pi';
import { playWaxSealCrack, playRevealChime } from '../utils/soundEffects';

const Register = () => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { login } = useContext(AuthContext);

  const validate = () => {
    const errs = {};
    if (!username.trim()) {
      errs.username = 'Reader handle is required';
    } else if (username.trim().length < 3) {
      errs.username = 'Handle must be at least 3 characters';
    }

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

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      playWaxSealCrack();
      const { data } = await authService.register({
        username: username.trim(),
        email: email.trim(),
        password,
      });
      playRevealChime();
      login(data);
      enqueueSnackbar(
        `Welcome to PageTurner, ${data.username}! Your Reader Passport has been activated ✉️`,
        {
          variant: 'success',
          autoHideDuration: 5000,
        }
      );
      navigate('/');
    } catch (error) {
      const serverMsg = error.response?.data?.message || error.customMessage || 'Registration failed';
      const serverField = error.response?.data?.field;
      if (serverField) {
        setErrors((prev) => ({ ...prev, [serverField]: serverMsg }));
      }
      enqueueSnackbar(serverMsg, { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="library-route min-h-screen flex flex-col bg-[#F7F2E9] text-[#302722] selection:bg-[#92283F]/15 relative overflow-x-hidden">
      {/* 1. Global Navigation Bar */}
      <Navbar />

      {/* 2. Main Signup Composition with Enhanced Proportions */}
      <main className="library-auth-page flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex items-center justify-center relative animate-fade-in">
        <div className="library-auth-layout">
          <div className="library-auth-photo">
            <BookCoverStack books={['emma', 'babel', 'little-women']} />
          </div>
          <div className="library-auth-form">
            <div>
              <div className="mb-6">
                <h1>Create an account</h1>
                <p className="text-xs sm:text-[12.5px] text-[#84766B] mt-1.5 leading-normal">
                  Step into a world of stories, ideas and kindred readers.
                </p>
              </div>

              {/* Form with Enhanced Spacing & Input Heights */}
              <form onSubmit={handleRegister} className="space-y-4">
                
                {/* 1. Reader Handle / Username */}
                <div>
                  <label className="block text-xs sm:text-[12.5px] font-semibold text-[#302722] mb-1.5">
                    Reader Handle / Username
                  </label>
                  <div className="relative group/userfield">
                    <PiUserBold className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#84766B] group-focus-within/userfield:text-[#92283F] group-focus-within/userfield:scale-115 text-base pointer-events-none transition-all duration-200" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. bookish_soul"
                      autoComplete="username"
                      className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-[#E9DED0] bg-[#FFFDF9] text-xs sm:text-[13px] text-[#302722] placeholder:text-[#84766B]/50 focus:outline-none focus:border-[#92283F] focus:ring-1 focus:ring-[#92283F] transition-all shadow-2xs focus:shadow-md"
                    />
                  </div>
                  <p className="text-[11px] text-[#84766B] mt-1.5 leading-none">
                    This will be your unique identity in this community.
                  </p>
                  {errors.username && (
                    <p className="text-[11px] text-[#92283F] font-medium mt-1">{errors.username}</p>
                  )}
                </div>

                {/* 2. Email Address */}
                <div>
                  <label className="block text-xs sm:text-[12.5px] font-semibold text-[#302722] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative group/emailfield">
                    <PiEnvelopeBold className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#84766B] group-focus-within/emailfield:text-[#92283F] group-focus-within/emailfield:scale-115 text-base pointer-events-none transition-all duration-200" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      autoComplete="email"
                      className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-[#E9DED0] bg-[#FFFDF9] text-xs sm:text-[13px] text-[#302722] placeholder:text-[#84766B]/50 focus:outline-none focus:border-[#92283F] focus:ring-1 focus:ring-[#92283F] transition-all shadow-2xs focus:shadow-md"
                    />
                  </div>
                  {errors.email && (
                    <p className="text-[11px] text-[#92283F] font-medium mt-1">{errors.email}</p>
                  )}
                </div>

                {/* 3. Password */}
                <div>
                  <label className="block text-xs sm:text-[12.5px] font-semibold text-[#302722] mb-1.5">
                    Password
                  </label>
                  <div className="relative group/passfield">
                    <PiLockKeyBold className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#84766B] group-focus-within/passfield:text-[#92283F] group-focus-within/passfield:scale-115 text-base pointer-events-none transition-all duration-200" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      autoComplete="new-password"
                      className="w-full pl-10 pr-10 py-3 rounded-xl border border-[#E9DED0] bg-[#FFFDF9] text-xs sm:text-[13px] text-[#302722] placeholder:text-[#84766B]/50 focus:outline-none focus:border-[#92283F] focus:ring-1 focus:ring-[#92283F] transition-all shadow-2xs focus:shadow-md"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#84766B] hover:text-[#302722] p-1 transition-colors cursor-pointer"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <PiEyeSlashBold className="text-base" />
                      ) : (
                        <PiEyeBold className="text-base" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-[11px] text-[#92283F] font-medium mt-1">{errors.password}</p>
                  )}
                </div>

                {/* Submit Button with Enhanced Dimensions & Lift */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 sm:h-[50px] rounded-full bg-[#92283F] hover:bg-[#702338] text-white text-[13.5px] sm:text-sm font-semibold tracking-wide flex items-center justify-center gap-2.5 shadow-[0_4px_16px_rgba(146,40,63,0.22)] hover:shadow-[0_6px_22px_rgba(146,40,63,0.32)] cute-press transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-5 group overflow-hidden relative"
                >
                  {/* Subtle foil gleam across button */}
                  <div className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 animate-foil-gleam" />
                  {loading ? (
                    <span className="flex items-center gap-2.5 relative z-10">
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Creating Passport...</span>
                    </span>
                  ) : (
                    <div className="flex items-center gap-2 relative z-10">
                      <PiSparkleBold className="text-sm text-[#C6A16B] group-hover:rotate-180 transition-transform duration-500" />
                      <span>Create Reader Passport</span>
                      <PiArrowRightBold className="text-sm group-hover:translate-x-1 transition-transform duration-200" />
                    </div>
                  )}
                </button>
              </form>

              {/* Already have an account? Sign in */}
              <div className="mt-5 text-center text-xs sm:text-[12.5px] text-[#84766B]">
                <span>Already have an account? </span>
                <Link to="/login" className="font-semibold text-[#92283F] hover:text-[#702338] hover:underline">
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* 3. Global Footer */}
      <Footer />
    </div>
  );
};

export default Register;
