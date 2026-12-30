import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Award,
  Briefcase,
  Check,
  Copy,
  Download,
  FileText,
  Globe,
  GraduationCap,
  Mail,
  MapPin,
  Moon,
  Printer,
  Sun,
} from 'lucide-react';
import { apiPublicGet } from '../lib/api.ts';
import { exportResumeToDocx, exportResumeToPdf } from '../lib/exportDocs.ts';
import { getTemplateById } from '../shared/templates.ts';
import { ResumePreview } from './ResumePreview.tsx';
import { PublicPortfolioSkeleton, PublicResumeSkeleton } from './Skeletons.tsx';
import type { PortfolioRecord, ResumeRecord } from '../shared/types.ts';

function safeHref(raw?: string): string | null {
  const value = (raw || '').trim();
  if (!value) return null;
  if (value.startsWith('mailto:')) return value;
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

export function PublicResumeView({ slug }: { slug: string }) {
  const [resume, setResume] = useState<ResumeRecord | null>(null);
  const [error, setError] = useState('');
  const [darkBackdrop, setDarkBackdrop] = useState(true);
  const [copied, setCopied] = useState(false);
  const [downloadingDocx, setDownloadingDocx] = useState(false);

  useEffect(() => {
    apiPublicGet<{ resume: ResumeRecord }>(`/api/public/resumes/${encodeURIComponent(slug)}`)
      .then((res) => setResume(res.resume))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load resume.'));
  }, [slug]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050714] text-slate-100 p-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center space-y-3 p-8 rounded-2xl sv-glass"
        >
          <div className="w-12 h-12 rounded-xl bg-white p-1.5 mx-auto flex items-center justify-center">
            <img
              src="/assets/aistudio/Centered_stacked_Skillvex_logo_4a3f6655.png"
              alt="Skillvex"
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="font-display text-xl font-semibold">Resume unavailable</h1>
          <p className="text-sm text-slate-300">{error}</p>
        </motion.div>
      </div>
    );
  }

  if (!resume) {
    return <PublicResumeSkeleton />;
  }

  return (
    <div
      className={`min-h-screen transition-colors duration-300 relative overflow-x-clip ${
        darkBackdrop ? 'bg-[#050714] text-slate-100' : 'bg-[#EEF1F7] text-slate-900'
      }`}
    >
      {darkBackdrop && (
        <>
          <div
            aria-hidden="true"
            className="no-print pointer-events-none fixed top-[-12%] left-[12%] w-96 h-96 rounded-full bg-violet-600/15 blur-[130px] sv-ambient-orb"
          />
          <div
            aria-hidden="true"
            className="no-print pointer-events-none fixed bottom-[-10%] right-[10%] w-[26rem] h-[26rem] rounded-full bg-teal-500/10 blur-[130px] sv-ambient-orb-slow"
          />
        </>
      )}

      {/* Floating Action Bar */}
      <header
        className={`no-print sticky top-0 z-30 border-b backdrop-blur-xl transition-colors ${
          darkBackdrop
            ? 'bg-[#070A1A]/80 border-indigo-400/20'
            : 'bg-white/85 border-slate-200'
        }`}
      >
        <div className="max-w-[920px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 p-0.5 flex items-center justify-center shrink-0 shadow-sm">
              <img
                src="/assets/aistudio/Centered_stacked_Skillvex_logo_4a3f6655.png"
                alt="Skillvex"
                className="w-full h-full object-contain"
              />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-display font-semibold truncate">{resume.title}</p>
              <p className={`text-[11px] truncate ${darkBackdrop ? 'text-slate-400' : 'text-slate-500'}`}>
                {resume.data.personal.fullName || 'Shared Resume'} · Skillvex
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkBackdrop((d) => !d)}
              aria-label="Toggle viewer background"
              className={`h-9 w-9 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                darkBackdrop
                  ? 'border-indigo-400/25 bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {darkBackdrop ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className={`h-9 px-3 rounded-full border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                darkBackdrop
                  ? 'border-indigo-400/25 bg-white/[0.05] text-slate-100 hover:bg-white/[0.1]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                setDownloadingDocx(true);
                try {
                  await exportResumeToDocx(resume.title, resume.data, resume.style, resume.sectionOrder);
                } finally {
                  setDownloadingDocx(false);
                }
              }}
              disabled={downloadingDocx}
              className={`h-9 px-3 rounded-full border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 ${
                darkBackdrop
                  ? 'border-indigo-400/25 bg-white/[0.05] text-slate-100 hover:bg-white/[0.1]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{downloadingDocx ? '…' : 'DOCX'}</span>
            </button>
            <button
              type="button"
              onClick={() => exportResumeToPdf(resume.title, resume.data, resume.style, resume.sectionOrder)}
              className="h-9 px-3.5 rounded-full sv-neon-btn text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Print resume"
              className={`h-9 w-9 rounded-full border hidden sm:flex items-center justify-center cursor-pointer transition-colors ${
                darkBackdrop
                  ? 'border-indigo-400/25 bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Document Stage */}
      <main className="relative z-10 max-w-[860px] mx-auto px-3 sm:px-6 py-8 sm:py-12 space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className={`rounded-xl overflow-hidden ${
            darkBackdrop
              ? 'shadow-[0_30px_90px_-24px_rgba(124,58,237,0.45)] ring-1 ring-white/10'
              : 'shadow-[0_20px_50px_-20px_rgba(15,23,42,0.18)] ring-1 ring-slate-200'
          }`}
        >
          <ResumePreview
            data={resume.data}
            style={resume.style}
            template={getTemplateById(resume.templateId)}
            sectionOrder={resume.sectionOrder}
          />
        </motion.div>

        <footer
          className={`no-print text-center text-xs py-2 ${
            darkBackdrop ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          Built & shared with Skillvex
        </footer>
      </main>
    </div>
  );
}

