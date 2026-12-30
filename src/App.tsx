import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  Bell,
  Briefcase,
  Compass,
  FileText,
  Globe,
  Home,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Mail,
  Menu,
  Moon,
  Plus,
  Settings,
  Shield,
  Sun,
  Target,
  FileSearch,
  X,
} from 'lucide-react';
import { auth, exchangeMobileOAuthCode, logOut } from './lib/firebase.ts';
import { apiDelete, apiGet, apiPost, apiPut } from './lib/api.ts';
import { createEmptyResumeData, DEFAULT_RESUME_STYLE, DEFAULT_SECTION_ORDER } from './shared/sampleResume.ts';
import { AuthView } from './components/AuthView.tsx';
import { OnboardingWizard } from './components/OnboardingWizard.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { ResumeEditorView } from './components/ResumeEditorView.tsx';
import { TemplatesView } from './components/TemplatesView.tsx';
import { AtsView } from './components/AtsView.tsx';
import { JobMatcherView } from './components/JobMatcherView.tsx';
import { CoverLettersView, type CoverLetterPrefill } from './components/CoverLettersView.tsx';
import { CareerAssistantView } from './components/CareerAssistantView.tsx';
import { PortfolioView } from './components/PortfolioView.tsx';
import { TrackerView } from './components/TrackerView.tsx';
import { AdminView, NotificationsView, SettingsView } from './components/AdminAndSettingsViews.tsx';
import { PublicPortfolioView, PublicResumeView } from './components/PublicViews.tsx';
import { WorkspaceSkeleton } from './components/Skeletons.tsx';
import type {
  AppRoute,
  AtsAnalysisRecord,
  CareerPlanRecord,
  CoverLetterRecord,
  JobApplicationRecord,
  JobMatchRecord,
  NotificationRecord,
  PortfolioRecord,
  ResumeRecord,
  ResumeTemplate,
  UserProfile,
} from './shared/types.ts';

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const publicShareSlug = params.get('share');
  const publicPortfolioSlug = params.get('portfolio');
  const isMobileCallbackPath = window.location.pathname === '/auth/mobile-callback';
  const mobileCallbackCode = params.get('code');

  if (publicShareSlug) return <PublicResumeView slug={publicShareSlug} />;
  if (publicPortfolioSlug) return <PublicPortfolioView slug={publicPortfolioSlug} />;
  if (isMobileCallbackPath && mobileCallbackCode) {
    const deepLink = `skillvex://auth-callback?code=${encodeURIComponent(mobileCallbackCode)}`;
    return (
      <div className="min-h-screen bg-[#050714] text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-2xl sv-glass p-7 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-white p-1.5 mx-auto flex items-center justify-center shadow-[0_0_24px_-4px_rgba(0,229,192,0.45)]">
            <img
              src="/assets/aistudio/Centered_stacked_Skillvex_logo_4a3f6655.png"
              alt="Skillvex"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-bold text-white">Signed in to Skillvex</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Tap below to return to the Skillvex Android app and finish signing in.
            </p>
          </div>
          <a
            href={deepLink}
            className="w-full h-11 rounded-full sv-neon-btn text-white text-sm font-semibold flex items-center justify-center"
          >
            Return to Skillvex App
          </a>
        </div>
      </div>
    );
  }

  return <StudioApp />;
}

