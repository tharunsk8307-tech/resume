import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileUp,
  History,
  LayoutTemplate,
  Plus,
  Printer,
  Share2,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { apiGet, apiPost, apiPut, apiUploadFile } from '../lib/api.ts';
import { exportResumeToDocx, exportResumeToPdf, exportResumeToTxt } from '../lib/exportDocs.ts';
import { getTemplateById, TEMPLATE_COLOR_PALETTES } from '../shared/templates.ts';
import { SECTION_LABELS } from '../shared/sampleResume.ts';
import { ResumePreview } from './ResumePreview.tsx';
import type {
  ResumeData,
  ResumeRecord,
  ResumeSectionKey,
  ResumeStyle,
  ResumeVersionRecord,
} from '../shared/types.ts';

type AiAction =
  | 'generate'
  | 'rewrite'
  | 'improve'
  | 'shorten'
  | 'expand'
  | 'fix grammar'
  | 'suggest keywords'
  | 'suggest action verbs';

export function ResumeEditorView({
  resume,
  onChange,
  onOpenTemplates,
  onNotify,
}: {
  resume: ResumeRecord;
  onChange: (updated: ResumeRecord) => void;
  onOpenTemplates: () => void;
  onNotify: (msg: string) => void;
}) {
  const [title, setTitle] = useState(resume.title);
  const [data, setData] = useState<ResumeData>(resume.data);
  const [style, setStyle] = useState<ResumeStyle>(resume.style);
  const [order, setOrder] = useState<ResumeSectionKey[]>(resume.sectionOrder);
  const [activeTab, setActiveTab] = useState<'content' | 'order' | 'design'>('content');
  const [savingState, setSavingState] = useState<'saved' | 'saving' | 'error'>('saved');

  // Modals
  const [showVersions, setShowVersions] = useState(false);
  const [versions, setVersions] = useState<ResumeVersionRecord[]>([]);
  const [versionLabel, setVersionLabel] = useState('');

  const [showShare, setShowShare] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [isPublic, setIsPublic] = useState(resume.isPublic);
  const [shareSlug, setShareSlug] = useState(resume.shareSlug ?? '');

  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [aiOpen, setAiOpen] = useState(false);
  const [aiTarget, setAiTarget] = useState<{ section: string; value: string; apply: (v: string) => void } | null>(null);
  const [aiAction, setAiAction] = useState<AiAction>('improve');
  const [aiTone, setAiTone] = useState('executive');
  const [aiOutput, setAiOutput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const dragIndexRef = useRef<number | null>(null);
  const firstMount = useRef(true);
  const template = getTemplateById(resume.templateId);

  useEffect(() => {
    setTitle(resume.title);
    setData(resume.data);
    setStyle(resume.style);
    setOrder(resume.sectionOrder);
    setIsPublic(resume.isPublic);
    setShareSlug(resume.shareSlug ?? '');
    firstMount.current = true;
  }, [resume.id, resume.templateId]);

  useEffect(() => {
    if (firstMount.current) {
      firstMount.current = false;
      return;
    }
    const timer = window.setTimeout(async () => {
      setSavingState('saving');
      try {
        const res = await apiPut<{ resume: ResumeRecord }>(`/api/resumes/${resume.id}`, {
          title,
          templateId: resume.templateId,
          data,
          style,
          sectionOrder: order,
        });
        setSavingState('saved');
        onChange(res.resume);
      } catch {
        setSavingState('error');
      }
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [title, data, style, order]);

  useEffect(() => {
    if (showShare && isPublic && shareSlug) {
      const shareUrl = `${window.location.origin}/?share=${encodeURIComponent(shareSlug)}`;
      QRCode.toDataURL(shareUrl, { width: 180, margin: 1 })
        .then(setQrUrl)
        .catch(() => setQrUrl(''));
    }
  }, [showShare, isPublic, shareSlug]);

  const openAiAssistant = (section: string, value: string, apply: (v: string) => void) => {
    setAiTarget({ section, value, apply });
    setAiOutput('');
    setAiOpen(true);
  };

  const runAiWrite = async () => {
    if (!aiTarget) return;
    setAiLoading(true);
    try {
      const res = await apiPost<{ result: string }>('/api/ai/write', {
        action: aiAction,
        section: aiTarget.section,
        text: aiTarget.value,
        tone: aiTone,
        context: `${data.personal.fullName} | ${data.personal.headline} | Skills: ${data.technicalSkills.join(', ')}`,
      });
      setAiOutput(res.result);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const loadVersions = async () => {
    setShowVersions(true);
    try {
      const res = await apiGet<{ versions: ResumeVersionRecord[] }>(`/api/resumes/${resume.id}/versions`);
      setVersions(res.versions);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load version history.');
    }
  };

  const saveSnapshot = async () => {
    try {
      await apiPost(`/api/resumes/${resume.id}/versions`, {
        label: versionLabel.trim() || `Saved ${new Date().toLocaleTimeString()}`,
      });
      setVersionLabel('');
      await loadVersions();
      onNotify('Version snapshot saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save snapshot.');
    }
  };

  const handleImportParse = async () => {
    if (!importText.trim()) return;
    setImporting(true);
    try {
      const res = await apiPost<{
        parsed: {
          fullName: string;
          headline: string;
          email: string;
          phone: string;
          location: string;
          website: string;
          linkedin: string;
          github: string;
          summary: string;
          technicalSkills: string[];
          softSkills: string[];
          achievements: string[];
          languages: string[];
          experience: { role: string; company: string; location: string; startDate: string; endDate: string; bullets: string[] }[];
          education: { degree: string; school: string; location: string; startDate: string; endDate: string; gpa: string }[];
          projects: { name: string; tech: string; description: string; bullets: string[] }[];
          certifications: { name: string; issuer: string; date: string }[];
        };
      }>('/api/ai/parse-resume', { rawText: importText });

      const p = res.parsed;
      setData((prev) => ({
        ...prev,
        personal: {
          fullName: p.fullName || prev.personal.fullName,
          headline: p.headline || prev.personal.headline,
          email: p.email || prev.personal.email,
          phone: p.phone || prev.personal.phone,
          location: p.location || prev.personal.location,
          website: p.website || prev.personal.website,
          linkedin: p.linkedin || prev.personal.linkedin,
          github: p.github || prev.personal.github,
        },
        summary: p.summary || prev.summary,
        technicalSkills: p.technicalSkills?.length ? p.technicalSkills : prev.technicalSkills,
        softSkills: p.softSkills?.length ? p.softSkills : prev.softSkills,
        achievements: p.achievements?.length ? p.achievements : prev.achievements,
        languages: p.languages?.length ? p.languages : prev.languages,
        experience: (p.experience ?? []).map((e) => ({
          id: crypto.randomUUID(),
          role: e.role ?? '',
          company: e.company ?? '',
          location: e.location ?? '',
          startDate: e.startDate ?? '',
          endDate: e.endDate ?? '',
          current: false,
          bullets: e.bullets ?? [],
        })),
        education: (p.education ?? []).map((ed) => ({
          id: crypto.randomUUID(),
          degree: ed.degree ?? '',
          school: ed.school ?? '',
          location: ed.location ?? '',
          startDate: ed.startDate ?? '',
          endDate: ed.endDate ?? '',
          gpa: ed.gpa ?? '',
          highlights: '',
        })),
        projects: (p.projects ?? []).map((pr) => ({
          id: crypto.randomUUID(),
          name: pr.name ?? '',
          role: '',
          link: '',
          tech: pr.tech ?? '',
          description: pr.description ?? '',
          bullets: pr.bullets ?? [],
        })),
        certifications: (p.certifications ?? []).map((c) => ({
          id: crypto.randomUUID(),
          name: c.name ?? '',
          issuer: c.issuer ?? '',
          date: c.date ?? '',
          credentialId: '',
        })),
      }));
      setShowImport(false);
      setImportText('');
      setUploadedFileName('');
      onNotify('Resume content parsed and applied.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to parse resume.');
    } finally {
      setImporting(false);
    }
  };

  const handleResumeFileUpload = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadingFile(true);
    try {
      const res = await apiUploadFile<{
        text: string;
        fileType: string;
        charCount: number;
        originalName: string;
      }>('/api/resumes/extract-file', file);
      setImportText(res.text);
      setUploadedFileName(`${res.originalName} (${res.charCount.toLocaleString()} chars extracted)`);
      onNotify(`Extracted text from ${res.originalName}. Review and click Parse into editor.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not read resume file.');
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const togglePublicShare = async (nextPublic: boolean) => {
    try {
      const res = await apiPut<{ resume: ResumeRecord }>(`/api/resumes/${resume.id}`, {
        isPublic: nextPublic,
        shareSlug: shareSlug || undefined,
        title,
      });
      setIsPublic(res.resume.isPublic);
      setShareSlug(res.resume.shareSlug ?? '');
      onChange(res.resume);
      onNotify(nextPublic ? 'Public sharing enabled.' : 'Resume set to private.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update sharing settings.');
    }
  };

  const bumpDownloads = async () => {
    const next = (resume.downloads ?? 0) + 1;
    await apiPut(`/api/resumes/${resume.id}`, { downloads: next }).catch(() => {});
  };

  const moveOrder = (index: number, dir: -1 | 1) => {
    const next = [...order];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
  };

  const updateListField = (key: 'experience' | 'internships', idx: number, patch: Record<string, unknown>) => {
    setData((prev) => ({
      ...prev,
      [key]: prev[key].map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  return (
    <div className="space-y-4">
      {/* Editor Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)]">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Resume title"
            className="font-display font-semibold text-base bg-transparent border-b border-transparent focus:border-indigo-500 focus:outline-none truncate max-w-xs"
          />
          <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">
            {savingState === 'saving' ? 'Saving…' : savingState === 'error' ? 'Save failed' : 'Saved'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowImport(true)}
            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
          </button>
          <button
            type="button"
            onClick={onOpenTemplates}
            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Template</span>
          </button>
          <button
            type="button"
            onClick={loadVersions}
            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
          >
            <History className="w-3.5 h-3.5" />
            <span>Versions</span>
          </button>
          <button
            type="button"
            onClick={() => setShowShare(true)}
            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportResumeToPdf(title, data, style, order);
              bumpDownloads();
            }}
            className="h-8 px-3 rounded-lg sv-neon-btn text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await exportResumeToDocx(title, data, style, order);
              bumpDownloads();
            }}
            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-xs font-medium hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
          >
            DOCX
          </button>
          <button
            type="button"
            onClick={() => exportResumeToTxt(title, data, order)}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-xs font-medium hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
          >
            TXT
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            aria-label="Print resume"
            className="h-8 w-8 rounded-lg border border-slate-200 dark:border-indigo-300/20 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Split Workspace */}
      <div className="grid xl:grid-cols-12 gap-6 items-start">
        {/* Left Editor Panel */}
        <div className="no-print xl:col-span-5 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] overflow-hidden">
          <div className="grid grid-cols-3 border-b border-slate-200 dark:border-indigo-400/18 text-xs font-medium">
            {(['content', 'order', 'design'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`py-3 capitalize transition-colors cursor-pointer ${
                  activeTab === tab
                    ? 'text-violet-600 dark:text-violet-300 border-b-2 border-indigo-600 dark:border-indigo-400'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab === 'order' ? 'Section Order' : tab}
              </button>
            ))}
          </div>

          <div className="p-5 space-y-6 max-h-[calc(100vh-230px)] overflow-y-auto">
            {activeTab === 'content' && (
              <>
                {/* Personal Details */}
                <section className="space-y-3">
                  <h3 className="font-display text-sm font-semibold">Personal information</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {([
                      ['fullName', 'Full name'],
                      ['headline', 'Professional headline'],
                      ['email', 'Email'],
                      ['phone', 'Phone'],
                      ['location', 'Location'],
                      ['website', 'Website'],
                      ['linkedin', 'LinkedIn'],
                      ['github', 'GitHub'],
                    ] as const).map(([field, label]) => (
                      <input
                        key={field}
                        value={data.personal[field]}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            personal: { ...prev.personal, [field]: e.target.value },
                          }))
                        }
                        placeholder={label}
                        className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                      />
                    ))}
                  </div>
                </section>

                {/* Summary */}
                <section className="space-y-2 pt-4 border-t border-slate-100 dark:border-indigo-400/18">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold">Professional summary</h3>
                    <button
                      type="button"
                      onClick={() =>
                        openAiAssistant('Professional Summary', data.summary, (val) =>
                          setData((prev) => ({ ...prev, summary: val })),
                        )
                      }
                      className="text-xs font-medium text-violet-600 dark:text-violet-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>AI Write</span>
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={data.summary}
                    onChange={(e) => setData((prev) => ({ ...prev, summary: e.target.value }))}
                    placeholder="Concise overview of your background, focus areas, and verified strengths."
                    className="w-full p-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs leading-relaxed"
                  />
                </section>

                {/* Work Experience */}
                <section className="space-y-3 pt-4 border-t border-slate-100 dark:border-indigo-400/18">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold">Work experience</h3>
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          experience: [
                            ...prev.experience,
                            {
                              id: crypto.randomUUID(),
                              role: '',
                              company: '',
                              location: '',
                              startDate: '',
                              endDate: '',
                              current: false,
                              bullets: [''],
                            },
                          ],
                        }))
                      }
                      className="text-xs font-medium text-violet-600 dark:text-violet-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add role</span>
                    </button>
                  </div>
                  {data.experience.map((exp, idx) => (
                    <div
                      key={exp.id}
                      className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-indigo-400/18 space-y-2.5"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={exp.role}
                          onChange={(e) => updateListField('experience', idx, { role: e.target.value })}
                          placeholder="Job title"
                          className="h-8 px-2.5 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                        />
                        <input
                          value={exp.company}
                          onChange={(e) => updateListField('experience', idx, { company: e.target.value })}
                          placeholder="Company"
                          className="h-8 px-2.5 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                        />
                        <input
                          value={exp.startDate}
                          onChange={(e) => updateListField('experience', idx, { startDate: e.target.value })}
                          placeholder="Start (e.g. Jan 2023)"
                          className="h-8 px-2.5 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                        />
                        <input
                          value={exp.endDate}
                          disabled={exp.current}
                          onChange={(e) => updateListField('experience', idx, { endDate: e.target.value })}
                          placeholder="End date"
                          className="h-8 px-2.5 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs disabled:opacity-50"
                        />
                      </div>
                      <textarea
                        rows={3}
                        value={exp.bullets.join('\n')}
                        onChange={(e) =>
                          updateListField('experience', idx, { bullets: e.target.value.split('\n') })
                        }
                        placeholder="One achievement bullet per line"
                        className="w-full p-2.5 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                      />
                      <div className="flex items-center justify-between text-xs">
                        <label className="flex items-center gap-1.5 text-slate-500">
                          <input
                            type="checkbox"
                            checked={exp.current}
                            onChange={(e) => updateListField('experience', idx, { current: e.target.checked })}
                          />
                          <span>Current role</span>
                        </label>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              openAiAssistant(`Experience bullets for ${exp.role}`, exp.bullets.join('\n'), (val) =>
                                updateListField('experience', idx, {
                                  bullets: val.split('\n').map((l) => l.replace(/^[-•*]\s*/, '')),
                                }),
                              )
                            }
                            className="text-violet-600 dark:text-violet-300 cursor-pointer"
                          >
                            AI Improve
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setData((prev) => ({
                                ...prev,
                                experience: prev.experience.filter((x) => x.id !== exp.id),
                              }))
                            }
                            className="text-rose-500 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </section>

                {/* Education */}
                <section className="space-y-3 pt-4 border-t border-slate-100 dark:border-indigo-400/18">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold">Education</h3>
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          education: [
                            ...prev.education,
                            {
                              id: crypto.randomUUID(),
                              degree: '',
                              school: '',
                              location: '',
                              startDate: '',
                              endDate: '',
                              gpa: '',
                              highlights: '',
                            },
                          ],
                        }))
                      }
                      className="text-xs font-medium text-violet-600 dark:text-violet-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                  {data.education.map((edu, idx) => (
                    <div
                      key={edu.id}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-indigo-400/18 space-y-2"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={edu.degree}
                          onChange={(e) =>
                            setData((prev) => ({
                              ...prev,
                              education: prev.education.map((x, i) =>
                                i === idx ? { ...x, degree: e.target.value } : x,
                              ),
                            }))
                          }
                          placeholder="Degree / Program"
                          className="h-8 px-2.5 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                        />
                        <input
                          value={edu.school}
                          onChange={(e) =>
                            setData((prev) => ({
                              ...prev,
                              education: prev.education.map((x, i) =>
                                i === idx ? { ...x, school: e.target.value } : x,
                              ),
                            }))
                          }
                          placeholder="Institution"
                          className="h-8 px-2.5 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                        />
                        <input
                          value={edu.startDate}
                          onChange={(e) =>
                            setData((prev) => ({
                              ...prev,
                              education: prev.education.map((x, i) =>
                                i === idx ? { ...x, startDate: e.target.value } : x,
                              ),
                            }))
                          }
                          placeholder="Start year"
                          className="h-8 px-2.5 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                        />
                        <input
                          value={edu.endDate}
                          onChange={(e) =>
                            setData((prev) => ({
                              ...prev,
                              education: prev.education.map((x, i) =>
                                i === idx ? { ...x, endDate: e.target.value } : x,
                              ),
                            }))
                          }
                          placeholder="Graduation year"
                          className="h-8 px-2.5 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            education: prev.education.filter((x) => x.id !== edu.id),
                          }))
                        }
                        className="text-xs text-rose-500 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </section>

                {/* Projects */}
                <section className="space-y-3 pt-4 border-t border-slate-100 dark:border-indigo-400/18">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold">Projects</h3>
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          projects: [
                            ...prev.projects,
                            { id: crypto.randomUUID(), name: '', role: '', link: '', tech: '', description: '', bullets: [] },
                          ],
                        }))
                      }
                      className="text-xs font-medium text-violet-600 dark:text-violet-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                  {data.projects.map((p, idx) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-indigo-400/18 space-y-2"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={p.name}
                          onChange={(e) =>
                            setData((prev) => ({
                              ...prev,
                              projects: prev.projects.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                            }))
                          }
                          placeholder="Project name"
                          className="h-8 px-2.5 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                        />
                        <input
                          value={p.tech}
                          onChange={(e) =>
                            setData((prev) => ({
                              ...prev,
                              projects: prev.projects.map((x, i) => (i === idx ? { ...x, tech: e.target.value } : x)),
                            }))
                          }
                          placeholder="Tech stack"
                          className="h-8 px-2.5 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={p.description}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            projects: prev.projects.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)),
                          }))
                        }
                        placeholder="Short description of what you built"
                        className="w-full p-2 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => ({ ...prev, projects: prev.projects.filter((x) => x.id !== p.id) }))
                        }
                        className="text-xs text-rose-500 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </section>

                {/* Skills & Simple Lists */}
                <section className="space-y-3 pt-4 border-t border-slate-100 dark:border-indigo-400/18">
                  <h3 className="font-display text-sm font-semibold">Skills, languages & highlights</h3>
                  <div className="space-y-2">
                    <label className="text-xs text-slate-500">Technical skills (comma-separated)</label>
                    <input
                      value={data.technicalSkills.join(', ')}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          technicalSkills: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        }))
                      }
                      className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs text-slate-500">Soft skills (comma-separated)</label>
                    <input
                      value={data.softSkills.join(', ')}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          softSkills: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        }))
                      }
                      className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs text-slate-500">Languages (comma-separated)</label>
                    <input
                      value={data.languages.join(', ')}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          languages: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        }))
                      }
                      className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs text-slate-500">Achievements (one per line)</label>
                    <textarea
                      rows={3}
                      value={data.achievements.join('\n')}
                      onChange={(e) =>
                        setData((prev) => ({ ...prev, achievements: e.target.value.split('\n') }))
                      }
                      className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs text-slate-500">Career objective</label>
                    <textarea
                      rows={2}
                      value={data.objective}
                      onChange={(e) => setData((prev) => ({ ...prev, objective: e.target.value }))}
                      className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                    />
                  </div>
                </section>

                {/* Custom Sections */}
                <section className="space-y-3 pt-4 border-t border-slate-100 dark:border-indigo-400/18">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold">Custom sections</h3>
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          customSections: [
                            ...prev.customSections,
                            { id: crypto.randomUUID(), title: 'Awards', items: [''] },
                          ],
                        }))
                      }
                      className="text-xs font-medium text-violet-600 dark:text-violet-300 cursor-pointer"
                    >
                      + Add section
                    </button>
                  </div>
                  {data.customSections.map((cs, idx) => (
                    <div key={cs.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-indigo-400/18 space-y-2">
                      <div className="flex gap-2">
                        <input
                          value={cs.title}
                          onChange={(e) =>
                            setData((prev) => ({
                              ...prev,
                              customSections: prev.customSections.map((x, i) =>
                                i === idx ? { ...x, title: e.target.value } : x,
                              ),
                            }))
                          }
                          placeholder="Section heading"
                          className="flex-1 h-8 px-2.5 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setData((prev) => ({
                              ...prev,
                              customSections: prev.customSections.filter((x) => x.id !== cs.id),
                            }))
                          }
                          aria-label="Delete custom section"
                          className="p-1.5 text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={cs.items.join('\n')}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            customSections: prev.customSections.map((x, i) =>
                              i === idx ? { ...x, items: e.target.value.split('\n') } : x,
                            ),
                          }))
                        }
                        placeholder="One entry per line"
                        className="w-full p-2 rounded bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                      />
                    </div>
                  ))}
                </section>
              </>
            )}

            {activeTab === 'order' && (
              <div className="space-y-2">
                <p className="text-xs text-slate-500 mb-3">
                  Drag sections to reorder how they appear in your live preview and exports.
                </p>
                {order.map((key, idx) => (
                  <div
                    key={key}
                    draggable
                    onDragStart={() => {
                      dragIndexRef.current = idx;
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      const from = dragIndexRef.current;
                      if (from === null || from === idx) return;
                      const next = [...order];
                      const [moved] = next.splice(from, 1);
                      next.splice(idx, 0, moved);
                      setOrder(next);
                      dragIndexRef.current = null;
                    }}
                    className="flex items-center justify-between px-3 py-2.5 rounded-lg border border-slate-200 dark:border-indigo-400/18 bg-slate-50 dark:bg-slate-900/50 cursor-grab"
                  >
                    <span className="text-xs font-medium">{SECTION_LABELS[key]}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveOrder(idx, -1)}
                        className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveOrder(idx, 1)}
                        className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'design' && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-500">Active template</p>
                  <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-indigo-400/18">
                    <div>
                      <p className="text-sm font-medium">{template.name}</p>
                      <p className="text-xs text-slate-500">
                        {template.category} · {template.colorName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenTemplates}
                      className="text-xs font-medium text-violet-600 dark:text-violet-300 cursor-pointer"
                    >
                      Change
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-500">Accent color</p>
                  <div className="flex flex-wrap gap-2">
                    {TEMPLATE_COLOR_PALETTES.map((c) => (
                      <button
                        key={c.primary}
                        type="button"
                        onClick={() => setStyle((s) => ({ ...s, accentColor: c.primary }))}
                        className={`h-8 px-3 rounded-lg border text-xs flex items-center gap-2 cursor-pointer ${
                          style.accentColor === c.primary
                            ? 'border-indigo-500 ring-1 ring-indigo-500'
                            : 'border-slate-200 dark:border-indigo-300/20'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: c.primary }} />
                        <span>{c.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-500">Typography</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(['sans', 'serif', 'editorial', 'mono'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setStyle((s) => ({ ...s, fontFamily: f }))}
                        className={`h-9 rounded-lg border text-xs capitalize cursor-pointer ${
                          style.fontFamily === f
                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                            : 'border-slate-200 dark:border-indigo-300/20'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-500">Spacing density</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(['compact', 'balanced', 'relaxed'] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setStyle((s) => ({ ...s, density: d }))}
                        className={`h-9 rounded-lg border text-xs capitalize cursor-pointer ${
                          style.density === d
                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                            : 'border-slate-200 dark:border-indigo-300/20'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={style.showDividers}
                    onChange={(e) => setStyle((s) => ({ ...s, showDividers: e.target.checked }))}
                  />
                  <span>Show section dividers</span>
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Right Live Preview */}
        <div className="xl:col-span-7 overflow-auto rounded-xl bg-slate-200/70 dark:bg-slate-900/70 p-4 sm:p-6">
          <div className="max-w-[780px] mx-auto">
            <ResumePreview data={data} style={style} template={template} sectionOrder={order} />
          </div>
        </div>
      </div>

      {/* AI Assistant Modal */}
      {aiOpen && aiTarget && (
        <div className="no-print fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold">AI Writing Assistant — {aiTarget.section}</h3>
              <button type="button" onClick={() => setAiOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={aiAction}
                onChange={(e) => setAiAction(e.target.value as AiAction)}
                className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
              >
                <option value="improve">Improve clarity</option>
                <option value="generate">Generate draft</option>
                <option value="rewrite">Rewrite professionally</option>
                <option value="shorten">Shorten</option>
                <option value="expand">Expand detail</option>
                <option value="fix grammar">Fix grammar</option>
                <option value="suggest keywords">Suggest keywords</option>
                <option value="suggest action verbs">Suggest action verbs</option>
              </select>
              <select
                value={aiTone}
                onChange={(e) => setAiTone(e.target.value)}
                className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
              >
                <option value="executive">Executive</option>
                <option value="concise">Concise</option>
                <option value="technical">Technical</option>
                <option value="confident">Confident</option>
              </select>
            </div>
            <button
              type="button"
              onClick={runAiWrite}
              disabled={aiLoading}
              className="h-9 px-4 rounded-lg sv-neon-btn text-white text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              {aiLoading ? 'Generating…' : 'Run suggestion'}
            </button>
            {aiOutput && (
              <div className="space-y-3">
                <textarea
                  rows={6}
                  value={aiOutput}
                  onChange={(e) => setAiOutput(e.target.value)}
                  className="w-full p-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs leading-relaxed"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAiOpen(false)}
                    className="h-8 px-3 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-xs cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      aiTarget.apply(aiOutput);
                      setAiOpen(false);
                      onNotify('AI suggestion applied.');
                    }}
                    className="h-8 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium cursor-pointer"
                  >
                    Accept & apply
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Import Modal */}
      {showImport && (
        <div className="no-print fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#0B0F24] border border-slate-200 dark:border-indigo-400/25 shadow-2xl dark:shadow-[0_0_50px_-15px_rgba(124,58,237,0.5)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold">Import resume file or text</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Upload a .pdf, .docx, or .txt resume (max 5 MB) or paste text below.
                </p>
              </div>
              <button type="button" onClick={() => setShowImport(false)} className="p-1 text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleResumeFileUpload(e.dataTransfer.files?.[0]);
              }}
              className="rounded-xl border border-dashed border-violet-400/40 bg-violet-500/[0.06] p-4 flex flex-col sm:flex-row items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 text-white flex items-center justify-center shrink-0">
                  <FileUp className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                    {uploadedFileName || 'Drop PDF, DOCX, or TXT file here'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Text is extracted in memory on the server — never stored as a raw file.
                  </p>
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                className="hidden"
                onChange={(e) => handleResumeFileUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={uploadingFile}
                onClick={() => fileInputRef.current?.click()}
                className="h-8 px-3.5 rounded-full border border-violet-400/40 bg-white dark:bg-white/[0.06] hover:bg-violet-50 dark:hover:bg-white/[0.12] text-xs font-medium text-violet-700 dark:text-violet-200 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {uploadingFile ? 'Reading…' : 'Choose file'}
              </button>
            </div>

            <textarea
              rows={8}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Or paste text copied from your PDF/DOCX resume, LinkedIn profile, or career notes…"
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500/50"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="h-9 px-4 rounded-full border border-slate-200 dark:border-indigo-300/20 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportParse}
                disabled={importing || uploadingFile || !importText.trim()}
                className="h-9 px-5 rounded-full sv-neon-btn text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {importing ? 'Parsing…' : 'Parse into editor'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {showVersions && (
        <div className="no-print fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold">Version history</h3>
              <button type="button" onClick={() => setShowVersions(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-2">
              <input
                value={versionLabel}
                onChange={(e) => setVersionLabel(e.target.value)}
                placeholder="Snapshot label (e.g. Tailored for Stripe)"
                className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
              />
              <button
                type="button"
                onClick={saveSnapshot}
                className="h-9 px-4 rounded-lg sv-neon-btn text-white text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Save snapshot
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {versions.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-indigo-400/18"
                >
                  <div>
                    <p className="text-xs font-medium">{v.versionLabel}</p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {new Date(v.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setData(v.data);
                      setStyle(v.style);
                      setOrder(v.sectionOrder);
                      setShowVersions(false);
                      onNotify(`Restored "${v.versionLabel}".`);
                    }}
                    className="text-xs font-medium text-violet-600 dark:text-violet-300 cursor-pointer"
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {showShare && (
        <div className="no-print fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold">Share resume</h3>
              <button type="button" onClick={() => setShowShare(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="flex items-center justify-between text-sm cursor-pointer">
              <span>Enable public read-only link</span>
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => togglePublicShare(e.target.checked)}
              />
            </label>
            {isPublic && shareSlug && (
              <div className="space-y-3 text-center">
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs break-all select-all">
                  {`${window.location.origin}/?share=${encodeURIComponent(shareSlug)}`}
                </div>
                {qrUrl && <img src={qrUrl} alt="QR code for public resume link" className="mx-auto rounded-lg" />}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
