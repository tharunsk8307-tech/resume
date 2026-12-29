import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Search, X } from 'lucide-react';
import { apiPublicGet } from '../lib/api.ts';
import { TEMPLATE_CATEGORIES, TEMPLATE_COLOR_PALETTES, TOTAL_TEMPLATES_COUNT } from '../shared/templates.ts';
import { ResumePreview } from './ResumePreview.tsx';
import { TemplatesGridSkeleton } from './Skeletons.tsx';
import type { ResumeData, ResumeTemplate } from '../shared/types.ts';
import { DEFAULT_RESUME_STYLE, DEFAULT_SECTION_ORDER } from '../shared/sampleResume.ts';

const PREVIEW_DATA: ResumeData = {
  personal: {
    fullName: 'Jordan Ellis',
    headline: 'Staff Software Engineer',
    email: 'jordan@example.com',
    phone: '+1 415 555 0142',
    location: 'San Francisco, CA',
    website: 'jordanellis.dev',
    linkedin: 'linkedin.com/in/jordanellis',
    github: 'github.com/jordanellis',
  },
  summary:
    'Distributed systems engineer building resilient cloud platforms and developer tools across fintech and AI infrastructure.',
  objective: '',
  experience: [
    {
      id: 'ex-1',
      role: 'Staff Software Engineer',
      company: 'Northstar Systems',
      location: 'San Francisco, CA',
      startDate: '2022',
      endDate: '',
      current: true,
      bullets: [
        'Architected event-driven billing pipelines processing millions of daily transactions.',
        'Reduced tail latency across core API services through query tuning and caching.',
      ],
    },
  ],
  internships: [],
  education: [
    {
      id: 'ed-1',
      degree: 'B.S. Computer Science',
      school: 'University of Washington',
      location: 'Seattle, WA',
      startDate: '2016',
      endDate: '2020',
      gpa: '3.9',
      highlights: '',
    },
  ],
  projects: [
    {
      id: 'pr-1',
      name: 'EdgeTrace',
      role: 'Creator',
      link: '',
      tech: 'TypeScript · Go · PostgreSQL',
      description: 'Open-source observability CLI for distributed services.',
      bullets: [],
    },
  ],
  technicalSkills: ['TypeScript', 'React', 'Python', 'Go', 'PostgreSQL', 'Docker', 'Kubernetes'],
  softSkills: ['Architecture Review', 'Mentorship'],
  certifications: [],
  achievements: [],
  publications: [],
  languages: ['English'],
  volunteer: [],
  customSections: [],
};

