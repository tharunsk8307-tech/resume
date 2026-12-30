import { useState } from 'react';
import { motion } from 'framer-motion';
import { Briefcase, FileText, Mail, Sparkles } from 'lucide-react';
import { apiPost } from '../lib/api.ts';
import { InlineCardSkeleton } from './Skeletons.tsx';
import type { JobMatchRecord, ResumeRecord } from '../shared/types.ts';

export function JobMatcherView({
  resumes,
  matches,
  onNewMatch,
  onTailorResume,
  onSaveToTracker,
  onGenerateCoverLetter,
  onNotify,
}: {
  resumes: ResumeRecord[];
  matches: JobMatchRecord[];
  onNewMatch: (m: JobMatchRecord) => void;
  onTailorResume: (m: JobMatchRecord) => Promise<void>;
  onSaveToTracker: (m: JobMatchRecord) => Promise<void>;
  onGenerateCoverLetter: (m: JobMatchRecord) => void;
  onNotify: (msg: string) => void;
}) {
  const [resumeId, setResumeId] = useState(resumes[0]?.id ?? '');
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [loading, setLoading] = useState(false);
  const [tailoring, setTailoring] = useState(false);
  const [savingTracker, setSavingTracker] = useState(false);
  const [active, setActive] = useState<JobMatchRecord | null>(matches[0] ?? null);

  const runMatch = async () => {
    if (!jobDescription.trim()) {
      onNotify('Paste a job description first.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiPost<{ match: JobMatchRecord }>('/api/matches/analyze', {
        resumeId: resumeId || null,
        resumeText: resumeId ? undefined : resumeText,
        jobTitle,
        company,
        jobDescription,
      });
      setActive(res.match);
      onNewMatch(res.match);
      onNotify(`Job match complete: ${res.match.matchScore}%`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Job matching failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Job Description Matcher</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Compare a resume against a target role to uncover skill matches, missing keywords, and grounded tailoring advice.
        </p>
      </div>

      <div className="p-6 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] space-y-4">
        <div className="grid sm:grid-cols-3 gap-3">
          <select
            value={resumeId}
            onChange={(e) => setResumeId(e.target.value)}
            className="h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
          >
            <option value="">Paste resume text manually</option>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
          <input
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            placeholder="Job title (optional)"
            className="h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
          />
          <input
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Company (optional)"
            className="h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
          />
        </div>

        <textarea
          rows={6}
          value={jobDescription}
          onChange={(e) => setJobDescription(e.target.value)}
          placeholder="Paste the full job description here…"
          className="w-full p-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
        />

        {!resumeId && (
          <textarea
            rows={4}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Paste your resume text here…"
            className="w-full p-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
          />
        )}

        <button
          type="button"
          onClick={runMatch}
          disabled={loading}
          className="h-10 px-5 rounded-lg sv-neon-btn text-white text-sm font-medium cursor-pointer disabled:opacity-60"
        >
          {loading ? 'Analyzing fit…' : 'Compare Resume & Job'}
        </button>
      </div>

      {loading && <InlineCardSkeleton rows={6} label="Comparing resume against job description…" />}

      {!loading && active && (
        <motion.div
          key={active.id}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="grid lg:grid-cols-12 gap-6"
        >
          <div className="sv-card-hover lg:col-span-8 p-6 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-100 dark:border-indigo-400/18 pb-4">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  {active.jobTitle}
                  {active.company ? ` · ${active.company}` : ''}
                </h2>
                <p className="text-xs text-slate-500">{active.result.experienceRequirement}</p>
              </div>
              <motion.p
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="font-display text-3xl font-semibold tabular-nums text-violet-600 dark:text-violet-300"
              >
                {active.matchScore}%
              </motion.p>
            </div>

            {/* One-Click Workflow Actions */}
            <div className="flex flex-wrap items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-indigo-400/15">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                Next step:
              </span>
              <button
                type="button"
                disabled={tailoring}
                onClick={async () => {
                  setTailoring(true);
                  try {
                    await onTailorResume(active);
                  } finally {
                    setTailoring(false);
                  }
                }}
                className="h-8 px-3 rounded-full sv-neon-btn text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{tailoring ? 'Creating copy…' : 'Tailor Resume Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => onGenerateCoverLetter(active)}
                className="h-8 px-3 rounded-full border border-violet-400/35 bg-violet-500/10 hover:bg-violet-500/20 text-violet-700 dark:text-violet-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Draft Cover Letter</span>
              </button>
              <button
                type="button"
                disabled={savingTracker}
                onClick={async () => {
                  setSavingTracker(true);
                  try {
                    await onSaveToTracker(active);
                  } finally {
                    setSavingTracker(false);
                  }
                }}
                className="h-8 px-3 rounded-full border border-slate-200 dark:border-indigo-300/25 bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.09] text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>{savingTracker ? 'Saving…' : 'Add to Tracker'}</span>
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Matching skills</h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {active.result.matchingSkills.join(' · ') || 'None confirmed'}
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-rose-600 dark:text-rose-400">Missing skills</h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {active.result.missingSkills.join(' · ') || 'No major gaps flagged'}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-500">Tailored professional summary</h3>
              <p className="text-sm leading-relaxed p-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-indigo-400/18">
                {active.result.tailoredSummary}
              </p>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-500">Experience gap & recommendations</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">{active.result.experienceGap}</p>
              <ul className="space-y-1 pt-2 text-xs text-slate-600 dark:text-slate-400">
                {active.result.recommendations.map((rec, i) => (
                  <li key={i}>– {rec}</li>
                ))}
              </ul>
            </div>
            <p className="text-xs text-slate-500">{active.result.disclaimer}</p>
          </div>

          <div className="lg:col-span-4 p-6 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] space-y-3 h-fit">
            <h2 className="font-display text-base font-semibold">Saved matches</h2>
            <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {matches.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setActive(m)}
                  className="w-full py-2.5 flex items-center justify-between text-left text-xs hover:text-indigo-500 hover:translate-x-0.5 transition-all cursor-pointer"
                >
                  <span className="truncate pr-2">
                    {m.jobTitle} {m.company ? `· ${m.company}` : ''}
                  </span>
                  <span className="tabular-nums font-medium">{m.matchScore}%</span>
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
