import { useEffect, useState } from 'react';
import { Printer, ExternalLink } from 'lucide-react';
import { apiPublicGet } from '../lib/api.ts';
import { getTemplateById } from '../shared/templates.ts';
import { ResumePreview } from './ResumePreview.tsx';
import { PublicPortfolioSkeleton, PublicResumeSkeleton } from './Skeletons.tsx';
import type { PortfolioRecord, ResumeRecord } from '../shared/types.ts';

export function PublicResumeView({ slug }: { slug: string }) {
  const [resume, setResume] = useState<ResumeRecord | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiPublicGet<{ resume: ResumeRecord }>(`/api/public/resumes/${encodeURIComponent(slug)}`)
      .then((res) => setResume(res.resume))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load resume.'));
  }, [slug]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-6">
        <div className="max-w-md text-center space-y-2">
          <h1 className="font-display text-xl font-semibold">Resume unavailable</h1>
          <p className="text-sm text-slate-500">{error}</p>
        </div>
      </div>
    );
  }

  if (!resume) {
    return <PublicResumeSkeleton />;
  }

  return (
    <div className="min-h-screen bg-slate-100 py-10 px-4">
      <div className="max-w-[820px] mx-auto space-y-4">
        <div className="no-print flex items-center justify-between">
          <p className="text-xs text-slate-600">{resume.title}</p>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-4 rounded-lg bg-slate-900 text-white text-xs font-medium flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
        <ResumePreview
          data={resume.data}
          style={resume.style}
          template={getTemplateById(resume.templateId)}
          sectionOrder={resume.sectionOrder}
        />
      </div>
    </div>
  );
}

export function PublicPortfolioView({ slug }: { slug: string }) {
  const [portfolio, setPortfolio] = useState<PortfolioRecord | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiPublicGet<{ portfolio: PortfolioRecord }>(`/api/public/portfolios/${encodeURIComponent(slug)}`)
      .then((res) => setPortfolio(res.portfolio))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load portfolio.'));
  }, [slug]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100 p-6">
        <div className="text-center space-y-2">
          <h1 className="font-display text-xl font-semibold">Portfolio unavailable</h1>
          <p className="text-sm text-slate-400">{error}</p>
        </div>
      </div>
    );
  }
  if (!portfolio) {
    return <PublicPortfolioSkeleton />;
  }

  const c = portfolio.content;
  const dark = portfolio.theme === 'midnight';
  return (
    <div className={dark ? 'min-h-screen bg-[#090E1C] text-slate-100' : 'min-h-screen bg-white text-slate-900'}>
      <main className="max-w-4xl mx-auto px-6 py-16 space-y-14">
        <header className="space-y-4">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">
            {c.displayName || 'Portfolio'}
          </h1>
          <p className={`text-lg ${dark ? 'text-indigo-300' : 'text-indigo-700'}`}>{c.headline}</p>
          <p className={`text-sm max-w-2xl leading-relaxed ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
            {c.bio}
          </p>
          <p className={`text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
            {[c.location, c.email, c.website, c.github, c.linkedin].filter(Boolean).join(' · ')}
          </p>
        </header>

        {c.projects?.length > 0 && (
          <section className="space-y-5">
            <h2 className="font-display text-xl font-semibold border-b pb-2 border-current/10">Projects</h2>
            <div className="grid sm:grid-cols-2 gap-6">
              {c.projects.map((p) => (
                <div
                  key={p.id}
                  className={`p-5 rounded-xl border space-y-2 ${
                    dark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display font-semibold">{p.title}</h3>
                    {p.link && (
                      <a href={p.link} target="_blank" rel="noreferrer" className="text-indigo-500">
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                  {p.tech && <p className="text-xs text-slate-500">{p.tech}</p>}
                  <p className={`text-sm ${dark ? 'text-slate-300' : 'text-slate-600'}`}>{p.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {c.skills?.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-xl font-semibold border-b pb-2 border-current/10">Skills</h2>
            <p className={`text-sm leading-relaxed ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
              {c.skills.join(' · ')}
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
