import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, ArrowRight, ArrowLeft, CheckCircle2, Mail, ShieldCheck, AlertTriangle } from 'lucide-react';
import {
  createMobileOAuthCode,
  isSkillvexAndroidWebView,
  registerWithEmail,
  requestPasswordReset,
  resetPasswordWithToken,
  signInWithEmail,
  signInWithGoogle,
  verifyEmailToken,
} from '../lib/firebase.ts';
import type { UserProfile } from '../shared/types.ts';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset' | 'verify';

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score, label: 'Strong', color: 'bg-sky-500' };
  return { score, label: 'Very strong', color: 'bg-emerald-500' };
}

function friendlyAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  if (code === 'auth/popup-closed-by-user') return 'Sign-in window was closed before completing.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Email or password does not match our records.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Please choose a password with at least 6 characters.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a few moments and try again.';
  }
  return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
}

export function AuthView({
  onEmailAuthSuccess,
  initialResetToken,
  initialVerifyToken,
  mobileOAuthStart,
  onClearAuthTokens,
}: {
  onEmailAuthSuccess?: (user: UserProfile, notice?: string) => void;
  initialResetToken?: string | null;
  initialVerifyToken?: string | null;
  mobileOAuthStart?: boolean;
  onClearAuthTokens?: () => void;
}) {
  const [mode, setMode] = useState<AuthMode>(() => {
    if (initialResetToken) return 'reset';
    if (initialVerifyToken) return 'verify';
    return 'login';
  });
  const [regStep, setRegStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const anyLoading = googleLoading || formLoading;
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [verifyState, setVerifyState] = useState<'idle' | 'loading' | 'success' | 'error'>(
    initialVerifyToken ? 'loading' : 'idle',
  );

  useEffect(() => {
    if (!initialVerifyToken) return;
    let active = true;
    setMode('verify');
    setVerifyState('loading');
    setError('');
    verifyEmailToken(initialVerifyToken)
      .then((res) => {
        if (!active) return;
        setVerifyState('success');
        setInfo(res.message || 'Email verified successfully.');
      })
      .catch((err) => {
        if (!active) return;
        setVerifyState('error');
        setError(err instanceof Error ? err.message : 'Verification link is invalid or expired.');
      });
    return () => {
      active = false;
    };
  }, [initialVerifyToken]);

  useEffect(() => {
    const onDone = () => {
      setGoogleLoading(false);
    };
    const onErr = (event: Event) => {
      setGoogleLoading(false);
      const detail = (event as CustomEvent<unknown>).detail;
      setError(friendlyAuthError(detail));
    };
    window.addEventListener('skillvex:native-google-done', onDone);
    window.addEventListener('skillvex:native-google-error', onErr);
    return () => {
      window.removeEventListener('skillvex:native-google-done', onDone);
      window.removeEventListener('skillvex:native-google-error', onErr);
    };
  }, []);

  const handleAuthError = (err: unknown) => {
    setError(friendlyAuthError(err));
  };

  const renderErrorBox = () => {
    if (!error) return null;
    return (
      <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200 leading-relaxed">
        {error}
      </div>
    );
  };

  const strength = getPasswordStrength(password);
  const isRegister = mode === 'register';

  const handleGoogle = async () => {
    setError('');
    setInfo('');
    if (window.SkillvexAndroid && typeof window.SkillvexAndroid.signInWithGoogle === 'function') {
      try {
        window.SkillvexAndroid.signInWithGoogle();
        setInfo('Opening Google Sign-In…');
      } catch (err) {
        setGoogleLoading(false);
        handleAuthError(err);
      }
      return;
    }
    if (isSkillvexAndroidWebView()) {
      const bridge = (window as unknown as { SkillvexAuthBridge?: { openGoogleSignIn?: () => void } }).SkillvexAuthBridge;
      bridge?.openGoogleSignIn?.();
      setInfo('Opening Google Sign-In in your secure browser…');
      return;
    }
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
      if (mobileOAuthStart) {
        const res = await createMobileOAuthCode();
        window.location.href = res.redirectUrl;
      }
    } catch (err) {
      handleAuthError(err);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!email.trim() || !password) {
      setError('Enter both your email address and password.');
      return;
    }
    setFormLoading(true);
    try {
      const result = await signInWithEmail(email.trim(), password);
      onEmailAuthSuccess?.(result.user);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setFormLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (regStep === 1) {
      if (!fullName.trim() || !email.trim()) {
        setError('Please enter your full name and email address.');
        return;
      }
      setRegStep(2);
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptTerms) {
      setError('Please accept the Terms of Service and Privacy Policy.');
      return;
    }
    setFormLoading(true);
    try {
      const result = await registerWithEmail(fullName, email.trim(), password);
      const notice = result.verificationEmailSent
        ? `Account created! Check ${result.user.email} for your verification link.`
        : 'Account created! You can verify your email later in Settings once outbound email is configured.';
      onEmailAuthSuccess?.(result.user, notice);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setFormLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError('Enter the email address associated with your account.');
      return;
    }
    setFormLoading(true);
    try {
      const res = await requestPasswordReset(email.trim());
      setInfo(res.message);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setFormLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!initialResetToken) {
      setError('Reset token is missing. Please request a new reset link.');
      return;
    }
    if (password.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setFormLoading(true);
    try {
      const res = await resetPasswordWithToken(initialResetToken, password);
      setInfo(res.message);
      setPassword('');
      setConfirmPassword('');
      onClearAuthTokens?.();
      setMode('login');
    } catch (err) {
      handleAuthError(err);
    } finally {
      setFormLoading(false);
    }
  };

  const artworkSrc = isRegister
    ? '/src/assets/images/auth_signup_prism_1798195130796.jpg'
    : '/src/assets/images/auth_hero_sculpture_1798195129365.jpg';

  return (
    <div className="min-h-screen w-full bg-[#050714] text-slate-100 grid lg:grid-cols-12 relative overflow-hidden">
      {/* Visual Side */}
      <div
        className={`relative hidden lg:flex lg:col-span-6 overflow-hidden bg-[#0A0F1E] flex-col justify-between p-12 ${
          isRegister ? 'lg:order-2' : 'lg:order-1'
        }`}
      >
        <AnimatePresence mode="wait">
          <motion.img
            key={artworkSrc}
            src={artworkSrc}
            alt="Architectural layered glass representing precision career documents"
            referrerPolicy="no-referrer"
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 0.8, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="sv-hero-art absolute inset-0 w-full h-full object-cover"
          />
        </AnimatePresence>
        <div className="sv-ambient-orb pointer-events-none absolute -top-24 -left-20 w-80 h-80 rounded-full bg-fuchsia-600/25 blur-[100px]" />
        <div className="sv-ambient-orb-slow pointer-events-none absolute -bottom-24 -right-16 w-96 h-96 rounded-full bg-blue-600/25 blur-[110px]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090E1C] via-[#090E1C]/45 to-[#090E1C]/60" />

        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 flex items-center"
        >
          <motion.div
            whileHover={{ scale: 1.05 }}
            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            className="sv-brand-glow w-28 h-28 rounded-3xl bg-white p-1.5 flex items-center justify-center overflow-hidden ring-1 ring-white/40 shadow-[0_14px_40px_-8px_rgba(45,212,191,0.5)]"
          >
            <img
              src="/assets/aistudio/Centered_stacked_Skillvex_logo_4a3f6655.png"
              alt="Skillvex"
              className="w-full h-full object-contain"
            />
          </motion.div>
        </motion.div>

        <motion.div
          key={isRegister ? 'copy-reg' : 'copy-login'}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 max-w-md space-y-6"
        >
          <h1
            className="font-display text-4xl font-semibold tracking-tight text-white leading-tight"
            style={{ textWrap: 'balance' }}
          >
            {isRegister
              ? 'Build resumes, match roles, and track every application in one studio.'
              : 'Precision resume crafting backed by real AI auditing.'}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Access 1,080+ distinct layout templates, instant ATS auditing, tailored cover letters,
            career roadmaps, and document exports saved securely to PostgreSQL.
          </p>
          <div className="grid grid-cols-3 gap-6 pt-4 border-t border-white/10">
            <div>
              <p className="font-display text-2xl font-semibold text-white tabular-nums">1,080+</p>
              <p className="text-xs text-slate-400 mt-0.5">Distinct templates</p>
            </div>
            <div>
              <p className="font-display text-2xl font-semibold text-white tabular-nums">12</p>
              <p className="text-xs text-slate-400 mt-0.5">Layout engines</p>
            </div>
            <div>
              <p className="font-display text-2xl font-semibold text-white tabular-nums">3</p>
              <p className="text-xs text-slate-400 mt-0.5">Export formats</p>
            </div>
          </div>
        </motion.div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-indigo-300 shrink-0" />
          <span>Verified Firebase authentication with isolated per-user PostgreSQL storage</span>
        </div>
      </div>

      {/* Form Side */}
      <div
        className={`relative flex items-center justify-center p-6 sm:p-10 lg:p-16 lg:col-span-6 ${
          isRegister ? 'lg:order-1' : 'lg:order-2'
        }`}
      >
        <div className="sv-ambient-orb pointer-events-none absolute top-12 right-12 w-64 h-64 rounded-full bg-violet-600/18 blur-[100px]" />
        <div className="sv-ambient-orb-slow pointer-events-none absolute bottom-10 left-10 w-72 h-72 rounded-full bg-cyan-500/12 blur-[110px]" />
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full max-w-md space-y-8 p-7 sm:p-8 rounded-2xl sv-glass"
        >
          <div className="flex lg:hidden justify-center">
            <div className="sv-brand-glow w-24 h-24 rounded-2xl bg-white p-1.5 flex items-center justify-center overflow-hidden ring-1 ring-white/30 shadow-[0_10px_28px_-6px_rgba(45,212,191,0.45)]">
              <img
                src="/assets/aistudio/Centered_stacked_Skillvex_logo_4a3f6655.png"
                alt="Skillvex"
                className="w-full h-full object-contain"
              />
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${mode}-${regStep}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {mode === 'login' && (
                <>
                  <div className="space-y-2">
                    <h2 className="font-display text-3xl font-semibold tracking-tight text-white">
                      {mobileOAuthStart ? 'Sign in to Skillvex App' : 'Welcome back'}
                    </h2>
                    <p className="text-sm text-slate-400">
                      {mobileOAuthStart
                        ? 'Continue with Google in your browser to securely return to the Android app.'
                        : 'Sign in to open your resumes, templates, and job tracker.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogle}
                    disabled={anyLoading}
                    className="w-full h-11 rounded-lg bg-white text-slate-900 font-medium text-sm flex items-center justify-center gap-3 hover:bg-slate-100 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.86c2.26-2.09 3.56-5.17 3.56-8.87Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A12 12 0 0 0 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.27 14.29a7.17 7.17 0 0 1 0-4.58V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
                      />
                    </svg>
                    <span>{googleLoading ? 'Connecting…' : 'Continue with Google'}</span>
                  </button>

                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span className="flex-1 h-px bg-slate-800" />
                    <span>or continue with email</span>
                    <span className="flex-1 h-px bg-slate-800" />
                  </div>

                  {info && (
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{info}</span>
                    </div>
                  )}

                  {renderErrorBox()}

                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-1.5">
                      <label htmlFor="login-email" className="block text-xs font-medium text-slate-300">
                        Email address
                      </label>
                      <input
                        id="login-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full h-11 px-3.5 rounded-xl bg-white/[0.04] border border-indigo-300/20 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/60"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label htmlFor="login-pw" className="block text-xs font-medium text-slate-300">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setInfo('');
                            setMode('forgot');
                          }}
                          className="text-xs text-violet-300 hover:text-violet-200 cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          id="login-pw"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full h-11 pl-3.5 pr-10 rounded-xl bg-white/[0.04] border border-indigo-300/20 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/60"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-slate-600 bg-slate-900 text-violet-500 focus:ring-violet-500"
                      />
                      <span>Keep me signed in on this device</span>
                    </label>

                    <button
                      type="submit"
                      disabled={anyLoading}
                      className="w-full h-11 rounded-full sv-neon-btn text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer"
                    >
                      <span>{formLoading ? 'Signing in…' : 'Sign in'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>

                  <p className="text-center text-xs text-slate-400">
                    New to Skillvex?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setRegStep(1);
                        setMode('register');
                      }}
                      className="text-indigo-400 hover:text-indigo-300 font-medium cursor-pointer"
                    >
                      Create an account
                    </button>
                  </p>
                </>
              )}

              {mode === 'register' && (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-indigo-400">
                      <span>Step {regStep} of 2</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-400">
                        {regStep === 1 ? 'Account details' : 'Security setup'}
                      </span>
                    </div>
                    <h2 className="font-display text-3xl font-semibold tracking-tight text-white">
                      Create your studio account
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="h-1 rounded-full bg-indigo-500" />
                    <div className={`h-1 rounded-full transition-colors ${regStep === 2 ? 'bg-indigo-500' : 'bg-slate-800'}`} />
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogle}
                    disabled={anyLoading}
                    className="w-full h-11 rounded-lg bg-white text-slate-900 font-medium text-sm flex items-center justify-center gap-3 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <span>{googleLoading ? 'Connecting…' : 'Sign up with Google'}</span>
                  </button>

                  {renderErrorBox()}

                  <form onSubmit={handleRegister} className="space-y-4">
                    {regStep === 1 ? (
                      <>
                        <div className="space-y-1.5">
                          <label htmlFor="reg-name" className="block text-xs font-medium text-slate-300">
                            Full name
                          </label>
                          <input
                            id="reg-name"
                            type="text"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Alex Morgan"
                            className="w-full h-11 px-3.5 rounded-lg bg-slate-900 border border-slate-700/80 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="reg-email" className="block text-xs font-medium text-slate-300">
                            Email address
                          </label>
                          <input
                            id="reg-email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="alex@example.com"
                            className="w-full h-11 px-3.5 rounded-lg bg-slate-900 border border-slate-700/80 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                          />
                        </div>
                        <button
                          type="submit"
                          className="w-full h-11 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <span>Continue</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="space-y-1.5">
                          <label htmlFor="reg-pw" className="block text-xs font-medium text-slate-300">
                            Password
                          </label>
                          <input
                            id="reg-pw"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Minimum 8 characters"
                            className="w-full h-11 px-3.5 rounded-lg bg-slate-900 border border-slate-700/80 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                          />
                          {password && (
                            <div className="space-y-1 pt-1">
                              <div className="grid grid-cols-4 gap-1">
                                {[1, 2, 3, 4].map((idx) => (
                                  <div
                                    key={idx}
                                    className={`h-1 rounded-full ${
                                      idx <= strength.score ? strength.color : 'bg-slate-800'
                                    }`}
                                  />
                                ))}
                              </div>
                              <p className="text-xs text-slate-400">Strength: {strength.label}</p>
                            </div>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="reg-confirm" className="block text-xs font-medium text-slate-300">
                            Confirm password
                          </label>
                          <input
                            id="reg-confirm"
                            type={showPassword ? 'text' : 'password'}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Repeat password"
                            className="w-full h-11 px-3.5 rounded-lg bg-slate-900 border border-slate-700/80 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                          />
                        </div>
                        <label className="flex items-start gap-2.5 text-xs text-slate-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={acceptTerms}
                            onChange={(e) => setAcceptTerms(e.target.checked)}
                            className="mt-0.5 rounded border-slate-600 bg-slate-900 text-indigo-500"
                          />
                          <span>
                            I agree to the Terms of Service and Privacy Policy for storing my resume data securely.
                          </span>
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setRegStep(1)}
                            className="h-11 px-4 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm flex items-center gap-1 cursor-pointer"
                          >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Back</span>
                          </button>
                          <button
                            type="submit"
                            disabled={anyLoading}
                            className="flex-1 h-11 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm cursor-pointer disabled:opacity-60"
                          >
                            {formLoading ? 'Creating account…' : 'Create account'}
                          </button>
                        </div>
                      </>
                    )}
                  </form>

                  <p className="text-center text-xs text-slate-400">
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setMode('login');
                      }}
                      className="text-indigo-400 hover:text-indigo-300 font-medium cursor-pointer"
                    >
                      Sign in
                    </button>
                  </p>
                </>
              )}

              {mode === 'forgot' && (
                <>
                  <div className="space-y-2">
                    <h2 className="font-display text-3xl font-semibold text-white">Reset password</h2>
                    <p className="text-sm text-slate-400">
                      We will send a secure reset link to your email address.
                    </p>
                  </div>
                  {renderErrorBox()}
                  {info && (
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{info}</span>
                    </div>
                  )}
                  <form onSubmit={handleForgot} className="space-y-4">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 px-3.5 rounded-lg bg-slate-900 border border-slate-700/80 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                    />
                    <button
                      type="submit"
                      disabled={anyLoading}
                      className="w-full h-11 rounded-full sv-neon-btn text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
                    >
                      {formLoading ? 'Sending…' : 'Send reset link'}
                    </button>
                  </form>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setInfo('');
                      setMode('login');
                    }}
                    className="text-xs text-violet-300 hover:text-violet-200 cursor-pointer"
                  >
                    Back to sign in
                  </button>
                </>
              )}

              {mode === 'reset' && (
                <>
                  <div className="space-y-2">
                    <h2 className="font-display text-3xl font-semibold text-white">Choose a new password</h2>
                    <p className="text-sm text-slate-400">
                      Enter a strong new password (8+ characters) for your Skillvex account.
                    </p>
                  </div>
                  {renderErrorBox()}
                  <form onSubmit={handleResetPassword} className="space-y-4">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="New password (minimum 8 characters)"
                      className="w-full h-11 px-3.5 rounded-xl bg-white/[0.04] border border-indigo-300/20 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/60"
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      className="w-full h-11 px-3.5 rounded-xl bg-white/[0.04] border border-indigo-300/20 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/60"
                    />
                    <button
                      type="submit"
                      disabled={anyLoading}
                      className="w-full h-11 rounded-full sv-neon-btn text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
                    >
                      {formLoading ? 'Updating…' : 'Update password'}
                    </button>
                  </form>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      onClearAuthTokens?.();
                      setMode('login');
                    }}
                    className="text-xs text-violet-300 hover:text-violet-200 cursor-pointer"
                  >
                    Back to sign in
                  </button>
                </>
              )}

              {mode === 'verify' && (
                <div className="space-y-5 text-center">
                  <div
                    className={`w-12 h-12 rounded-xl mx-auto flex items-center justify-center border ${
                      verifyState === 'error'
                        ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                        : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                    }`}
                  >
                    {verifyState === 'error' ? (
                      <AlertTriangle className="w-6 h-6" />
                    ) : verifyState === 'success' ? (
                      <CheckCircle2 className="w-6 h-6" />
                    ) : (
                      <Mail className="w-6 h-6" />
                    )}
                  </div>
                  <div className="space-y-2">
                    <h2 className="font-display text-2xl font-semibold text-white">
                      {verifyState === 'loading'
                        ? 'Verifying your email…'
                        : verifyState === 'success'
                          ? 'Email verified'
                          : verifyState === 'error'
                            ? 'Verification failed'
                            : 'Verify your email'}
                    </h2>
                    <p className="text-sm text-slate-400">
                      {verifyState === 'loading'
                        ? 'Please wait while we confirm your link.'
                        : verifyState === 'success'
                          ? info || 'Your email address is now verified.'
                          : verifyState === 'error'
                            ? error
                            : `We sent a verification link to ${email || 'your email'}.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAuthTokens?.();
                      setError('');
                      setMode('login');
                    }}
                    className="w-full h-11 rounded-full sv-neon-btn text-white font-semibold text-sm cursor-pointer"
                  >
                    Return to sign in
                  </button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