const PORTFOLIO_THEME_STYLES = {
  midnight: {
    page: 'bg-[#050816] text-slate-100',
    headerBar: 'bg-[#070B1E]/75 border-indigo-400/20 text-slate-200',
    heroTitle: 'font-display text-4xl sm:text-6xl font-bold tracking-tight text-white',
    headline: 'text-lg sm:text-xl font-medium bg-gradient-to-r from-violet-300 via-sky-300 to-teal-300 bg-clip-text text-transparent',
    muted: 'text-slate-300/90',
    subtle: 'text-slate-400',
    divider: 'border-indigo-400/20',
    card: 'bg-[#0C1129]/80 border-indigo-400/20 hover:border-violet-400/45 shadow-[0_14px_40px_-22px_rgba(124,58,237,0.45)] backdrop-blur-xl',
    skill: 'bg-violet-500/12 border-violet-400/30 text-violet-200',
    accentLink: 'text-teal-300 hover:text-white',
    actionBtn: 'border-indigo-400/25 bg-white/[0.05] hover:bg-white/[0.1] text-slate-100',
    sectionTitle: 'font-display text-xl sm:text-2xl font-semibold text-white',
    timelineDot: 'bg-violet-400 shadow-[0_0_12px_rgba(167,139,250,0.85)]',
  },
  editorial: {
    page: 'bg-[#F8F5EF] text-[#1D1B18]',
    headerBar: 'bg-[#F8F5EF]/85 border-[#E2DACB] text-[#3B352C]',
    heroTitle: 'font-serif text-4xl sm:text-6xl font-bold tracking-tight text-[#141210]',
    headline: 'font-serif italic text-xl sm:text-2xl text-[#6E5634]',
    muted: 'text-[#3F3A32]',
    subtle: 'text-[#7A7062]',
    divider: 'border-[#DDD3C1]',
    card: 'bg-[#FFFDF9] border-[#E3DAC8] hover:border-[#B69B71] shadow-[0_10px_30px_-18px_rgba(65,48,22,0.18)]',
    skill: 'bg-[#EFE8DA] border-[#D8CBB3] text-[#4E3D23]',
    accentLink: 'text-[#6E5634] hover:text-[#1D1B18]',
    actionBtn: 'border-[#D8CBB3] bg-white hover:bg-[#EFE8DA] text-[#3B352C]',
    sectionTitle: 'font-serif text-2xl sm:text-3xl font-semibold text-[#141210]',
    timelineDot: 'bg-[#8B6B3D]',
  },
  minimal: {
    page: 'bg-white text-slate-900',
    headerBar: 'bg-white/85 border-slate-200 text-slate-700',
    heroTitle: 'font-display text-4xl sm:text-6xl font-semibold tracking-tight text-slate-950',
    headline: 'text-lg sm:text-xl font-normal text-slate-600',
    muted: 'text-slate-600',
    subtle: 'text-slate-500',
    divider: 'border-slate-200',
    card: 'bg-slate-50/70 border-slate-200 hover:border-slate-400 hover:bg-white transition-colors',
    skill: 'bg-slate-100 border-slate-200 text-slate-700',
    accentLink: 'text-slate-900 hover:text-indigo-600',
    actionBtn: 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700',
    sectionTitle: 'font-display text-xl sm:text-2xl font-semibold text-slate-950',
    timelineDot: 'bg-slate-900',
  },
} as const;

