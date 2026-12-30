import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, AlertTriangle, CheckCircle2, FileUp, FileText, Target, Copy } from 'lucide-react';
import { apiPost, apiUploadFile } from '../lib/api.ts';
import { AtsResultSkeleton } from './Skeletons.tsx';
import type { AtsAnalysisRecord, ResumeRecord } from '../shared/types.ts';

export function AtsView({
  resumes,
  analyses,
  onNewAnalysis,
  onOpenResume,
  onOpenMatcher,
  onNotify,
}: {
  resumes: ResumeRecord[];
  analyses: AtsAnalysisRecord[];
  onNewAnalysis: (a: AtsAnalysisRecord) => void;
  onOpenResume?: (resumeId: string) => void;
  onOpenMatcher?: () => void;
  onNotify: (msg: string) => void;
}) {
  const [selectedResumeId, setSelectedResumeId] = useState(resumes[0]?.id ?? '');
  const [rawText, setRawText] = useState('');
  const [uploadedName, setUploadedName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState<AtsAnalysisRecord | null>(analyses[0] ?? null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileUpload = async (file: File | null | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await apiUploadFile<{
        text: string;
        fileType: string;
        charCount: number;
        originalName: string;
      }>('/api/resumes/extract-file', file);
      setSelectedResumeId('');
      setRawText(res.text);
      setUploadedName(res.originalName);
      onNotify(`Loaded ${res.originalName}. Click Run ATS Audit to score it.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to read uploaded file.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const runAnalysis = async () => {
    if (!selectedResumeId && !rawText.trim()) {
      onNotify('Select a resume, upload a PDF/DOCX, or paste resume text first.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiPost<{ analysis: AtsAnalysisRecord }>('/api/ats/analyze', {
        resumeId: selectedResumeId || null,
        rawText: selectedResumeId ? undefined : rawText,
        resumeTitle: selectedResumeId
          ? resumes.find((r) => r.id === selectedResumeId)?.title
          : uploadedName || 'Uploaded Resume',
      });
      setActive(res.analysis);
      onNewAnalysis(res.analysis);
      onNotify(`ATS audit finished: ${res.analysis.overallScore}/100`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ATS analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = (a: AtsAnalysisRecord) => {
    const lines = [
      `ATS Report: ${a.resumeTitle}`,
      `Estimated Compatibility Score: ${a.overallScore} / 100`,
      '',
      'CATEGORIES:',
      ...a.report.categories.map((c) => `- ${c.name}: ${c.score}/100 (${c.notes})`),
      '',
      'MISSING KEYWORDS:',
      a.report.missingKeywords.join(', ') || 'None flagged',
      '',
      'ISSUES:',
      ...a.report.formattingIssues.map((i) => `[${i.severity.toUpperCase()}] ${i.section}: ${i.issue} -> ${i.fix}`),
      '',
      'RECOMMENDATIONS:',
      ...a.report.recommendations.map((r) => `- ${r}`),
      '',
      `Note: ${a.report.disclaimer}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ats-report-${a.resumeTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          ATS Resume Analyzer
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Upload a PDF or DOCX resume, select a saved draft, or paste text to audit formatting,
          completeness, readability, dates, and keyword coverage.
        </p>
      </div>

      <div className="p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-20px_rgba(124,58,237,0.35)] space-y-4">
        <div className="grid sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-6 space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Select a saved resume
            </label>
            <select
              value={selectedResumeId}
              onChange={(e) => {
                setSelectedResumeId(e.target.value);
                if (e.target.value) setUploadedName('');
              }}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/50"
            >
              <option value="">Upload file or paste resume text</option>
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              className="hidden"
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="w-full h-10 px-4 rounded-full border border-violet-400/35 bg-violet-500/10 hover:bg-violet-500/20 text-violet-700 dark:text-violet-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <FileUp className="w-4 h-4" />
              <span>{uploading ? 'Reading…' : 'Upload PDF / DOCX'}</span>
            </button>
          </div>
          <div className="sm:col-span-3">
            <button
              type="button"
              onClick={runAnalysis}
              disabled={loading || uploading}
              className="w-full h-10 px-5 rounded-full sv-neon-btn text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Analyzing…' : 'Run ATS Audit'}
            </button>
          </div>
        </div>

        {!selectedResumeId && (
          <div className="space-y-2">
            {uploadedName && (
              <p className="text-xs text-violet-600 dark:text-violet-300 font-medium">
                Loaded file: {uploadedName} ({rawText.length.toLocaleString()} characters)
              </p>
            )}
            <textarea
              rows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste resume content here or click Upload PDF / DOCX above…"
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500/50"
            />
          </div>
        )}
      </div>

      {loading && <AtsResultSkeleton />}

      {!loading && active && (
        <motion.div
          key={active.id}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="grid lg:grid-cols-12 gap-6"
        >
          <div className="lg:col-span-8 space-y-6">
            <div className="sv-card-hover p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-20px_rgba(124,58,237,0.35)] space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{active.resumeTitle}</p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <motion.span
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      className="font-display text-4xl font-bold tabular-nums bg-gradient-to-r from-violet-400 via-purple-300 to-sky-400 bg-clip-text text-transparent"
                    >
                      {active.overallScore}
                    </motion.span>
                    <span className="text-sm text-slate-500 dark:text-slate-400">/ 100 estimated score</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {active.resumeId && onOpenResume && (
                    <button
                      type="button"
                      onClick={() => onOpenResume(active.resumeId!)}
                      className="h-9 px-3.5 rounded-full sv-neon-btn text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Fix in Editor</span>
                    </button>
                  )}
                  {onOpenMatcher && (
                    <button
                      type="button"
                      onClick={onOpenMatcher}
                      className="h-9 px-3.5 rounded-full border border-violet-400/35 bg-violet-500/10 hover:bg-violet-500/20 text-violet-700 dark:text-violet-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Target className="w-3.5 h-3.5" />
                      <span>Match a Job</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => downloadReport(active)}
                    className="h-9 px-4 rounded-full border border-slate-200 dark:border-indigo-400/25 bg-white/70 dark:bg-white/[0.05] text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors hover:dark:bg-white/[0.1]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Report</span>
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-white/[0.06]">
                {active.report.categories.map((cat, idx) => (
                  <div key={cat.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-100">{cat.name}</span>
                      <span className="tabular-nums text-violet-600 dark:text-violet-300 font-semibold">
                        {cat.score}/100
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, Math.max(0, cat.score))}%` }}
                        transition={{
                          duration: 0.65,
                          delay: 0.08 + idx * 0.06,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-sky-400"
                      />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{cat.notes}</p>
                  </div>
                ))}
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                {active.report.disclaimer}
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm space-y-4">
              <h2 className="font-display text-base font-semibold">Formatting & structural findings</h2>
              {active.report.formattingIssues.length === 0 ? (
                <p className="text-sm text-emerald-500 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> No critical formatting issues detected.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {active.report.formattingIssues.map((issue, idx) => (
                    <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="font-medium capitalize">{issue.severity}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-500 dark:text-slate-400">{issue.section}</span>
                      </div>
                      <p className="text-sm">{issue.issue}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Suggested fix: {issue.fix}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <div className="p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold">Missing keywords</h2>
                {active.report.missingKeywords.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(active.report.missingKeywords.join(', '));
                        onNotify('Missing keywords copied to clipboard.');
                      } catch {
                        onNotify('Unable to copy keywords.');
                      }
                    }}
                    className="text-[11px] font-medium text-violet-600 dark:text-violet-300 flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-300 leading-relaxed">
                {active.report.missingKeywords.length > 0
                  ? active.report.missingKeywords.join(' · ')
                  : 'No notable keyword gaps flagged.'}
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 space-y-3">
              <h2 className="font-display text-base font-semibold">Improvement checklist</h2>
              <ul className="space-y-2">
                {active.report.checklist.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className={`mt-0.5 ${item.done ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {item.done ? '✓' : '○'}
                    </span>
                    <span>{item.item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 space-y-2">
              <h2 className="font-display text-base font-semibold">Audit history</h2>
              <div className="divide-y divide-slate-100 dark:divide-white/[0.06] max-h-60 overflow-y-auto">
                {analyses.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setActive(a)}
                    className="w-full py-2.5 flex items-center justify-between text-left text-xs hover:text-violet-400 hover:translate-x-0.5 transition-all cursor-pointer"
                  >
                    <span className="truncate pr-2">{a.resumeTitle}</span>
                    <span className="tabular-nums font-semibold text-violet-500 dark:text-violet-300">
                      {a.overallScore}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