export function TemplatesView({
  favoriteIds,
  onToggleFavorite,
  onApplyTemplate,
  activeTemplateId,
}: {
  favoriteIds: string[];
  onToggleFavorite: (id: string) => void;
  onApplyTemplate: (template: ResumeTemplate) => void;
  activeTemplateId?: string;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [tier, setTier] = useState('All');
  const [level, setLevel] = useState('All');
  const [color, setColor] = useState('All');
  const [sort, setSort] = useState('popular');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<ResumeTemplate[]>([]);
  const [total, setTotal] = useState(TOTAL_TEMPLATES_COUNT);
  const [loading, setLoading] = useState(true);
  const [previewItem, setPreviewItem] = useState<ResumeTemplate | null>(null);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({
      q: query,
      category,
      tier,
      level,
      color,
      sort,
      page: String(page),
      pageSize: '18',
    });
    apiPublicGet<{ items: ResumeTemplate[]; total: number }>(`/api/templates?${params.toString()}`)
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
      })
      .finally(() => setLoading(false));
  }, [query, category, tier, level, color, sort, page]);

  const visibleItems = onlyFavorites ? items.filter((t) => favoriteIds.includes(t.id)) : items;
  const totalPages = Math.max(1, Math.ceil(total / 18));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Template Marketplace</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Browse {TOTAL_TEMPLATES_COUNT.toLocaleString()} distinct templates across 12 architectural layout engines.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOnlyFavorites((v) => !v)}
          className={`h-9 px-3.5 rounded-lg border text-xs font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            onlyFavorites
              ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
              : 'border-slate-200 dark:border-indigo-300/20'
          }`}
        >
          <Heart className="w-3.5 h-3.5" />
          <span>Saved ({favoriteIds.length})</span>
        </button>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search layouts, roles, industries…"
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
          />
        </div>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
        >
          <option value="All">All categories</option>
          {TEMPLATE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={level}
          onChange={(e) => {
            setLevel(e.target.value);
            setPage(1);
          }}
          className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
        >
          <option value="All">All experience</option>
          <option value="Entry">Entry</option>
          <option value="Mid">Mid</option>
          <option value="Senior">Senior</option>
          <option value="Executive">Executive</option>
        </select>

        <select
          value={color}
          onChange={(e) => {
            setColor(e.target.value);
            setPage(1);
          }}
          className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
        >
          <option value="All">All palettes</option>
          {TEMPLATE_COLOR_PALETTES.map((p) => (
            <option key={p.name} value={p.name}>
              {p.name}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            value={tier}
            onChange={(e) => {
              setTier(e.target.value);
              setPage(1);
            }}
            className="flex-1 h-9 px-2 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
          >
            <option value="All">All tiers</option>
            <option value="Free">Free</option>
            <option value="Premium">Premium</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="flex-1 h-9 px-2 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
          >
            <option value="popular">Popular</option>
            <option value="ats">ATS Score</option>
            <option value="new">Newest</option>
            <option value="name">Name</option>
          </select>
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="tabular-nums">{total.toLocaleString()} matching templates</span>
        <span className="tabular-nums">
          Page {page} of {totalPages}
        </span>
      </div>

      {/* Grid */}
      {loading ? (
        <TemplatesGridSkeleton count={6} />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleItems.map((tpl, idx) => {
            const fav = favoriteIds.includes(tpl.id);
            const active = activeTemplateId === tpl.id;
            return (
              <motion.div
                key={tpl.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.3,
                  delay: Math.min(idx * 0.035, 0.32),
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={`group sv-card-hover rounded-xl bg-white dark:bg-[#0B0F24]/85 border overflow-hidden flex flex-col transition-colors ${
                  active ? 'border-indigo-500 shadow-[0_0_24px_-8px_rgba(124,58,237,0.55)]' : 'border-slate-200 dark:border-indigo-400/18'
                }`}
              >
                <div
                  onClick={() => setPreviewItem(tpl)}
                  className="relative h-56 overflow-hidden bg-slate-100 dark:bg-slate-900 cursor-pointer border-b border-slate-200 dark:border-indigo-400/18"
                >
                  <div className="origin-top-left scale-[0.42] group-hover:scale-[0.44] transition-transform duration-500 ease-out w-[238%] pointer-events-none">
                    <ResumePreview
                      data={PREVIEW_DATA}
                      style={{
                        ...DEFAULT_RESUME_STYLE,
                        accentColor: tpl.accentColor,
                        fontFamily: tpl.fontFamily,
                        density: tpl.density,
                      }}
                      template={tpl}
                      sectionOrder={DEFAULT_SECTION_ORDER}
                      compact
                    />
                  </div>
                </div>
                <div className="p-4 flex flex-col gap-2.5 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-semibold truncate">{tpl.name}</h3>
                      <p className="text-xs text-slate-500 truncate">
                        {tpl.category} · {tpl.tier} · ATS {tpl.atsScore}
                      </p>
                    </div>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.78 }}
                      onClick={() => onToggleFavorite(tpl.id)}
                      aria-label={fav ? 'Remove favorite' : 'Save template'}
                      className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                        fav ? 'text-rose-500' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
                      }`}
                    >
                      <Heart className={`w-4 h-4 transition-transform ${fav ? 'fill-current scale-110' : ''}`} />
                    </motion.button>
                  </div>
                  <div className="flex gap-2 pt-1 mt-auto">
                    <button
                      type="button"
                      onClick={() => setPreviewItem(tpl)}
                      className="flex-1 h-8 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-xs font-medium hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => onApplyTemplate(tpl)}
                      className="flex-1 h-8 rounded-lg sv-neon-btn text-white text-xs font-medium cursor-pointer"
                    >
                      {active ? 'Applied' : 'Apply'}
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      <div className="flex items-center justify-center gap-2 pt-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="h-9 px-4 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-xs font-medium disabled:opacity-40 cursor-pointer"
        >
          Previous
        </button>
        <span className="text-xs text-slate-500 tabular-nums px-2">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          className="h-9 px-4 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-xs font-medium disabled:opacity-40 cursor-pointer"
        >
          Next
        </button>
      </div>

      {/* Preview Modal */}
      <AnimatePresence>
        {previewItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setPreviewItem(null)}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[90vh] rounded-xl bg-white dark:bg-[#0B0F24]/95 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-2xl dark:shadow-[0_12px_40px_-16px_rgba(124,58,237,0.5)] overflow-hidden flex flex-col"
            >
              <div className="px-6 py-4 flex items-center justify-between border-b border-slate-200 dark:border-indigo-400/18">
                <div>
                  <h3 className="font-display text-base font-semibold">{previewItem.name}</h3>
                  <p className="text-xs text-slate-500">
                    {previewItem.category} · {previewItem.industry} · {previewItem.colorName} · Est. ATS {previewItem.atsScore}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onApplyTemplate(previewItem);
                      setPreviewItem(null);
                    }}
                    className="h-9 px-4 rounded-lg sv-neon-btn text-white text-xs font-medium cursor-pointer"
                  >
                    Apply to Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(null)}
                    className="p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-auto p-6 bg-slate-100 dark:bg-slate-950">
                <div className="max-w-[740px] mx-auto">
                  <ResumePreview
                    data={PREVIEW_DATA}
                    style={{
                      ...DEFAULT_RESUME_STYLE,
                      accentColor: previewItem.accentColor,
                      fontFamily: previewItem.fontFamily,
                      density: previewItem.density,
                    }}
                    template={previewItem}
                    sectionOrder={DEFAULT_SECTION_ORDER}
                  />
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