export function PublicPortfolioView({ slug }: { slug: string }) {
  const [portfolio, setPortfolio] = useState<PortfolioRecord | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    apiPublicGet<{ portfolio: PortfolioRecord }>(`/api/public/portfolios/${encodeURIComponent(slug)}`)
      .then((res) => setPortfolio(res.portfolio))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load portfolio.'));
  }, [slug]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050714] text-slate-100 p-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center space-y-3 p-8 rounded-2xl sv-glass"
        >
          <div className="w-12 h-12 rounded-xl bg-white p-1.5 mx-auto flex items-center justify-center">
            <img
              src="/assets/aistudio/Centered_stacked_Skillvex_logo_4a3f6655.png"
              alt="Skillvex"
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="font-display text-xl font-semibold">Portfolio unavailable</h1>
          <p className="text-sm text-slate-300">{error}</p>
        </motion.div>
      </div>
    );
  }

  if (!portfolio) {
    return <PublicPortfolioSkeleton />;
  }

  const c = portfolio.content;
  const themeKey = portfolio.theme in PORTFOLIO_THEME_STYLES ? portfolio.theme : 'midnight';
  const t = PORTFOLIO_THEME_STYLES[themeKey];
  const isMidnight = themeKey === 'midnight';

  const socialLinks = [
    c.email ? { label: c.email, href: `mailto:${c.email}`, icon: Mail } : null,
    c.website && safeHref(c.website) ? { label: 'Website', href: safeHref(c.website)!, icon: Globe } : null,
    c.github && safeHref(c.github) ? { label: 'GitHub', href: safeHref(c.github)!, icon: ArrowUpRight } : null,
    c.linkedin && safeHref(c.linkedin) ? { label: 'LinkedIn', href: safeHref(c.linkedin)!, icon: ArrowUpRight } : null,
  ].filter(Boolean) as { label: string; href: string; icon: typeof Globe }[];

  return (
    <div className={`min-h-screen relative overflow-x-clip ${t.page}`}>
      {isMidnight && (
        <>
          <div
            aria-hidden="true"
            className="no-print pointer-events-none fixed top-[-15%] right-[-5%] w-[32rem] h-[32rem] rounded-full bg-violet-600/18 blur-[140px] sv-ambient-orb"
          />
          <div
            aria-hidden="true"
            className="no-print pointer-events-none fixed bottom-[-12%] left-[-8%] w-[30rem] h-[30rem] rounded-full bg-teal-500/14 blur-[140px] sv-ambient-orb-slow"
          />
        </>
      )}

      {/* Top Sticky Bar */}
      <header className={`no-print sticky top-0 z-30 border-b backdrop-blur-xl ${t.headerBar}`}>
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-md bg-white border border-slate-200/80 p-0.5 flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/Centered_stacked_Skillvex_logo_4a3f6655.png"
                alt="Skillvex"
                className="w-full h-full object-contain"
              />
            </span>
            <span className="text-xs font-medium truncate">{c.displayName || 'Portfolio'}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className={`h-8 px-3 rounded-full border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${t.actionBtn}`}
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Share'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Print portfolio"
              className={`h-8 w-8 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${t.actionBtn}`}
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-5xl mx-auto px-5 sm:px-8 py-14 sm:py-20 space-y-16 sm:space-y-20">
        {/* Hero */}
        <motion.header
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6"
        >
          <div className="space-y-3">
            {c.location && (
              <p className={`inline-flex items-center gap-1.5 text-xs font-medium ${t.subtle}`}>
                <MapPin className="w-3.5 h-3.5" />
                <span>{c.location}</span>
              </p>
            )}
            <h1 className={t.heroTitle}>{c.displayName || 'Portfolio'}</h1>
            {c.headline && <p className={t.headline}>{c.headline}</p>}
          </div>

          {c.bio && (
            <p className={`text-sm sm:text-base max-w-2xl leading-relaxed ${t.muted}`}>{c.bio}</p>
          )}

          {socialLinks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {socialLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    target={item.href.startsWith('mailto:') ? undefined : '_blank'}
                    rel={item.href.startsWith('mailto:') ? undefined : 'noreferrer'}
                    className={`h-9 px-4 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${t.actionBtn}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </a>
                );
              })}
            </div>
          )}
        </motion.header>

        {/* Projects */}
        {c.projects?.length > 0 && (
          <section className="space-y-6">
            <div className={`flex items-center justify-between border-b pb-3 ${t.divider}`}>
              <h2 className={t.sectionTitle}>Selected Projects</h2>
              <span className={`text-xs tabular-nums ${t.subtle}`}>{c.projects.length}</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-6">
              {c.projects.map((p, idx) => {
                const href = safeHref(p.link);
                return (
                  <motion.article
                    key={p.id}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.4, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                    whileHover={{ y: -3 }}
                    className={`p-6 rounded-2xl border flex flex-col justify-between gap-4 transition-all ${t.card}`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className={`text-lg font-semibold ${themeKey === 'editorial' ? 'font-serif' : 'font-display'}`}>
                          {p.title || 'Untitled Project'}
                        </h3>
                        {href && (
                          <a
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open ${p.title}`}
                            className={`p-1.5 rounded-lg transition-colors shrink-0 ${t.accentLink}`}
                          >
                            <ArrowUpRight className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                      {p.description && <p className={`text-sm leading-relaxed ${t.muted}`}>{p.description}</p>}
                    </div>
                    {p.tech && (
                      <div className="flex flex-wrap gap-1.5 pt-2">
                        {p.tech
                          .split(/[,·]/)
                          .map((item) => item.trim())
                          .filter(Boolean)
                          .map((tech) => (
                            <span
                              key={tech}
                              className={`px-2.5 py-1 rounded-full border text-[11px] font-medium ${t.skill}`}
                            >
                              {tech}
                            </span>
                          ))}
                      </div>
                    )}
                  </motion.article>
                );
              })}
            </div>
          </section>
        )}

        {/* Experience Timeline */}
        {c.experience?.length > 0 && (
          <section className="space-y-6">
            <div className={`flex items-center gap-2.5 border-b pb-3 ${t.divider}`}>
              <Briefcase className="w-5 h-5 opacity-70" />
              <h2 className={t.sectionTitle}>Experience</h2>
            </div>
            <div className={`space-y-6 pl-5 border-l ${t.divider}`}>
              {c.experience.map((exp, idx) => (
                <motion.div
                  key={`${exp.company}-${idx}`}
                  initial={{ opacity: 0, x: -12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.35, delay: idx * 0.05 }}
                  className="relative space-y-1"
                >
                  <span
                    aria-hidden="true"
                    className={`w-2.5 h-2.5 rounded-full absolute -left-[25px] top-1.5 ${t.timelineDot}`}
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-semibold text-base">
                      {exp.role}
                      {exp.company ? ` · ${exp.company}` : ''}
                    </h3>
                    {exp.period && <span className={`text-xs tabular-nums ${t.subtle}`}>{exp.period}</span>}
                  </div>
                  {exp.summary && <p className={`text-sm leading-relaxed ${t.muted}`}>{exp.summary}</p>}
                </motion.div>
              ))}
            </div>
          </section>
        )}

        {/* Education & Achievements */}
        {(c.education?.length > 0 || c.achievements?.length > 0) && (
          <div className="grid sm:grid-cols-2 gap-10">
            {c.education?.length > 0 && (
              <section className="space-y-4">
                <div className={`flex items-center gap-2 border-b pb-3 ${t.divider}`}>
                  <GraduationCap className="w-5 h-5 opacity-70" />
                  <h2 className={t.sectionTitle}>Education</h2>
                </div>
                <div className="space-y-4">
                  {c.education.map((edu, idx) => (
                    <motion.div
                      key={`${edu.school}-${idx}`}
                      initial={{ opacity: 0, y: 10 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.3, delay: idx * 0.05 }}
                      className={`p-4 rounded-xl border ${t.card}`}
                    >
                      <p className="font-semibold text-sm">{edu.degree}</p>
                      <p className={`text-xs mt-0.5 ${t.muted}`}>{edu.school}</p>
                      {edu.period && <p className={`text-[11px] mt-1 ${t.subtle}`}>{edu.period}</p>}
                    </motion.div>
                  ))}
                </div>
              </section>
            )}

            {c.achievements?.length > 0 && (
              <section className="space-y-4">
                <div className={`flex items-center gap-2 border-b pb-3 ${t.divider}`}>
                  <Award className="w-5 h-5 opacity-70" />
                  <h2 className={t.sectionTitle}>Achievements</h2>
                </div>
                <ul className="space-y-2.5">
                  {c.achievements.filter(Boolean).map((item, idx) => (
                    <motion.li
                      key={idx}
                      initial={{ opacity: 0, y: 8 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.25, delay: idx * 0.04 }}
                      className={`p-3.5 rounded-xl border text-sm leading-relaxed ${t.card}`}
                    >
                      {item}
                    </motion.li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {/* Skills */}
        {c.skills?.length > 0 && (
          <section className="space-y-5">
            <h2 className={`${t.sectionTitle} border-b pb-3 ${t.divider}`}>Skills & Expertise</h2>
            <div className="flex flex-wrap gap-2">
              {c.skills.map((skill, idx) => (
                <motion.span
                  key={`${skill}-${idx}`}
                  initial={{ opacity: 0, scale: 0.92 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.22, delay: Math.min(idx * 0.025, 0.3) }}
                  className={`px-3.5 py-1.5 rounded-full border text-xs font-medium ${t.skill}`}
                >
                  {skill}
                </motion.span>
              ))}
            </div>
          </section>
        )}

        <footer className={`no-print pt-8 border-t flex items-center justify-between text-xs ${t.divider} ${t.subtle}`}>
          <span>{c.displayName || 'Portfolio'}</span>
          <span>Powered by Skillvex</span>
        </footer>
      </main>
    </div>
  );
}
