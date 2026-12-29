import { motion } from 'framer-motion';
import {
  AreaChart,
  Area,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  Copy,
  FileText,
  GraduationCap,
  LayoutGrid,
  Play,
  Search,
  Star,
  Trash2,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type {
  AppRoute,
  AtsAnalysisRecord,
  JobApplicationRecord,
  JobMatchRecord,
  ResumeRecord,
  UserProfile,
} from '../shared/types.ts';
import { TOTAL_TEMPLATES_COUNT } from '../shared/templates.ts';

function MiniWaveSparkline({
  stroke,
  gradId,
  path,
  areaPath,
}: {
  stroke: string;
  gradId: string;
  path: string;
  areaPath: string;
}) {
  return (
    <svg
      viewBox="0 0 110 44"
      className="w-24 h-10 overflow-visible shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.45" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path
        d={areaPath}
        fill={`url(#${gradId})`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.7, delay: 0.25 }}
      />
      <motion.path
        d={path}
        fill="none"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        style={{ filter: `drop-shadow(0 0 6px ${stroke})` }}
      />
    </svg>
  );
}

export function DashboardView({
  user,
  resumes,
  analyses,
  matches,
  applications,
  favoritesCount,
  onNavigate,
  onCreateResume,
  onOpenResume,
  onDuplicateResume,
  onDeleteResume,
}: {
  user: UserProfile;
  resumes: ResumeRecord[];
  analyses: AtsAnalysisRecord[];
  matches: JobMatchRecord[];
  applications: JobApplicationRecord[];
  favoritesCount: number;
  onNavigate: (route: AppRoute) => void;
  onCreateResume: (fromProfile?: boolean) => void;
  onOpenResume: (r: ResumeRecord) => void;
  onDuplicateResume: (id: string) => void;
  onDeleteResume: (id: string) => void;
}) {
  const avgAts =
    analyses.length > 0
      ? Math.round(analyses.reduce((acc, a) => acc + a.overallScore, 0) / analyses.length)
      : resumes.filter((r) => r.atsScore !== null).length > 0
        ? Math.round(
            resumes.reduce((acc, r) => acc + (r.atsScore ?? 0), 0) /
              resumes.filter((r) => r.atsScore !== null).length,
          )
        : null;

  const avgMatch =
    matches.length > 0
      ? Math.round(matches.reduce((acc, m) => acc + m.matchScore, 0) / matches.length)
      : null;

  const totalDownloads = resumes.reduce((acc, r) => acc + (r.downloads ?? 0), 0);

  const stages = ['Interested', 'Applied', 'Screening', 'Interview', 'Offer', 'Accepted'];
  const pipelineCounts = stages.map((status) => ({
    status,
    count: applications.filter((a) => a.status === status).length,
  }));

  const maxPipeline = Math.max(4, ...pipelineCounts.map((p) => p.count));

  const displayName = (user.fullName || user.email.split('@')[0] || 'Creator').trim();

  const kpiCards = [
    {
      label: 'Total resumes',
      value: String(resumes.length),
      sub: `↑ ${totalDownloads} exports`,
      subColor: 'text-emerald-500 dark:text-emerald-400',
      icon: FileText,
      iconBg: 'from-blue-500 to-cyan-400 shadow-[0_0_18px_rgba(56,189,248,0.45)]',
      borderHover: 'hover:border-sky-400/50 dark:border-sky-500/25',
      glowBg: 'from-sky-500/10',
      stroke: '#38BDF8',
      gradId: 'sv-wave-blue',
      path: 'M2 36 C 20 34, 30 22, 46 26 C 62 30, 74 28, 108 6',
      areaPath: 'M2 36 C 20 34, 30 22, 46 26 C 62 30, 74 28, 108 6 L 108 44 L 2 44 Z',
    },
    {
      label: 'Average ATS score',
      value: avgAts !== null ? `${avgAts}` : '—',
      sub: `↑ ${analyses.length} audits`,
      subColor: 'text-emerald-500 dark:text-emerald-400',
      icon: Star,
      iconBg: 'from-violet-600 to-fuchsia-500 shadow-[0_0_18px_rgba(168,85,247,0.45)]',
      borderHover: 'hover:border-violet-400/50 dark:border-violet-500/25',
      glowBg: 'from-violet-500/10',
      stroke: '#A855F7',
      gradId: 'sv-wave-purple',
      path: 'M2 34 C 24 14, 38 36, 58 28 C 78 20, 88 22, 108 8',
      areaPath: 'M2 34 C 24 14, 38 36, 58 28 C 78 20, 88 22, 108 8 L 108 44 L 2 44 Z',
    },
    {
      label: 'Job match average',
      value: avgMatch !== null ? `${avgMatch}%` : '—',
      sub: `↑ ${matches.length} matches`,
      subColor: 'text-emerald-500 dark:text-emerald-400',
      icon: Search,
      iconBg: 'from-teal-500 to-emerald-400 shadow-[0_0_18px_rgba(45,212,191,0.45)]',
      borderHover: 'hover:border-teal-400/50 dark:border-teal-500/25',
      glowBg: 'from-teal-500/10',
      stroke: '#2DD4BF',
      gradId: 'sv-wave-teal',
      path: 'M2 32 C 20 34, 36 22, 54 24 C 72 26, 86 4, 108 14',
      areaPath: 'M2 32 C 20 34, 36 22, 54 24 C 72 26, 86 4, 108 14 L 108 44 L 2 44 Z',
    },
    {
      label: 'Active applications',
      value: String(applications.length),
      sub: '↑ Tracked in pipeline',
      subColor: 'text-emerald-500 dark:text-emerald-400',
      icon: Zap,
      iconBg: 'from-orange-500 to-amber-400 shadow-[0_0_18px_rgba(251,146,60,0.45)]',
      borderHover: 'hover:border-orange-400/50 dark:border-orange-500/25',
      glowBg: 'from-orange-500/10',
      stroke: '#FB923C',
      gradId: 'sv-wave-orange',
      path: 'M2 36 C 18 36, 34 26, 52 28 C 68 30, 80 12, 92 22 C 98 26, 102 22, 108 10',
      areaPath: 'M2 36 C 18 36, 34 26, 52 28 C 68 30, 80 12, 92 22 C 98 26, 102 22, 108 10 L 108 44 L 2 44 Z',
    },
    {
      label: 'Saved templates',
      value: String(favoritesCount),
      sub: `of ${TOTAL_TEMPLATES_COUNT.toLocaleString()}`,
      subColor: 'text-slate-500 dark:text-slate-400',
      icon: Bookmark,
      iconBg: 'from-purple-600 to-indigo-500 shadow-[0_0_18px_rgba(129,140,248,0.45)]',
      borderHover: 'hover:border-purple-400/50 dark:border-purple-500/25',
      glowBg: 'from-purple-500/10',
      stroke: '#C084FC',
      gradId: 'sv-wave-violet',
      path: 'M2 34 C 22 36, 34 10, 56 18 C 76 26, 86 24, 108 12',
      areaPath: 'M2 34 C 22 36, 34 10, 56 18 C 76 26, 86 24, 108 12 L 108 44 L 2 44 Z',
    },
  ];

  // Radial gauge metrics for ATS score ring
  const gaugeRadius = 46;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeProgress = avgAts !== null ? Math.max(0.05, Math.min(1, avgAts / 100)) : 0.72;
  const gaugeDashOffset = gaugeCircumference * (1 - gaugeProgress);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative rounded-2xl overflow-hidden bg-[#06091A] text-white border border-indigo-400/25 shadow-[0_0_50px_-20px_rgba(124,58,237,0.45)]"
      >
        <img
          src="/src/assets/images/skillvex_hero_banner_1798386807026.jpg"
          alt="Floating glowing resume documents inside luminous orbital rings"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-95 sv-hero-art"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#06091A] via-[#06091A]/85 to-[#06091A]/15" />

        <div className="relative z-10 p-7 sm:p-10 flex flex-col justify-center min-h-[250px] max-w-2xl space-y-5">
          <div className="inline-flex items-center gap-2 w-fit px-3 py-1 rounded-full bg-violet-500/15 border border-violet-400/35 text-xs font-medium text-violet-200 backdrop-blur-md">
            <GraduationCap className="w-3.5 h-3.5 text-violet-300" />
            <span>{user.careerStage || 'Career Studio'}</span>
            {user.targetJobTitle && (
              <>
                <span className="text-violet-400/60">·</span>
                <span className="text-indigo-200">{user.targetJobTitle}</span>
              </>
            )}
          </div>

          <div className="space-y-2.5">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              Welcome back,{' '}
              <span className="bg-gradient-to-r from-violet-400 via-purple-400 to-sky-400 bg-clip-text text-transparent">
                {displayName}
              </span>
            </h1>
            <p className="text-sm sm:text-[15px] text-slate-300/90 leading-relaxed max-w-lg">
              Manage your resumes, audit ATS readiness, tailor applications against job
              descriptions, and explore {TOTAL_TEMPLATES_COUNT.toLocaleString()}+ layout templates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onCreateResume(true)}
              className="h-11 px-5 rounded-full sv-neon-btn text-white text-sm font-semibold flex items-center gap-2.5 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Create New Resume</span>
              <span className="w-5 h-5 rounded-full bg-white text-violet-700 flex items-center justify-center">
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate('templates')}
              className="h-11 px-5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-indigo-300/25 text-white text-sm font-medium flex items-center gap-2 backdrop-blur-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4 text-slate-200" />
              <span>Browse Templates</span>
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.08 + idx * 0.055, ease: [0.22, 1, 0.36, 1] }}
              className={`sv-card-hover relative overflow-hidden p-4 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 ${kpi.borderHover} shadow-sm dark:shadow-[0_12px_30px_-18px_rgba(0,0,0,0.9)] flex flex-col justify-between min-h-[124px]`}
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${kpi.glowBg} via-transparent to-transparent opacity-0 dark:opacity-100`}
              />

              <div className="relative z-10 flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl bg-gradient-to-br ${kpi.iconBg} flex items-center justify-center shrink-0 text-white`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-300/90 truncate">
                    {kpi.label}
                  </p>
                  <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white leading-tight mt-0.5">
                    {kpi.value}
                  </p>
                </div>
              </div>

              <div className="relative z-10 flex items-end justify-between gap-2 mt-2">
                <p className={`text-[11px] font-medium whitespace-nowrap ${kpi.subColor}`}>
                  {kpi.sub}
                </p>
                <MiniWaveSparkline
                  stroke={kpi.stroke}
                  gradId={kpi.gradId}
                  path={kpi.path}
                  areaPath={kpi.areaPath}
                />
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Analytics Row */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Application Pipeline Smooth Glowing Spline Chart */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-20px_rgba(124,58,237,0.35)] space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-600 dark:text-violet-300 shrink-0 shadow-[0_0_16px_rgba(139,92,246,0.28)]">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Application pipeline
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Distribution across tracked stages
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tracker')}
              className="text-xs font-medium text-violet-600 dark:text-violet-300 hover:text-violet-500 dark:hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Open tracker</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={pipelineCounts} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="svPipelineFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A855F7" stopOpacity={0.38} />
                    <stop offset="65%" stopColor="#6366F1" stopOpacity={0.1} />
                    <stop offset="100%" stopColor="#0B0F24" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="svPipelineStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#818CF8" />
                    <stop offset="50%" stopColor="#C084FC" />
                    <stop offset="100%" stopColor="#60A5FA" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="rgba(148, 163, 184, 0.12)"
                  strokeDasharray="3 3"
                  vertical={true}
                />
                <XAxis
                  dataKey="status"
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  axisLine={false}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, maxPipeline]}
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0C1028',
                    border: '1px solid rgba(168, 85, 247, 0.4)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                    boxShadow: '0 0 24px rgba(139, 92, 246, 0.35)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="url(#svPipelineStroke)"
                  strokeWidth={3}
                  fill="url(#svPipelineFill)"
                  dot={{
                    r: 4.5,
                    fill: '#E9D5FF',
                    stroke: '#A855F7',
                    strokeWidth: 2,
                  }}
                  activeDot={{
                    r: 6.5,
                    fill: '#FFFFFF',
                    stroke: '#C084FC',
                    strokeWidth: 3,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* ATS Score Trend Radial Ring Card */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-5 relative overflow-hidden p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-20px_rgba(124,58,237,0.35)] flex flex-col justify-between"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -right-10 w-56 h-40 rounded-full bg-fuchsia-600/20 blur-3xl hidden dark:block"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-12 left-4 w-48 h-32 rounded-full bg-blue-600/15 blur-3xl hidden dark:block"
          />

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-600 dark:text-violet-300 shrink-0 shadow-[0_0_16px_rgba(139,92,246,0.28)]">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  ATS score trend
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Estimated compatibility scores
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ats')}
              className="text-xs font-medium text-violet-600 dark:text-violet-300 hover:text-violet-500 dark:hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Audit</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center py-4 space-y-4">
            <div className="relative w-32 h-32 flex items-center justify-center">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
                <defs>
                  <linearGradient id="svAtsRing" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="50%" stopColor="#8B5CF6" />
                    <stop offset="100%" stopColor="#D946EF" />
                  </linearGradient>
                </defs>
                <circle
                  cx="60"
                  cy="60"
                  r={gaugeRadius}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.16)"
                  strokeWidth="10"
                />
                <motion.circle
                  cx="60"
                  cy="60"
                  r={gaugeRadius}
                  fill="none"
                  stroke="url(#svAtsRing)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={gaugeCircumference}
                  initial={{ strokeDashoffset: gaugeCircumference }}
                  animate={{ strokeDashoffset: gaugeDashOffset }}
                  transition={{ duration: 1.05, delay: 0.42, ease: [0.22, 1, 0.36, 1] }}
                  style={{ filter: 'drop-shadow(0 0 10px rgba(139, 92, 246, 0.65))' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {avgAts !== null ? `${avgAts}` : 'N/A'}
                </span>
                {avgAts !== null && (
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">out of 100</span>
                )}
              </div>
            </div>

            {analyses.length === 0 && avgAts === null ? (
              <>
                <p className="text-xs text-slate-500 dark:text-slate-300/90">
                  No ATS audits recorded yet.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('ats')}
                  className="h-9 px-4 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:brightness-110 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_0_22px_rgba(124,58,237,0.55)] transition-all cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Run your first audit</span>
                </button>
              </>
            ) : (
              <>
                <p className="text-xs text-slate-500 dark:text-slate-300/90">
                  Based on {analyses.length || resumes.filter((r) => r.atsScore !== null).length}{' '}
                  completed compatibility audit{analyses.length === 1 ? '' : 's'}.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('ats')}
                  className="h-9 px-4 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:brightness-110 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_0_22px_rgba(124,58,237,0.55)] transition-all cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Run another audit</span>
                </button>
              </>
            )}
          </div>
        </motion.div>
      </div>

      {/* Recent Resumes */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.42, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 overflow-hidden shadow-sm dark:shadow-[0_12px_40px_-20px_rgba(0,0,0,0.85)]"
      >
        <div className="px-6 py-4 flex items-center justify-between border-b border-slate-200 dark:border-indigo-400/15">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Recent resumes
          </h2>
          <button
            type="button"
            onClick={() => onCreateResume(false)}
            className="text-xs font-medium text-violet-600 dark:text-violet-300 hover:underline cursor-pointer"
          >
            Create blank resume
          </button>
        </div>

        {resumes.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <FileText className="w-8 h-8 mx-auto text-violet-400" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-900 dark:text-white">No resumes yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Start from your profile details, import existing resume text, or open a blank canvas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onCreateResume(true)}
              className="h-9 px-4 rounded-full sv-neon-btn text-white text-xs font-semibold cursor-pointer"
            >
              Create First Resume
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-white/[0.06] text-left text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6 font-medium">Title</th>
                  <th className="py-3 px-4 font-medium">Template</th>
                  <th className="py-3 px-4 font-medium">ATS Score</th>
                  <th className="py-3 px-4 font-medium">Updated</th>
                  <th className="py-3 px-6 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {resumes.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b last:border-b-0 border-slate-100 dark:border-white/[0.06] hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3 px-6">
                      <button
                        type="button"
                        onClick={() => onOpenResume(r)}
                        className="font-medium text-slate-900 dark:text-white hover:text-violet-600 dark:hover:text-violet-300 cursor-pointer text-left"
                      >
                        {r.title}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {r.templateId}
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {r.atsScore !== null ? `${r.atsScore} / 100` : 'Not audited'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {new Date(r.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-6 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onDuplicateResume(r.id)}
                          aria-label="Duplicate resume"
                          className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteResume(r.id)}
                          aria-label="Delete resume"
                          className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </div>
  );
}
