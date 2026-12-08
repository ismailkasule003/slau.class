import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  Lock,
  Mail,
  Moon,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { formatAuthErrorMessage, useAcademic } from '../context/AcademicContext';
import { useTheme } from '../context/ThemeContext';
import { DEFAULT_STUDENT_PASSWORD, FIREBASE_CONSOLE_AUTH_URL } from '../firebase';
import {
  isValidStudentRegNumber,
  normalizeStudentRegNumber,
} from '../types/academic';

const REMEMBER_REG_KEY = 'slau_remember_reg';
const REMEMBER_FACULTY_KEY = 'slau_remember_faculty_email';
const POST_LOGIN_TAB_KEY = 'univ_post_login_tab';
const SLAU_PROCESSION_HERO = '/assets/aistudio/slau-procession_7dd0fd43.jpg';

function checkStaffUrlTrigger(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const portalParam = (params.get('portal') || '').toLowerCase();
  return (
    hash === '#admin' ||
    hash === '#staff' ||
    portalParam === 'admin' ||
    portalParam === 'staff' ||
    portalParam === 'faculty'
  );
}

export function AuthPortal() {
  const {
    institution,
    authNotice,
    clearAuthNotice,
    signInStudentWithReg,
    signInFacultyWithEmail,
    registerFacultyWithEmail,
    signInWithGooglePortal,
    checkEmailPasswordProviderStatus,
  } = useAcademic();
  const { theme, toggleTheme } = useTheme();

  // Hidden Admin & Faculty Portal (never exposed on the default Student login screen)
  const [activePortal, setActivePortal] = useState<'student' | 'faculty'>(() =>
    checkStaffUrlTrigger() ? 'faculty' : 'student'
  );
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [showPassword, setShowPassword] = useState(false);

  // Student credentials (with Remember Me persistence)
  const [regNumber, setRegNumber] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_REG_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_REG_KEY) || localStorage.getItem(REMEMBER_FACULTY_KEY));
    } catch {
      return false;
    }
  });
  const [studentPassword, setStudentPassword] = useState('');

  // Staff / Admin credentials
  const [facultyEmail, setFacultyEmail] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_FACULTY_KEY) || '';
    } catch {
      return '';
    }
  });
  const [facultyName, setFacultyName] = useState('');
  const [facultyDept, setFacultyDept] = useState('University Administration');
  const [facultyPassword, setFacultyPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showProviderSetupHint, setShowProviderSetupHint] = useState(false);
  const [showSetupGuideSteps, setShowSetupGuideSteps] = useState(false);
  const [checkingProvider, setCheckingProvider] = useState(false);
  const [providerReadyNotice, setProviderReadyNotice] = useState('');
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);
  const [paymentRedirectNotice, setPaymentRedirectNotice] = useState(false);

  const regInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onHashChange = () => {
      if (checkStaffUrlTrigger()) {
        setActivePortal('faculty');
        setAuthMode('signin');
        setErrorMsg('');
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setActivePortal((prev) => (prev === 'student' ? 'faculty' : 'student'));
        setAuthMode('signin');
        setErrorMsg('');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    try {
      if (!rememberMe) {
        localStorage.removeItem(REMEMBER_REG_KEY);
        localStorage.removeItem(REMEMBER_FACULTY_KEY);
      }
    } catch {
      // Ignore storage access issues
    }
  }, [rememberMe]);

  const persistRememberedIdentifier = (portal: 'student' | 'faculty', value: string) => {
    try {
      if (!rememberMe) return;
      if (portal === 'student' && value.trim()) {
        localStorage.setItem(REMEMBER_REG_KEY, value.trim());
      } else if (portal === 'faculty' && value.trim()) {
        localStorage.setItem(REMEMBER_FACULTY_KEY, value.trim());
      }
    } catch {
      // Ignore storage access issues
    }
  };

  const openHiddenAdminPortal = () => {
    setActivePortal('faculty');
    setAuthMode('signin');
    setErrorMsg('');
    setPaymentRedirectNotice(false);
    setForgotPasswordOpen(false);
    try {
      window.history.replaceState(null, '', '#admin');
    } catch {
      // Ignore history restrictions
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const returnToStudentPortal = () => {
    setActivePortal('student');
    setAuthMode('signin');
    setErrorMsg('');
    setForgotPasswordOpen(false);
    try {
      const cleanUrl = window.location.pathname;
      window.history.replaceState(null, '', cleanUrl);
    } catch {
      // Ignore history restrictions
    }
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    clearAuthNotice();
    setShowProviderSetupHint(false);
    const normalizedReg = normalizeStudentRegNumber(regNumber);
    if (!normalizedReg || !studentPassword) {
      setErrorMsg('Enter your university registration number and password.');
      return;
    }
    if (!isValidStudentRegNumber(normalizedReg)) {
      setErrorMsg(
        'Enter a valid registration number starting with your programme code and "/" (e.g., BAIT/..., BBA/..., BAED/...).'
      );
      return;
    }
    setSubmitting(true);
    try {
      persistRememberedIdentifier('student', normalizedReg);
      await signInStudentWithReg(normalizedReg, studentPassword);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
        setShowProviderSetupHint(true);
        setErrorMsg(formatAuthErrorMessage(err));
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password'
      ) {
        setErrorMsg(
          `No active student login matched "${regNumber.trim().toUpperCase()}" with that password. Check your password or ask a university administrator to activate this registration number.`
        );
      } else {
        setErrorMsg(formatAuthErrorMessage(err));
      }
      setProviderReadyNotice('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFacultySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setShowProviderSetupHint(false);
    if (!facultyEmail.trim() || !facultyPassword) {
      setErrorMsg('Enter your university-issued email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      persistRememberedIdentifier('faculty', facultyEmail);
      if (authMode === 'signin') {
        await signInFacultyWithEmail(facultyEmail, facultyPassword);
      } else {
        if (!facultyName.trim()) {
          setErrorMsg('Enter your full name and title.');
          setSubmitting(false);
          return;
        }
        await registerFacultyWithEmail({
          email: facultyEmail,
          fullName: facultyName,
          department: facultyDept,
          password: facultyPassword,
        });
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
        setShowProviderSetupHint(true);
      }
      setProviderReadyNotice('');
      setErrorMsg(formatAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleTestProviderStatus = async () => {
    setCheckingProvider(true);
    setProviderReadyNotice('');
    try {
      const status = await checkEmailPasswordProviderStatus();
      if (status === 'enabled') {
        setErrorMsg('');
        setShowProviderSetupHint(false);
        setShowSetupGuideSteps(false);
        setProviderReadyNotice('Email/Password sign-in is now enabled and ready. Click Sign In above to continue.');
      } else {
        setProviderReadyNotice('');
        setShowSetupGuideSteps(true);
      }
    } finally {
      setCheckingProvider(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    clearAuthNotice();
    setShowProviderSetupHint(false);
    setSubmitting(true);
    try {
      await signInWithGooglePortal(activePortal);
    } catch (err) {
      setErrorMsg(formatAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleMakePaymentIntent = () => {
    try {
      sessionStorage.setItem(POST_LOGIN_TAB_KEY, 'payments');
    } catch {
      // Ignore storage access issues
    }
    setActivePortal('student');
    setAuthMode('signin');
    setForgotPasswordOpen(false);
    setPaymentRedirectNotice(true);
    setErrorMsg('');
    setTimeout(() => {
      regInputRef.current?.focus();
    }, 60);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Institutional Header Bar */}
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs sticky top-0 z-30">
        <div className="h-1 w-full bg-[#9E0B1E]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center min-w-0">
            <div className="h-10 sm:h-11 overflow-hidden shrink-0 flex items-center">
              {institution.logoUrl ? (
                <img
                  src={institution.logoUrl}
                  alt="University Logo"
                  referrerPolicy="no-referrer"
                  className="h-full w-auto max-w-[200px] sm:max-w-[250px] object-contain dark:brightness-110 hover:opacity-80 transition-opacity"
                />
              ) : (
                <Building2 className="w-5 h-5 text-[#9E0B1E]" />
              )}
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#portals" className="hover:text-[#9E0B1E] dark:hover:text-rose-300 transition-colors whitespace-nowrap shrink-0">
              Student Portal
            </a>
            <a href="#capabilities" className="hover:text-[#9E0B1E] dark:hover:text-rose-300 transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#contact" className="hover:text-[#9E0B1E] dark:hover:text-rose-300 transition-colors whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Portal Entry */}
      <main id="portals" className="flex-1 max-w-7xl w-full mx-auto px-0 sm:px-6 lg:px-8 sm:py-10 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:gap-8 items-stretch">
          {/* Mobile & Tablet Top Hero Banner */}
          <div className="lg:hidden relative h-48 sm:h-60 w-full overflow-hidden bg-slate-900">
            <img
              src={SLAU_PROCESSION_HERO}
              alt="University academic procession"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/20 to-transparent" />
          </div>

          {/* Left Column: Clean Sign-In Card */}
          <div className="lg:col-span-5 -mt-6 lg:mt-0 relative z-10 flex flex-col justify-between bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl p-6 sm:p-8">
            <div>
              {activePortal === 'faculty' && (
                <div className="mb-5 flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9E0B1E] dark:text-rose-300">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Staff &amp; Administration</span>
                  </div>
                  <button
                    type="button"
                    onClick={returnToStudentPortal}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Student Portal</span>
                  </button>
                </div>
              )}

              {/* Heading & Term */}
              <div className="mb-6">
                <div className="text-[11px] font-semibold tracking-wider uppercase text-[#9E0B1E] dark:text-rose-400 mb-1.5">
                  {institution.academicTerm}
                </div>
                <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                  {activePortal === 'student'
                    ? 'Welcome back'
                    : authMode === 'signin'
                      ? 'Staff & Faculty Portal'
                      : 'Staff Account Activation'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {activePortal === 'student'
                    ? 'Sign in with your registration number'
                    : authMode === 'signin'
                      ? 'Sign in with your authorized university email'
                      : 'Activate your lecturer or administrator email'}
                </p>
              </div>

              {paymentRedirectNotice && activePortal === 'student' && (
                <div className="mb-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/80 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-900 dark:text-rose-200">
                  Sign in below to open the Student Tuition &amp; Payment Portal.
                </div>
              )}

              {/* Credential Form */}
              {activePortal === 'student' ? (
                <form onSubmit={handleStudentSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="student-reg-input"
                      className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      Registration Number
                    </label>
                    <div className="relative">
                      <BadgeCheck className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="student-reg-input"
                        ref={regInputRef}
                        type="text"
                        required
                        value={regNumber}
                        onChange={(e) => setRegNumber(e.target.value)}
                        placeholder="e.g. BAIT/..., BACS/..., BBA/..."
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm font-inter uppercase rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 placeholder:normal-case focus:outline-none focus:ring-2 focus:ring-[#9E0B1E] dark:focus:ring-rose-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="student-password-input"
                      className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="student-password-input"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={studentPassword}
                        onChange={(e) => setStudentPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#9E0B1E] dark:focus:ring-rose-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Remember Me + Forgot Password */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[#9E0B1E]"
                      />
                      <span>Remember me</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => setForgotPasswordOpen((o) => !o)}
                      className="text-xs font-semibold text-[#9E0B1E] dark:text-rose-400 hover:underline whitespace-nowrap"
                    >
                      Forgot password?
                    </button>
                  </div>

                  {forgotPasswordOpen && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      <div className="font-semibold flex items-center gap-1.5 text-slate-900 dark:text-white">
                        <HelpCircle className="w-3.5 h-3.5 text-[#9E0B1E] dark:text-rose-400" />
                        <span>Password Assistance</span>
                      </div>
                      <p>
                        Default password for new accounts is{' '}
                        <span className="font-inter font-semibold text-slate-900 dark:text-white">{DEFAULT_STUDENT_PASSWORD}</span>.
                        For support, contact{' '}
                        <a href="mailto:info@slau.ac.ug" className="font-semibold underline text-[#9E0B1E] dark:text-rose-300">
                          info@slau.ac.ug
                        </a>
                        .
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 text-sm font-semibold rounded-xl bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                  >
                    <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleFacultySubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="faculty-email-input"
                      className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      University Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="faculty-email-input"
                        type="email"
                        required
                        value={facultyEmail}
                        onChange={(e) => setFacultyEmail(e.target.value)}
                        placeholder="name@slau.ac.ug"
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#9E0B1E] dark:focus:ring-rose-400"
                      />
                    </div>
                  </div>

                  {authMode === 'register' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                          Full Name &amp; Title
                        </label>
                        <input
                          type="text"
                          required
                          value={facultyName}
                          onChange={(e) => setFacultyName(e.target.value)}
                          placeholder="Dr. Jane Doe"
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#9E0B1E] dark:focus:ring-rose-400"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                          Department / Office
                        </label>
                        <input
                          type="text"
                          value={facultyDept}
                          onChange={(e) => setFacultyDept(e.target.value)}
                          placeholder="Faculty / Office"
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#9E0B1E] dark:focus:ring-rose-400"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="faculty-password-input"
                      className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="faculty-password-input"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={facultyPassword}
                        onChange={(e) => setFacultyPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#9E0B1E] dark:focus:ring-rose-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[#9E0B1E]"
                      />
                      <span>Remember email</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgotPasswordOpen((o) => !o)}
                      className="text-xs font-semibold text-[#9E0B1E] dark:text-rose-400 hover:underline whitespace-nowrap"
                    >
                      Need help?
                    </button>
                  </div>

                  {forgotPasswordOpen && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      <div className="font-semibold text-slate-900 dark:text-white">Staff &amp; Lecturer Access</div>
                      <p>
                        Sign in with an email authorized by your administrator using password or Google SSO.
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 text-sm font-semibold rounded-xl bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {submitting
                        ? 'Signing in...'
                        : authMode === 'signin'
                          ? 'Sign In'
                          : 'Activate Staff Account'}
                    </span>
                  </button>

                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                    <span>{authMode === 'signin' ? 'Not yet activated?' : 'Already activated?'}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode((m) => (m === 'signin' ? 'register' : 'signin'));
                        setErrorMsg('');
                      }}
                      className="font-semibold text-[#9E0B1E] dark:text-rose-400 hover:underline whitespace-nowrap"
                    >
                      {authMode === 'signin' ? 'Activate email' : 'Back to sign in'}
                    </button>
                  </div>
                </form>
              )}

              {providerReadyNotice && (
                <div className="mt-4 text-xs text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-xl p-3.5 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{providerReadyNotice}</span>
                </div>
              )}

              {(errorMsg || authNotice) && (
                <div className="mt-4 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-xl p-3.5 space-y-2.5">
                  <p className="leading-relaxed">{errorMsg || authNotice}</p>
                  {showProviderSetupHint && (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href={FIREBASE_CONSOLE_AUTH_URL}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold underline text-red-800 dark:text-red-200"
                        >
                          <span>Open Firebase Console → Authentication → Sign-in method</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowSetupGuideSteps((s) => !s)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-slate-900 text-red-800 dark:text-red-200 hover:bg-red-100/60 dark:hover:bg-red-950/60 transition-colors"
                        >
                          {showSetupGuideSteps ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          <span>3-Step Setup Guide</span>
                        </button>

                        <button
                          type="button"
                          disabled={checkingProvider}
                          onClick={handleTestProviderStatus}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
                        >
                          <RefreshCw className={`w-3 h-3 ${checkingProvider ? 'animate-spin' : ''}`} />
                          <span>{checkingProvider ? 'Testing...' : 'Test Sign-In Status'}</span>
                        </button>
                      </div>

                      {showSetupGuideSteps && (
                        <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-red-200/80 dark:border-red-900/70 rounded-lg p-3">
                          <li>Click the Firebase Console link above to open Authentication Sign-in Providers.</li>
                          <li>Select <span className="font-semibold">Add new provider</span> (or <span className="font-semibold">Email/Password</span>), turn <span className="font-semibold">Enable</span> ON, and click <span className="font-semibold">Save</span>.</li>
                          <li>Return here and click <span className="font-semibold">Test Sign-In Status</span> to confirm password login is ready.</li>
                        </ol>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Divider */}
              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">or</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>

              {/* Secondary Actions */}
              <div className="space-y-2.5">
                {activePortal === 'student' && (
                  <button
                    type="button"
                    onClick={handleMakePaymentIntent}
                    className="w-full py-2.5 px-4 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[#9E0B1E] dark:text-rose-300 hover:bg-rose-50/70 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
                  >
                    <CreditCard className="w-4 h-4 shrink-0" />
                    <span>Make Tuition Payment</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleLogin}
                  className="w-full py-2.5 px-4 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
                    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
                  </svg>
                  <span>Continue with Google</span>
                </button>
              </div>
            </div>

            <div id="privacy" className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <a
                href="tel:+256756949551"
                className="inline-flex items-center gap-1.5 hover:text-[#9E0B1E] dark:hover:text-rose-300 transition-colors"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span className="font-inter">+256 756 949 551</span>
              </a>
              <span>Admissions &amp; Support</span>
            </div>
          </div>

          {/* Right Column: Clean Editorial Photography Hero */}
          <div className="hidden lg:flex lg:col-span-7 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[580px] bg-slate-900">
            <img
              src={SLAU_PROCESSION_HERO}
              alt="University academic procession in Kampala"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent flex flex-col justify-end p-8 lg:p-10 text-white">
              <div className="text-[11px] font-semibold uppercase tracking-widest text-amber-300 mb-2">
                Kampala, Uganda · Academic Portal
              </div>
              <h2 className="text-3xl font-bold tracking-tight text-balance max-w-xl leading-tight mb-2.5">
                Course Registration, Attendance &amp; Academic Records
              </h2>
              <p className="text-sm text-slate-200 max-w-lg leading-relaxed">
                {institution.tagline || 'Light Your Candle · For ICT and Entrepreneurship — Committed to affordable, quality and transformative higher education since 2006.'}
              </p>
            </div>
          </div>
        </div>

        {/* Clean Architectural Feature Row */}
        <section
          id="capabilities"
          className="mt-12 px-6 sm:px-0 pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-8"
        >
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
              Semester Modules &amp; Coursework
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Select programme modules for the active semester, access lecture notes, and submit coursework or examination answer sheets online.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
              Attendance &amp; Grade Records
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Review weekly lecture attendance trends, continuous assessment marks, and downloadable academic transcripts.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
              Tuition Clearance &amp; Messaging
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Track semester tuition balances, record payments for exam clearance, and message course lecturers directly.
            </p>
          </div>
        </section>
      </main>

      {/* Institutional Contact Footer */}
      <footer id="contact" className="bg-slau-gradient text-white mt-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-5 space-y-2">
              <div className="text-base font-display font-bold tracking-tight">
                Kampala Main Campus · Est. 2006
              </div>
              <p className="text-xs sm:text-sm text-white/90 leading-relaxed max-w-md">
                Committed to affordable, quality, and transformative higher education in the heart of Kampala.
              </p>
            </div>

            <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm text-white/95">
              <div className="space-y-1">
                <div className="font-semibold text-white">Location</div>
                <div>Kawempe, Kampala, Uganda</div>
                <div>Next to Kabaka&apos;s Lake</div>
                <div>P.O. Box 24930, Kampala</div>
              </div>
              <div className="space-y-1">
                <div className="font-semibold text-white">Admissions &amp; Enquiries</div>
                <div className="font-inter tabular-nums">+256 756 949 551</div>
                <div className="font-inter tabular-nums">+256 751 820 151</div>
                <div>
                  <a href="mailto:info@slau.ac.ug" className="underline hover:text-amber-200">
                    info@slau.ac.ug
                  </a>
                  {' · '}
                  <a
                    href="https://www.slau.ac.ug"
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-amber-200"
                  >
                    www.slau.ac.ug
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-white/20 flex flex-wrap items-center justify-between gap-2 text-xs text-white/85">
            {/* Discreet copyright trigger opens private Admin/Staff login without cluttering the Student screen */}
            <button
              type="button"
              onClick={openHiddenAdminPortal}
              title="Institutional portal"
              className="text-left hover:text-white transition-colors cursor-default"
            >
              © 2026 Academic Portal. All rights reserved.
            </button>
            <span>Light Your Candle · For ICT and Entrepreneurship</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