function StudioApp() {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('byte-theme') !== 'light');
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [emailSessionActive, setEmailSessionActive] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [activeResume, setActiveResume] = useState<ResumeRecord | null>(null);
  const [analyses, setAnalyses] = useState<AtsAnalysisRecord[]>([]);
  const [matches, setMatches] = useState<JobMatchRecord[]>([]);
  const [coverLetters, setCoverLetters] = useState<CoverLetterRecord[]>([]);
  const [careerPlans, setCareerPlans] = useState<CareerPlanRecord[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioRecord | null>(null);
  const [applications, setApplications] = useState<JobApplicationRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);

  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [coverLetterPrefill, setCoverLetterPrefill] = useState<CoverLetterPrefill | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState('');
  const [bootError, setBootError] = useState('');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('byte-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    if (!mobileMenu) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenu(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenu]);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setFbUser(u);
      setAuthReady(true);
      if (u) {
        setEmailSessionActive(false);
      } else if (!emailSessionActive) {
        setProfile(null);
        setResumes([]);
        setActiveResume(null);
      }
    });
  }, [emailSessionActive]);

  const handleSignOut = async () => {
    setEmailSessionActive(false);
    await logOut();
    setProfile(null);
    setResumes([]);
    setActiveResume(null);
  };

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  };

  const loadWorkspace = async () => {
    setBootError('');
    try {
      const [meRes, resRes, atsRes, mRes, clRes, cpRes, pfRes, appRes, nRes] = await Promise.all([
        apiGet<{ user: UserProfile; favoriteTemplateIds: string[] }>('/api/me'),
        apiGet<{ resumes: ResumeRecord[] }>('/api/resumes'),
        apiGet<{ analyses: AtsAnalysisRecord[] }>('/api/ats'),
        apiGet<{ matches: JobMatchRecord[] }>('/api/matches'),
        apiGet<{ coverLetters: CoverLetterRecord[] }>('/api/cover-letters'),
        apiGet<{ plans: CareerPlanRecord[] }>('/api/career/plans'),
        apiGet<{ portfolio: PortfolioRecord | null }>('/api/portfolio'),
        apiGet<{ applications: JobApplicationRecord[] }>('/api/applications'),
        apiGet<{ notifications: NotificationRecord[] }>('/api/notifications'),
      ]);
      setProfile(meRes.user);
      setFavoriteIds(meRes.favoriteTemplateIds);
      setResumes(resRes.resumes);
      if (!activeResume && resRes.resumes.length > 0) setActiveResume(resRes.resumes[0]);
      setAnalyses(atsRes.analyses);
      setMatches(mRes.matches);
      setCoverLetters(clRes.coverLetters);
      setCareerPlans(cpRes.plans);
      setPortfolio(pfRes.portfolio);
      setApplications(appRes.applications);
      setNotifications(nRes.notifications);
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'Unable to load workspace.');
    }
  };

  useEffect(() => {
    if (fbUser || emailSessionActive) loadWorkspace();
  }, [fbUser?.uid, emailSessionActive]);

  const initialParams = new URLSearchParams(window.location.search);
  const [authResetToken, setAuthResetToken] = useState<string | null>(() => initialParams.get('resetToken'));
  const [authVerifyToken, setAuthVerifyToken] = useState<string | null>(() => initialParams.get('verifyToken'));
  const [mobileOAuthStart] = useState<boolean>(() => initialParams.get('mobileOAuthStart') === '1');
  const [mobileAuthExchanging, setMobileAuthExchanging] = useState<boolean>(() => Boolean(initialParams.get('mobileAuthCode')));

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('mobileAuthCode');
    if (!code) return;
    let active = true;
    const url = new URL(window.location.href);
    url.searchParams.delete('mobileAuthCode');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);

    exchangeMobileOAuthCode(code)
      .then((res) => {
        if (!active) return;
        setProfile(res.user);
        setEmailSessionActive(true);
        notify('Signed in with Google!');
      })
      .catch((err) => {
        if (!active) return;
        notify(err instanceof Error ? err.message : 'Google sign-in expired. Please try again.');
      })
      .finally(() => {
        if (active) setMobileAuthExchanging(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const clearAuthTokensFromUrl = () => {
    setAuthResetToken(null);
    setAuthVerifyToken(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('resetToken');
    url.searchParams.delete('verifyToken');
    url.searchParams.delete('mobileOAuthStart');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  };

  if (!authReady || mobileAuthExchanging) {
    return <WorkspaceSkeleton label={mobileAuthExchanging ? 'Completing sign-in…' : 'Loading Skillvex…'} />;
  }

  if (mobileOAuthStart || authResetToken || authVerifyToken || (!fbUser && !emailSessionActive)) {
    return (
      <AuthView
        initialResetToken={authResetToken}
        initialVerifyToken={authVerifyToken}
        mobileOAuthStart={mobileOAuthStart}
        onClearAuthTokens={clearAuthTokensFromUrl}
        onEmailAuthSuccess={(user, notice) => {
          setProfile(user);
          setEmailSessionActive(true);
          if (notice) notify(notice);
        }}
      />
    );
  }

  if (bootError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050714] text-slate-100 p-6">
        <div className="max-w-md w-full text-center space-y-4 p-8 rounded-2xl sv-glass">
          <h1 className="font-display text-xl font-semibold">Workspace could not load</h1>
          <p className="text-sm text-slate-300">{bootError}</p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={loadWorkspace}
              className="h-9 px-5 rounded-full sv-neon-btn text-white text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="h-9 px-4 rounded-full border border-indigo-300/25 text-xs cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return <WorkspaceSkeleton label="Syncing profile…" />;
  }

  if (!profile.onboardingCompleted) {
    return (
      <OnboardingWizard
        user={profile}
        onComplete={async (patch) => {
          const res = await apiPut<{ user: UserProfile }>('/api/me', patch);
          setProfile(res.user);
        }}
      />
    );
  }

  const createResume = async (fromProfile = true) => {
    try {
      const data = createEmptyResumeData(
        fromProfile
          ? {
              fullName: profile.fullName,
              email: profile.email,
              headline: profile.targetJobTitle,
              skills: profile.skills,
              summary: profile.careerGoals,
              education: profile.education,
            }
          : undefined,
      );
      const res = await apiPost<{ resume: ResumeRecord }>('/api/resumes', {
        title: fromProfile && profile.targetJobTitle ? `${profile.targetJobTitle} Resume` : 'Untitled Resume',
        templateId: 'tpl-0001',
        data,
        style: DEFAULT_RESUME_STYLE,
        sectionOrder: DEFAULT_SECTION_ORDER,
      });
      setResumes((prev) => [res.resume, ...prev]);
      setActiveResume(res.resume);
      setRoute('editor');
      notify('Resume created.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create resume.');
    }
  };

  const duplicateResume = async (id: string) => {
    try {
      const res = await apiPost<{ resume: ResumeRecord }>(`/api/resumes/${id}/duplicate`, {});
      setResumes((prev) => [res.resume, ...prev]);
      notify('Resume duplicated.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to duplicate resume.');
    }
  };

  const deleteResume = async (id: string) => {
    try {
      await apiDelete(`/api/resumes/${id}`);
      const next = resumes.filter((r) => r.id !== id);
      setResumes(next);
      if (activeResume?.id === id) setActiveResume(next[0] ?? null);
      notify('Resume deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete resume.');
    }
  };

  const toggleFavorite = async (id: string) => {
    try {
      const res = await apiPost<{ favoriteTemplateIds: string[] }>(`/api/templates/${id}/favorite`, {});
      setFavoriteIds(res.favoriteTemplateIds);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update favorite.');
    }
  };

  const applyTemplate = async (template: ResumeTemplate) => {
    if (!activeResume) {
      const data = createEmptyResumeData({
        fullName: profile.fullName,
        email: profile.email,
        headline: profile.targetJobTitle,
        skills: profile.skills,
      });
      const res = await apiPost<{ resume: ResumeRecord }>('/api/resumes', {
        title: `${template.name} Resume`,
        templateId: template.id,
        data,
        style: {
          ...DEFAULT_RESUME_STYLE,
          accentColor: template.accentColor,
          fontFamily: template.fontFamily,
          density: template.density,
        },
        sectionOrder: DEFAULT_SECTION_ORDER,
      });
      setResumes((prev) => [res.resume, ...prev]);
      setActiveResume(res.resume);
      setRoute('editor');
      notify(`Started resume with ${template.name}.`);
      return;
    }

    const updatedStyle = {
      ...activeResume.style,
      accentColor: template.accentColor,
      fontFamily: template.fontFamily,
      density: template.density,
    };
    const res = await apiPut<{ resume: ResumeRecord }>(`/api/resumes/${activeResume.id}`, {
      templateId: template.id,
      style: updatedStyle,
    });
    setActiveResume(res.resume);
    setResumes((prev) => prev.map((r) => (r.id === res.resume.id ? res.resume : r)));
    setRoute('editor');
    notify(`Applied ${template.name}.`);
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const navItems: { id: AppRoute; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'editor', label: 'Resume Editor', icon: FileText },
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    { id: 'ats', label: 'ATS Analyzer', icon: FileSearch },
    { id: 'matcher', label: 'Job Matcher', icon: Target },
    { id: 'cover-letters', label: 'Cover Letters', icon: Mail },
    { id: 'career', label: 'Career Assistant', icon: Compass },
    { id: 'portfolio', label: 'Portfolio', icon: Globe },
    { id: 'tracker', label: 'Job Tracker', icon: Briefcase },
    { id: 'notifications', label: unreadCount ? `Alerts (${unreadCount})` : 'Alerts', icon: Bell },
    { id: 'settings', label: 'Settings', icon: Settings },
    ...(profile.role === 'admin' ? [{ id: 'admin' as AppRoute, label: 'Admin', icon: Shield }] : []),
  ];

  const activeNavLabel = navItems.find((n) => n.id === route)?.label ?? route.replace('-', ' ');
  const userInitial = (profile.fullName || profile.email || 'U').trim().charAt(0).toUpperCase();

  const renderSidebar = (variant: 'desktop' | 'mobile') => {
    const isMobile = variant === 'mobile';
    return (
      <div
        className={`relative flex flex-col h-full p-4 ${
          isMobile ? 'pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]' : ''
        }`}
      >
        {!isMobile && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -right-12 bottom-16 w-40 h-56 rounded-full bg-indigo-500/20 blur-3xl hidden dark:block sv-ambient-orb-slow" />
            <div className="absolute -left-12 -bottom-10 w-44 h-44 rounded-full bg-fuchsia-500/25 blur-3xl hidden dark:block sv-ambient-orb" />
          </div>
        )}

        <div className="relative z-10 shrink-0 space-y-3">
          {isMobile && (
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Navigation
              </span>
              <button
                type="button"
                onClick={() => setMobileMenu(false)}
                aria-label="Close navigation"
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <motion.div
            whileHover={{ scale: 1.02 }}
            transition={{ type: 'spring', stiffness: 360, damping: 22 }}
            className={`w-full ${isMobile ? 'h-20' : 'h-24'} rounded-2xl bg-white border border-slate-200/90 dark:border-teal-300/30 shadow-sm dark:shadow-[0_0_26px_-6px_rgba(45,212,191,0.45)] flex items-center justify-center p-1 overflow-hidden sv-brand-glow`}
          >
            <img
              src="/assets/aistudio/Centered_stacked_Skillvex_logo_4a3f6655.png"
              alt="Skillvex"
              className="w-full h-full object-contain"
            />
          </motion.div>
        </div>

        <nav className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain mt-5 pr-1 -mr-1 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileHover={{ x: 2 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.14 }}
                onClick={() => {
                  setRoute(item.id);
                  setMobileMenu(false);
                }}
                className={`relative w-full h-10 px-3.5 rounded-xl text-[13px] font-medium flex items-center gap-3 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'text-slate-600 dark:text-slate-300/85 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={isMobile ? 'sv-active-nav-mobile' : 'sv-active-nav-desktop'}
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-xl sv-nav-active -z-0"
                  />
                )}
                <Icon className={`relative z-10 w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                <span className="relative z-10">{item.label}</span>
              </motion.button>
            );
          })}
        </nav>

        <div
          className={`relative z-10 shrink-0 mt-4 p-3 rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-400/20 space-y-2.5 ${
            isMobile ? '' : 'backdrop-blur-md'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {profile.photoUrl ? (
              <img
                src={profile.photoUrl}
                alt={profile.fullName || 'User avatar'}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover bg-slate-800 shrink-0 ring-2 ring-violet-500/40"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-white font-display font-semibold text-sm flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(139,92,246,0.45)]">
                {userInitial}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate text-slate-900 dark:text-white">
                {profile.fullName || 'User'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{profile.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full h-8 px-3 rounded-lg border border-slate-200 dark:border-indigo-300/15 bg-white/70 dark:bg-white/[0.04] hover:bg-slate-200/70 dark:hover:bg-white/[0.09] text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F4F6FB] dark:bg-[#050714] text-slate-900 dark:text-slate-100 relative overflow-x-clip">
      {/* Subtle animated cosmic backdrop orbs (dark mode only) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-[-10%] right-[8%] w-96 h-96 rounded-full bg-violet-600/12 blur-[120px] hidden dark:block sv-ambient-orb"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-[-12%] left-[20%] w-[28rem] h-[28rem] rounded-full bg-sky-500/10 blur-[130px] hidden dark:block sv-ambient-orb-slow"
      />

      {/* Desktop Floating Glass Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 p-3 sticky top-0 h-screen z-20">
        <div className="h-full rounded-2xl bg-white dark:bg-transparent dark:sv-sidebar-ambient border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_0_40px_-15px_rgba(124,58,237,0.4)] overflow-hidden">
          {renderSidebar('desktop')}
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenu && (
          <motion.button
            key="sv-mobile-backdrop"
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            aria-label="Close navigation"
            onClick={() => setMobileMenu(false)}
            className="no-print lg:hidden fixed inset-0 z-[100] bg-[rgba(0,0,0,0.7)] touch-none cursor-default"
          />
        )}
        {mobileMenu && (
          <motion.aside
            key="sv-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            initial={{ x: '-100%', opacity: 1 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-100%', opacity: 1 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="no-print lg:hidden dark fixed top-0 bottom-0 left-0 z-[110] w-[min(17rem,84vw)] h-[100dvh] bg-[#0B0F1F] backdrop-blur-none border-r border-indigo-400/20 shadow-2xl overflow-hidden overscroll-contain"
          >
            {renderSidebar('mobile')}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header className="no-print h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200/80 dark:border-indigo-400/15 bg-white/80 dark:bg-[#070A1A]/75 backdrop-blur-xl sticky top-0 z-30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-500 dark:text-slate-300 cursor-pointer"
            >
              {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Home className="w-4 h-4 text-violet-500 dark:text-violet-400 shrink-0 hidden sm:block" />
            <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-white border border-slate-200 dark:border-white/25 overflow-hidden flex items-center justify-center shrink-0 shadow-sm">
                <img
                  src="/assets/aistudio/Centered_stacked_Skillvex_logo_4a3f6655.png"
                  alt="Skillvex"
                  className="w-full h-full object-contain"
                />
              </span>
              <span className="font-medium text-slate-700 dark:text-slate-200">Skillvex</span>
              <span className="text-slate-400 dark:text-slate-600">/</span>
              <span className="capitalize text-slate-600 dark:text-slate-300">{activeNavLabel}</span>
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle theme"
              className="h-9 px-3 rounded-full border border-slate-200 dark:border-indigo-400/25 bg-white/70 dark:bg-white/[0.04] hover:dark:bg-white/[0.09] flex items-center gap-1.5 text-slate-600 dark:text-slate-200 transition-colors cursor-pointer"
            >
              <Sun className={`w-3.5 h-3.5 transition-transform duration-300 ${!darkMode ? 'text-amber-500 rotate-0 scale-110' : 'text-slate-400 -rotate-45 scale-90'}`} />
              <span className="text-slate-300 dark:text-slate-600 text-[10px]">/</span>
              <Moon className={`w-3.5 h-3.5 transition-transform duration-300 ${darkMode ? 'text-violet-300 rotate-0 scale-110' : 'text-slate-400 rotate-45 scale-90'}`} />
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setRoute('notifications')}
              aria-label="Open notifications"
              className="relative h-9 w-9 rounded-full border border-slate-200 dark:border-indigo-400/25 bg-white/70 dark:bg-white/[0.04] hover:dark:bg-white/[0.09] flex items-center justify-center text-slate-600 dark:text-slate-200 transition-colors cursor-pointer"
            >
              <Bell className={`w-4 h-4 ${unreadCount > 0 ? 'sv-bell-alert' : ''}`} />
              {unreadCount > 0 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-[0_0_10px_rgba(244,63,94,0.65)]"
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </motion.span>
              )}
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => createResume(true)}
              className="h-9 px-4 rounded-full sv-neon-btn text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Resume</span>
            </motion.button>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8 max-w-[1440px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
          {route === 'dashboard' && (
            <DashboardView
              user={profile}
              resumes={resumes}
              analyses={analyses}
              matches={matches}
              applications={applications}
              favoritesCount={favoriteIds.length}
              onNavigate={setRoute}
              onCreateResume={createResume}
              onOpenResume={(r) => {
                setActiveResume(r);
                setRoute('editor');
              }}
              onDuplicateResume={duplicateResume}
              onDeleteResume={deleteResume}
            />
          )}

          {route === 'editor' && (
            activeResume ? (
              <ResumeEditorView
                resume={activeResume}
                onChange={(updated) => {
                  setActiveResume(updated);
                  setResumes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
                }}
                onOpenTemplates={() => setRoute('templates')}
                onNotify={notify}
              />
            ) : (
              <div className="p-12 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] text-center space-y-4">
                <FileText className="w-8 h-8 mx-auto text-slate-400" />
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-semibold">No active resume selected</h2>
                  <p className="text-sm text-slate-500">Create a resume to open the live editor and export tools.</p>
                </div>
                <button
                  type="button"
                  onClick={() => createResume(true)}
                  className="h-9 px-4 rounded-lg sv-neon-btn text-white text-xs font-medium cursor-pointer"
                >
                  Create Resume
                </button>
              </div>
            )
          )}

          {route === 'templates' && (
            <TemplatesView
              favoriteIds={favoriteIds}
              onToggleFavorite={toggleFavorite}
              onApplyTemplate={applyTemplate}
              activeTemplateId={activeResume?.templateId}
            />
          )}

          {route === 'ats' && (
            <AtsView
              resumes={resumes}
              analyses={analyses}
              onNewAnalysis={(a) => setAnalyses((prev) => [a, ...prev])}
              onOpenResume={(resumeId) => {
                const target = resumes.find((r) => r.id === resumeId);
                if (target) {
                  setActiveResume(target);
                  setRoute('editor');
                }
              }}
              onOpenMatcher={() => setRoute('matcher')}
              onNotify={notify}
            />
          )}

          {route === 'matcher' && (
            <JobMatcherView
              resumes={resumes}
              matches={matches}
              onNewMatch={(m) => setMatches((prev) => [m, ...prev])}
              onTailorResume={async (match) => {
                try {
                  const base =
                    (match.resumeId ? resumes.find((r) => r.id === match.resumeId) : null) ??
                    activeResume ??
                    resumes[0] ??
                    null;
                  const baseData = base
                    ? base.data
                    : createEmptyResumeData({
                        fullName: profile.fullName,
                        email: profile.email,
                        headline: match.jobTitle || profile.targetJobTitle,
                        skills: profile.skills,
                      });
                  const tailoredData = {
                    ...baseData,
                    personal: {
                      ...baseData.personal,
                      headline: baseData.personal.headline || match.jobTitle || '',
                    },
                    summary: match.result.tailoredSummary || baseData.summary,
                  };
                  const roleLabel = [match.jobTitle, match.company].filter(Boolean).join(' @ ');
                  const res = await apiPost<{ resume: ResumeRecord }>('/api/resumes', {
                    title: `${base ? base.title : 'Resume'} — ${roleLabel || 'Tailored'}`,
                    templateId: base?.templateId ?? 'tpl-0001',
                    data: tailoredData,
                    style: base?.style ?? DEFAULT_RESUME_STYLE,
                    sectionOrder: base?.sectionOrder ?? DEFAULT_SECTION_ORDER,
                  });
                  setResumes((prev) => [res.resume, ...prev]);
                  setActiveResume(res.resume);
                  setRoute('editor');
                  notify('Created tailored resume copy with matched summary.');
                } catch (err) {
                  notify(err instanceof Error ? err.message : 'Unable to create tailored resume.');
                }
              }}
              onSaveToTracker={async (match) => {
                try {
                  await apiPost('/api/applications', {
                    company: match.company || 'Target Company',
                    jobTitle: match.jobTitle || match.result.extractedTitle || 'Target Role',
                    status: 'Interested',
                    appliedDate: '',
                    jobDescription: match.jobDescription,
                    notes: `Job Match: ${match.matchScore}%\nMatching: ${match.result.matchingSkills.join(', ') || 'None'}\nMissing: ${match.result.missingSkills.join(', ') || 'None'}`,
                  });
                  const appRes = await apiGet<{ applications: JobApplicationRecord[] }>('/api/applications');
                  setApplications(appRes.applications);
                  notify(`Saved "${match.jobTitle || 'Role'}" to Job Tracker.`);
                } catch (err) {
                  notify(err instanceof Error ? err.message : 'Unable to save to Job Tracker.');
                }
              }}
              onGenerateCoverLetter={(match) => {
                setCoverLetterPrefill({
                  company: match.company || '',
                  jobTitle: match.jobTitle || match.result.extractedTitle || '',
                  resumeId: match.resumeId ?? resumes[0]?.id ?? null,
                  jobDescription: match.jobDescription || '',
                });
                setRoute('cover-letters');
                notify('Prefilled Cover Letter Builder from match.');
              }}
              onNotify={notify}
            />
          )}

          {route === 'cover-letters' && (
            <CoverLettersView
              resumes={resumes}
              coverLetters={coverLetters}
              prefill={coverLetterPrefill}
              onClearPrefill={() => setCoverLetterPrefill(null)}
              onRefresh={async () => {
                const res = await apiGet<{ coverLetters: CoverLetterRecord[] }>('/api/cover-letters');
                setCoverLetters(res.coverLetters);
              }}
              onNotify={notify}
            />
          )}

          {route === 'career' && (
            <CareerAssistantView
              user={profile}
              plans={careerPlans}
              onNewPlan={(p) => setCareerPlans((prev) => [p, ...prev])}
              onNotify={notify}
            />
          )}

          {route === 'portfolio' && (
            <PortfolioView
              user={profile}
              resumes={resumes}
              portfolio={portfolio}
              onSave={setPortfolio}
              onNotify={notify}
            />
          )}

          {route === 'tracker' && (
            <TrackerView
              applications={applications}
              onRefresh={async () => {
                const res = await apiGet<{ applications: JobApplicationRecord[] }>('/api/applications');
                setApplications(res.applications);
              }}
              onNotify={notify}
            />
          )}

          {route === 'notifications' && (
            <NotificationsView
              notifications={notifications}
              onRefresh={async () => {
                const res = await apiGet<{ notifications: NotificationRecord[] }>('/api/notifications');
                setNotifications(res.notifications);
              }}
            />
          )}

          {route === 'settings' && (
            <SettingsView
              user={profile}
              onSave={setProfile}
              darkMode={darkMode}
              onToggleTheme={() => setDarkMode((d) => !d)}
              onNotify={notify}
            />
          )}

          {route === 'admin' && profile.role === 'admin' && (
            <AdminView currentUserId={profile.id} onNotify={notify} />
          )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/80 dark:border-indigo-400/20 bg-white/95 dark:bg-[#0B0F1F]/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {([
            { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
            { id: 'editor', label: 'Editor', icon: FileText },
            { id: 'ats', label: 'ATS', icon: FileSearch },
            { id: 'tracker', label: 'Tracker', icon: Briefcase },
          ] as const).map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-violet-600 dark:text-teal-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sv-mobile-tab-bar"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute top-0 w-10 h-0.5 rounded-full bg-violet-600 dark:bg-teal-300"
                  />
                )}
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenu(true)}
            className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors cursor-pointer ${
              mobileMenu
                ? 'text-violet-600 dark:text-teal-300'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span>Menu</span>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="no-print fixed bottom-20 lg:bottom-5 right-4 lg:right-5 z-50 px-4 py-2.5 rounded-xl bg-[#0B0F24]/95 backdrop-blur-xl text-white text-xs font-medium border border-violet-400/35 shadow-[0_0_30px_rgba(124,58,237,0.45)]"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
