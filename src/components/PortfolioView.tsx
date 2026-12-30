import { useState } from 'react';
import { motion } from 'framer-motion';
import { ExternalLink, FileDown, Plus, Trash2 } from 'lucide-react';
import { apiPut } from '../lib/api.ts';
import type { PortfolioContent, PortfolioRecord, ResumeRecord, UserProfile } from '../shared/types.ts';

export function PortfolioView({
  user,
  resumes,
  portfolio,
  onSave,
  onNotify,
}: {
  user: UserProfile;
  resumes: ResumeRecord[];
  portfolio: PortfolioRecord | null;
  onSave: (p: PortfolioRecord) => void;
  onNotify: (msg: string) => void;
}) {
  const defaultSlug = (user.fullName || user.email.split('@')[0])
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');

  const [slug, setSlug] = useState(portfolio?.slug ?? defaultSlug);
  const [theme, setTheme] = useState<'editorial' | 'midnight' | 'minimal'>(portfolio?.theme ?? 'midnight');
  const [isPublic, setIsPublic] = useState(portfolio?.isPublic ?? false);
  const [importResumeId, setImportResumeId] = useState(resumes[0]?.id ?? '');
  const [content, setContent] = useState<PortfolioContent>(
    portfolio?.content ?? {
      displayName: user.fullName || '',
      headline: user.targetJobTitle || '',
      bio: user.careerGoals || '',
      email: user.email,
      location: '',
      website: '',
      github: '',
      linkedin: '',
      skills: user.skills ?? [],
      achievements: [],
      experience: [],
      education: [],
      projects: [],
    },
  );
  const [saving, setSaving] = useState(false);

  const importFromResume = () => {
    const resume = resumes.find((r) => r.id === importResumeId);
    if (!resume) {
      onNotify('Select a resume to import from first.');
      return;
    }
    const d = resume.data;
    const mergedSkills = Array.from(
      new Set([...(d.technicalSkills ?? []), ...(d.softSkills ?? [])].map((s) => s.trim()).filter(Boolean)),
    );
    const mappedExperience = [...(d.experience ?? []), ...(d.internships ?? [])].map((exp) => ({
      role: exp.role || '',
      company: exp.company || '',
      period: [exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' – '),
      summary: (exp.bullets ?? []).filter(Boolean).join(' '),
    }));
    const mappedEducation = (d.education ?? []).map((edu) => ({
      degree: edu.degree || '',
      school: edu.school || '',
      period: [edu.startDate, edu.endDate].filter(Boolean).join(' – '),
    }));
    const mappedProjects = (d.projects ?? []).map((proj) => ({
      id: proj.id || crypto.randomUUID(),
      title: proj.name || '',
      tech: proj.tech || '',
      description: [proj.description, ...(proj.bullets ?? []).filter(Boolean)].filter(Boolean).join(' '),
      link: proj.link || '',
    }));

    setContent({
      displayName: d.personal.fullName || content.displayName,
      headline: d.personal.headline || content.headline,
      bio: d.summary || d.objective || content.bio,
      email: d.personal.email || content.email,
      location: d.personal.location || content.location,
      website: d.personal.website || content.website,
      github: d.personal.github || content.github,
      linkedin: d.personal.linkedin || content.linkedin,
      skills: mergedSkills.length > 0 ? mergedSkills : content.skills,
      achievements: (d.achievements ?? []).filter(Boolean),
      experience: mappedExperience,
      education: mappedEducation,
      projects: mappedProjects,
    });
    onNotify(`Imported details from "${resume.title}". Remember to Save Portfolio.`);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await apiPut<{ portfolio: PortfolioRecord }>('/api/portfolio', {
        slug,
        theme,
        isPublic,
        content,
      });
      onSave(res.portfolio);
      setSlug(res.portfolio.slug);
      onNotify('Portfolio saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save portfolio.');
    } finally {
      setSaving(false);
    }
  };

  const publicUrl = `${window.location.origin}/?portfolio=${encodeURIComponent(slug)}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Portfolio Builder</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Publish a clean personal portfolio page powered by your resume, projects, and skills.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="h-9 px-5 rounded-lg sv-neon-btn text-white text-xs font-medium cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save Portfolio'}
        </button>
      </div>

      {/* One-Click Import from Resume */}
      {resumes.length > 0 && (
        <div className="p-4 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-violet-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <FileDown className="w-3.5 h-3.5 text-violet-400" />
              <span>Import from a saved resume</span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Fill your bio, links, skills, projects, experience, education, and achievements in one click.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={importResumeId}
              onChange={(e) => setImportResumeId(e.target.value)}
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs max-w-[200px]"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={importFromResume}
              className="h-9 px-4 rounded-full sv-neon-btn text-white text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              Import
            </button>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 p-6 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-500">URL slug</label>
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500">Theme</label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as 'editorial' | 'midnight' | 'minimal')}
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
              >
                <option value="midnight">Midnight</option>
                <option value="editorial">Editorial Light</option>
                <option value="minimal">Minimal</option>
              </select>
            </div>
          </div>

          <label className="flex items-center justify-between text-xs p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-indigo-400/18 cursor-pointer">
            <span>Make portfolio publicly accessible</span>
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
          </label>

          {isPublic && (
            <div className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-lg border border-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-500/10">
              <span className="truncate">{publicUrl}</span>
              <a
                href={publicUrl}
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 dark:text-indigo-300 shrink-0"
                aria-label="Open public portfolio"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              value={content.displayName}
              onChange={(e) => setContent((c) => ({ ...c, displayName: e.target.value }))}
              placeholder="Display name"
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
            />
            <input
              value={content.headline}
              onChange={(e) => setContent((c) => ({ ...c, headline: e.target.value }))}
              placeholder="Headline"
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
            />
            <input
              value={content.location}
              onChange={(e) => setContent((c) => ({ ...c, location: e.target.value }))}
              placeholder="Location"
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
            />
            <input
              value={content.email}
              onChange={(e) => setContent((c) => ({ ...c, email: e.target.value }))}
              placeholder="Contact email"
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
            />
            <input
              value={content.website}
              onChange={(e) => setContent((c) => ({ ...c, website: e.target.value }))}
              placeholder="Website URL"
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
            />
            <input
              value={content.github}
              onChange={(e) => setContent((c) => ({ ...c, github: e.target.value }))}
              placeholder="GitHub URL"
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
            />
            <input
              value={content.linkedin}
              onChange={(e) => setContent((c) => ({ ...c, linkedin: e.target.value }))}
              placeholder="LinkedIn URL"
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs sm:col-span-2"
            />
          </div>

          <textarea
            rows={3}
            value={content.bio}
            onChange={(e) => setContent((c) => ({ ...c, bio: e.target.value }))}
            placeholder="Short about bio…"
            className="w-full p-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
          />

          <input
            value={content.skills.join(', ')}
            onChange={(e) =>
              setContent((c) => ({
                ...c,
                skills: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
              }))
            }
            placeholder="Skills (comma-separated)"
            className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
          />

          {/* Projects */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-indigo-400/18">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Projects ({content.projects.length})</span>
              <button
                type="button"
                onClick={() =>
                  setContent((c) => ({
                    ...c,
                    projects: [
                      ...c.projects,
                      { id: crypto.randomUUID(), title: '', tech: '', description: '', link: '' },
                    ],
                  }))
                }
                className="text-xs text-violet-600 dark:text-violet-300 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add project</span>
              </button>
            </div>
            {content.projects.map((p, idx) => (
              <div key={p.id} className="p-3 rounded-lg border border-slate-200 dark:border-indigo-400/18 space-y-2">
                <div className="flex gap-2">
                  <input
                    value={p.title}
                    onChange={(e) =>
                      setContent((c) => ({
                        ...c,
                        projects: c.projects.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)),
                      }))
                    }
                    placeholder="Title"
                    className="flex-1 h-8 px-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setContent((c) => ({ ...c, projects: c.projects.filter((x) => x.id !== p.id) }))
                    }
                    className="p-1 text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={p.tech}
                    onChange={(e) =>
                      setContent((c) => ({
                        ...c,
                        projects: c.projects.map((x, i) => (i === idx ? { ...x, tech: e.target.value } : x)),
                      }))
                    }
                    placeholder="Technologies (comma-separated)"
                    className="w-full h-8 px-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                  />
                  <input
                    value={p.link}
                    onChange={(e) =>
                      setContent((c) => ({
                        ...c,
                        projects: c.projects.map((x, i) => (i === idx ? { ...x, link: e.target.value } : x)),
                      }))
                    }
                    placeholder="Project URL (optional)"
                    className="w-full h-8 px-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  value={p.description}
                  onChange={(e) =>
                    setContent((c) => ({
                      ...c,
                      projects: c.projects.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)),
                    }))
                  }
                  placeholder="Description"
                  className="w-full p-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                />
              </div>
            ))}
          </div>

          {/* Experience */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-indigo-400/18">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Experience ({content.experience.length})</span>
              <button
                type="button"
                onClick={() =>
                  setContent((c) => ({
                    ...c,
                    experience: [...c.experience, { role: '', company: '', period: '', summary: '' }],
                  }))
                }
                className="text-xs text-violet-600 dark:text-violet-300 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add role</span>
              </button>
            </div>
            {content.experience.map((exp, idx) => (
              <div key={idx} className="p-3 rounded-lg border border-slate-200 dark:border-indigo-400/18 space-y-2">
                <div className="flex gap-2">
                  <input
                    value={exp.role}
                    onChange={(e) =>
                      setContent((c) => ({
                        ...c,
                        experience: c.experience.map((x, i) => (i === idx ? { ...x, role: e.target.value } : x)),
                      }))
                    }
                    placeholder="Role"
                    className="flex-1 h-8 px-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setContent((c) => ({ ...c, experience: c.experience.filter((_, i) => i !== idx) }))
                    }
                    className="p-1 text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={exp.company}
                    onChange={(e) =>
                      setContent((c) => ({
                        ...c,
                        experience: c.experience.map((x, i) => (i === idx ? { ...x, company: e.target.value } : x)),
                      }))
                    }
                    placeholder="Company"
                    className="w-full h-8 px-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                  />
                  <input
                    value={exp.period}
                    onChange={(e) =>
                      setContent((c) => ({
                        ...c,
                        experience: c.experience.map((x, i) => (i === idx ? { ...x, period: e.target.value } : x)),
                      }))
                    }
                    placeholder="Period (e.g. 2023 – Present)"
                    className="w-full h-8 px-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  value={exp.summary}
                  onChange={(e) =>
                    setContent((c) => ({
                      ...c,
                      experience: c.experience.map((x, i) => (i === idx ? { ...x, summary: e.target.value } : x)),
                    }))
                  }
                  placeholder="Key highlights"
                  className="w-full p-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                />
              </div>
            ))}
          </div>

          {/* Education */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-indigo-400/18">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Education ({content.education.length})</span>
              <button
                type="button"
                onClick={() =>
                  setContent((c) => ({
                    ...c,
                    education: [...c.education, { degree: '', school: '', period: '' }],
                  }))
                }
                className="text-xs text-violet-600 dark:text-violet-300 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add degree</span>
              </button>
            </div>
            {content.education.map((edu, idx) => (
              <div key={idx} className="p-3 rounded-lg border border-slate-200 dark:border-indigo-400/18 space-y-2">
                <div className="flex gap-2">
                  <input
                    value={edu.degree}
                    onChange={(e) =>
                      setContent((c) => ({
                        ...c,
                        education: c.education.map((x, i) => (i === idx ? { ...x, degree: e.target.value } : x)),
                      }))
                    }
                    placeholder="Degree / Program"
                    className="flex-1 h-8 px-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setContent((c) => ({ ...c, education: c.education.filter((_, i) => i !== idx) }))
                    }
                    className="p-1 text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={edu.school}
                    onChange={(e) =>
                      setContent((c) => ({
                        ...c,
                        education: c.education.map((x, i) => (i === idx ? { ...x, school: e.target.value } : x)),
                      }))
                    }
                    placeholder="University / School"
                    className="w-full h-8 px-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                  />
                  <input
                    value={edu.period}
                    onChange={(e) =>
                      setContent((c) => ({
                        ...c,
                        education: c.education.map((x, i) => (i === idx ? { ...x, period: e.target.value } : x)),
                      }))
                    }
                    placeholder="Years"
                    className="w-full h-8 px-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Achievements */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-indigo-400/18">
            <label className="text-xs font-semibold block">Achievements (one per line)</label>
            <textarea
              rows={3}
              value={content.achievements.join('\n')}
              onChange={(e) =>
                setContent((c) => ({
                  ...c,
                  achievements: e.target.value.split('\n').filter((line) => line.trim().length > 0),
                }))
              }
              placeholder="Winner, Smart India Hackathon 2025…"
              className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
            />
          </div>
        </div>

        {/* Live Preview */}
        <motion.div
          key={theme}
          initial={{ opacity: 0.7, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className={`sv-card-hover lg:col-span-6 rounded-xl border p-5 sm:p-8 space-y-7 transition-colors h-fit lg:sticky lg:top-24 ${
            theme === 'midnight'
              ? 'bg-[#050816] border-indigo-400/25 text-slate-100'
              : theme === 'editorial'
                ? 'bg-[#F8F5EF] border-[#DDD3C1] text-[#1D1B18]'
                : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div className="space-y-2">
            {content.location && (
              <p className={`text-[11px] uppercase tracking-wider ${
                theme === 'editorial' ? 'text-[#7A7062]' : 'text-slate-400'
              }`}>
                {content.location}
              </p>
            )}
            <h2
              className={`text-3xl font-semibold tracking-tight ${
                theme === 'editorial' ? 'font-serif font-bold' : 'font-display'
              }`}
            >
              {content.displayName || 'Your Name'}
            </h2>
            <p
              className={
                theme === 'midnight'
                  ? 'text-sm font-medium bg-gradient-to-r from-violet-300 via-sky-300 to-teal-300 bg-clip-text text-transparent'
                  : theme === 'editorial'
                    ? 'font-serif italic text-base text-[#6E5634]'
                    : 'text-slate-600 text-sm'
              }
            >
              {content.headline || 'Your professional headline'}
            </p>
            <p
              className={`text-sm leading-relaxed pt-2 ${
                theme === 'midnight'
                  ? 'text-slate-300'
                  : theme === 'editorial'
                    ? 'text-[#3F3A32]'
                    : 'text-slate-600'
              }`}
            >
              {content.bio || 'Add a concise bio introducing your focus and body of work.'}
            </p>
          </div>
          {content.projects.length > 0 && (
            <div className="space-y-3">
              <h3
                className={`text-xs font-semibold uppercase tracking-wider ${
                  theme === 'editorial' ? 'text-[#7A7062]' : 'text-slate-400'
                }`}
              >
                Selected Projects
              </h3>
              <div className="grid gap-3">
                {content.projects.map((p) => (
                  <div
                    key={p.id}
                    className={`p-4 rounded-xl border ${
                      theme === 'midnight'
                        ? 'border-indigo-400/20 bg-[#0C1129]/80'
                        : theme === 'editorial'
                          ? 'border-[#E3DAC8] bg-[#FFFDF9]'
                          : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <p
                      className={`font-semibold text-sm ${
                        theme === 'editorial' ? 'font-serif' : 'font-display'
                      }`}
                    >
                      {p.title || 'Project Title'}
                    </p>
                    {p.tech && <p className="text-xs opacity-65 mt-0.5">{p.tech}</p>}
                    <p className="text-xs mt-1.5 opacity-85">{p.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {content.experience.length > 0 && (
            <div className="space-y-3">
              <h3
                className={`text-xs font-semibold uppercase tracking-wider ${
                  theme === 'editorial' ? 'text-[#7A7062]' : 'text-slate-400'
                }`}
              >
                Experience
              </h3>
              <div className="space-y-2.5">
                {content.experience.map((exp, idx) => (
                  <div key={idx} className="text-xs space-y-0.5">
                    <p className="font-semibold">
                      {exp.role || 'Role'}
                      {exp.company ? ` · ${exp.company}` : ''}
                    </p>
                    {exp.period && <p className="opacity-60">{exp.period}</p>}
                    {exp.summary && <p className="opacity-85 leading-relaxed">{exp.summary}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
          {content.education.length > 0 && (
            <div className="space-y-2">
              <h3
                className={`text-xs font-semibold uppercase tracking-wider ${
                  theme === 'editorial' ? 'text-[#7A7062]' : 'text-slate-400'
                }`}
              >
                Education
              </h3>
              <div className="space-y-2">
                {content.education.map((edu, idx) => (
                  <div key={idx} className="text-xs">
                    <p className="font-semibold">{edu.degree || 'Degree'}</p>
                    <p className="opacity-70">{[edu.school, edu.period].filter(Boolean).join(' · ')}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {content.achievements.length > 0 && (
            <div className="space-y-2">
              <h3
                className={`text-xs font-semibold uppercase tracking-wider ${
                  theme === 'editorial' ? 'text-[#7A7062]' : 'text-slate-400'
                }`}
              >
                Achievements
              </h3>
              <ul className="space-y-1 text-xs opacity-85 list-disc list-inside">
                {content.achievements.map((a, idx) => (
                  <li key={idx}>{a}</li>
                ))}
              </ul>
            </div>
          )}
          {content.skills.length > 0 && (
            <div className="space-y-2">
              <h3
                className={`text-xs font-semibold uppercase tracking-wider ${
                  theme === 'editorial' ? 'text-[#7A7062]' : 'text-slate-400'
                }`}
              >
                Skills
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {content.skills.map((skill, idx) => (
                  <span
                    key={`${skill}-${idx}`}
                    className={`px-2.5 py-1 rounded-full border text-[11px] font-medium ${
                      theme === 'midnight'
                        ? 'bg-violet-500/12 border-violet-400/30 text-violet-200'
                        : theme === 'editorial'
                          ? 'bg-[#EFE8DA] border-[#D8CBB3] text-[#4E3D23]'
                          : 'bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
