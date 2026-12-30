import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Sparkles, Trash2, X } from 'lucide-react';
import { apiDelete, apiPost, apiPut } from '../lib/api.ts';
import { exportCoverLetterToDocx, exportCoverLetterToPdf } from '../lib/exportDocs.ts';
import type { CoverLetterRecord, ResumeRecord } from '../shared/types.ts';

export interface CoverLetterPrefill {
  company: string;
  jobTitle: string;
  resumeId: string | null;
  jobDescription: string;
}

export function CoverLettersView({
  resumes,
  coverLetters,
  prefill,
  onClearPrefill,
  onRefresh,
  onNotify,
}: {
  resumes: ResumeRecord[];
  coverLetters: CoverLetterRecord[];
  prefill?: CoverLetterPrefill | null;
  onClearPrefill?: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [company, setCompany] = useState(prefill?.company ?? '');
  const [jobTitle, setJobTitle] = useState(prefill?.jobTitle ?? '');
  const [style, setStyle] = useState('executive');
  const [resumeId, setResumeId] = useState(prefill?.resumeId ?? resumes[0]?.id ?? '');
  const [jobDescription, setJobDescription] = useState(prefill?.jobDescription ?? '');
  const [generating, setGenerating] = useState(false);

  const [selected, setSelected] = useState<CoverLetterRecord | null>(coverLetters[0] ?? null);
  const [draft, setDraft] = useState(coverLetters[0]?.content ?? '');

  useEffect(() => {
    if (!prefill) return;
    setCompany(prefill.company || '');
    setJobTitle(prefill.jobTitle || '');
    if (prefill.resumeId !== null) setResumeId(prefill.resumeId);
    setJobDescription(prefill.jobDescription || '');
  }, [prefill]);

  const generate = async () => {
    if (!company.trim() || !jobTitle.trim()) {
      onNotify('Enter both company name and job title.');
      return;
    }
    setGenerating(true);
    try {
      const res = await apiPost<{ coverLetter: CoverLetterRecord }>('/api/cover-letters/generate', {
        company,
        jobTitle,
        style,
        resumeId: resumeId || null,
        jobDescription,
      });
      await onRefresh();
      setSelected(res.coverLetter);
      setDraft(res.coverLetter.content);
      onNotify('Cover letter generated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const saveEdit = async () => {
    if (!selected) return;
    try {
      const res = await apiPut<{ coverLetter: CoverLetterRecord }>(`/api/cover-letters/${selected.id}`, {
        content: draft,
      });
      setSelected(res.coverLetter);
      await onRefresh();
      onNotify('Cover letter saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const remove = async (id: string) => {
    await apiDelete(`/api/cover-letters/${id}`);
    if (selected?.id === id) {
      setSelected(null);
      setDraft('');
    }
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">AI Cover Letter Builder</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Draft tailored, factual cover letters grounded in your resume and export them as PDF or DOCX.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-5">
          <div className="sv-card-hover p-5 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] space-y-3">
            <h2 className="font-display text-sm font-semibold">Generate new draft</h2>
            {prefill && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-violet-500/10 border border-violet-400/30 text-[11px] text-violet-700 dark:text-violet-200">
                <span className="flex items-center gap-1.5 min-w-0 truncate">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  Prefilled from Job Matcher
                </span>
                {onClearPrefill && (
                  <button
                    type="button"
                    aria-label="Clear prefill notice"
                    onClick={onClearPrefill}
                    className="p-0.5 hover:opacity-75 cursor-pointer shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
            <input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company name"
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
            />
            <input
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Target job title"
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
              >
                <option value="executive">Executive</option>
                <option value="concise">Concise</option>
                <option value="storytelling">Narrative</option>
                <option value="technical">Technical</option>
              </select>
              <select
                value={resumeId}
                onChange={(e) => setResumeId(e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
              >
                <option value="">Use profile</option>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={4}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste role details or job description (optional)"
              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
            />
            <button
              type="button"
              onClick={generate}
              disabled={generating}
              className="w-full h-9 rounded-lg sv-neon-btn text-white text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              {generating ? 'Drafting…' : 'Generate Cover Letter'}
            </button>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] space-y-2">
            <h2 className="font-display text-sm font-semibold">Saved letters ({coverLetters.length})</h2>
            <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {coverLetters.map((cl) => (
                <div key={cl.id} className="py-2.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(cl);
                      setDraft(cl.content);
                    }}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <p className="text-xs font-medium truncate">{cl.title}</p>
                    <p className="text-[11px] text-slate-500 capitalize">{cl.style}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(cl.id)}
                    aria-label="Delete cover letter"
                    className="p-1.5 text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="sv-card-hover lg:col-span-7 p-5 sm:p-6 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] space-y-4">
          <AnimatePresence mode="wait">
            {selected ? (
              <motion.div
                key={selected.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="font-display text-base font-semibold truncate">{selected.title}</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={saveEdit}
                      className="h-8 px-3 rounded-lg sv-neon-btn text-white text-xs font-medium cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => exportCoverLetterToPdf(selected.title, draft)}
                      className="h-8 px-3 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-xs font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportCoverLetterToDocx(selected.title, draft)}
                      className="h-8 px-3 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-xs font-medium cursor-pointer"
                    >
                      DOCX
                    </button>
                  </div>
                </div>
                <textarea
                  rows={16}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  className="w-full p-4 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-sm leading-relaxed"
                />
              </motion.div>
            ) : (
              <motion.div
                key="empty-cl"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="h-72 flex items-center justify-center text-sm text-slate-500 text-center px-4"
              >
                Generate or select a cover letter to edit and export.
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
