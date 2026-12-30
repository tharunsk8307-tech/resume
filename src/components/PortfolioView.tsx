import { useState } from 'react';
import { motion } from 'framer-motion';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { apiPut } from '../lib/api.ts';
import type { PortfolioContent, PortfolioRecord, UserProfile } from '../shared/types.ts';

export function PortfolioView({
  user,
  portfolio,
  onSave,
  onNotify,
}: {
  user: UserProfile;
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
            Publish a clean personal portfolio page powered by your projects and skills.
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
              value={content.website}
              onChange={(e) => setContent((c) => ({ ...c, website: e.target.value }))}
              placeholder="Website URL"
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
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

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-indigo-400/18">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Projects</span>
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
                <input
                  value={p.tech}
                  onChange={(e) =>
                    setContent((c) => ({
                      ...c,
                      projects: c.projects.map((x, i) => (i === idx ? { ...x, tech: e.target.value } : x)),
                    }))
                  }
                  placeholder="Technologies"
                  className="w-full h-8 px-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                />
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
        </div>

        {/* Live Preview */}
        <motion.div
          key={theme}
          initial={{ opacity: 0.7, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className={`sv-card-hover lg:col-span-6 rounded-xl border p-5 sm:p-8 space-y-8 transition-colors ${
            theme === 'midnight'
              ? 'bg-[#090E1C] border-slate-800 text-slate-100'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div className="space-y-2">
            <h2 className="font-display text-3xl font-semibold tracking-tight">
              {content.displayName || 'Your Name'}
            </h2>
            <p className={theme === 'midnight' ? 'text-indigo-300 text-sm' : 'text-indigo-700 text-sm'}>
              {content.headline || 'Your professional headline'}
            </p>
            <p className={`text-sm leading-relaxed pt-2 ${theme === 'midnight' ? 'text-slate-300' : 'text-slate-600'}`}>
              {content.bio || 'Add a concise bio introducing your focus and body of work.'}
            </p>
          </div>
          {content.projects.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Projects</h3>
              <div className="grid gap-3">
                {content.projects.map((p) => (
                  <div
                    key={p.id}
                    className={`p-4 rounded-lg border ${
                      theme === 'midnight' ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <p className="font-display font-semibold text-sm">{p.title || 'Project Title'}</p>
                    {p.tech && <p className="text-xs text-slate-500 mt-0.5">{p.tech}</p>}
                    <p className="text-xs mt-1.5 opacity-80">{p.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {content.skills.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Skills</h3>
              <p className="text-xs leading-relaxed opacity-85">{content.skills.join(' · ')}</p>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
