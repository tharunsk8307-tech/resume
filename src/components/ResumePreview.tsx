import type {
  ResumeData,
  ResumeSectionKey,
  ResumeStyle,
  ResumeTemplate,
} from '../shared/types.ts';
import { SECTION_LABELS } from '../shared/sampleResume.ts';

function fontClass(font: ResumeStyle['fontFamily'] | ResumeTemplate['fontFamily']) {
  if (font === 'serif' || font === 'editorial') return 'font-[Fraunces,Georgia,serif]';
  if (font === 'mono') return 'font-[JetBrains_Mono,monospace]';
  return 'font-[DM_Sans,system-ui,sans-serif]';
}

function headingClass(template: ResumeTemplate, accent: string) {
  if (template.dividerStyle === 'filled-heading') {
    return {
      className: 'text-[10px] font-bold tracking-wider uppercase px-2 py-1 mb-2 text-white',
      style: { backgroundColor: accent },
    };
  }
  if (template.dividerStyle === 'double') {
    return {
      className: 'text-[10px] font-bold tracking-wider uppercase pb-1 mb-2 border-b-2 border-double',
      style: { color: accent, borderColor: accent },
    };
  }
  if (template.dividerStyle === 'dotted') {
    return {
      className: 'text-[10px] font-bold tracking-wider uppercase pb-1 mb-2 border-b border-dotted',
      style: { color: accent, borderColor: accent },
    };
  }
  if (template.dividerStyle === 'none') {
    return {
      className: 'text-[10px] font-bold tracking-wider uppercase mb-2',
      style: { color: accent },
    };
  }
  return {
    className: 'text-[10px] font-bold tracking-wider uppercase pb-1 mb-2 border-b',
    style: { color: accent, borderColor: `${accent}55` },
  };
}

function bulletChar(style: ResumeTemplate['bulletStyle']) {
  if (style === 'square') return '▪';
  if (style === 'dash') return '–';
  return '•';
}

const SIDE_KEYS: ResumeSectionKey[] = ['technicalSkills', 'softSkills', 'languages', 'certifications'];

export function ResumePreview({
  data,
  style,
  template,
  sectionOrder,
  compact = false,
}: {
  data: ResumeData;
  style: ResumeStyle;
  template: ResumeTemplate;
  sectionOrder: ResumeSectionKey[];
  compact?: boolean;
}) {
  const accent = style.accentColor || template.accentColor;
  const activeFont = style.fontFamily || template.fontFamily;
  const padClass =
    style.density === 'compact'
      ? 'p-6 text-[10.5px] leading-[1.45]'
      : style.density === 'relaxed'
        ? 'p-10 text-[11.5px] leading-[1.65]'
        : 'p-8 text-[11px] leading-[1.52]';

  const gapClass =
    style.density === 'compact' ? 'space-y-3' : style.density === 'relaxed' ? 'space-y-5' : 'space-y-4';

  const hMeta = headingClass(template, accent);
  const bullet = bulletChar(template.bulletStyle);

  const renderSection = (key: ResumeSectionKey, inverted = false) => {
    const titleColor = inverted ? '#E2E8F0' : accent;
    const textColor = inverted ? 'text-slate-200' : 'text-slate-700';
    const subColor = inverted ? 'text-slate-300/80' : 'text-slate-500';
    const headingEl = (label: string) =>
      inverted ? (
        <h3 className="text-[10px] font-bold tracking-wider uppercase mb-1.5 text-white/90 border-b border-white/20 pb-1">
          {label}
        </h3>
      ) : (
        <h3 className={hMeta.className} style={style.showDividers ? hMeta.style : { color: titleColor }}>
          {label}
        </h3>
      );

    if (key === 'summary' && data.summary) {
      return (
        <section key={key}>
          {headingEl(SECTION_LABELS.summary)}
          <p className={`${textColor} whitespace-pre-line`}>{data.summary}</p>
        </section>
      );
    }
    if (key === 'objective' && data.objective) {
      return (
        <section key={key}>
          {headingEl(SECTION_LABELS.objective)}
          <p className={`${textColor} whitespace-pre-line`}>{data.objective}</p>
        </section>
      );
    }
    if ((key === 'experience' || key === 'internships') && data[key].length > 0) {
      return (
        <section key={key}>
          {headingEl(SECTION_LABELS[key])}
          <div className="space-y-3">
            {data[key].map((exp) => (
              <div
                key={exp.id}
                className={
                  template.layout === 'timeline-modern'
                    ? 'pl-3 border-l border-slate-300 relative'
                    : ''
                }
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className={`font-semibold ${inverted ? 'text-white' : 'text-slate-900'}`}>
                    {exp.role || 'Role'}
                    {exp.company ? ` — ${exp.company}` : ''}
                  </p>
                  <span className={`text-[9.5px] whitespace-nowrap tabular-nums ${subColor}`}>
                    {exp.startDate}
                    {(exp.startDate || exp.endDate || exp.current) ? ' – ' : ''}
                    {exp.current ? 'Present' : exp.endDate}
                  </span>
                </div>
                {exp.location && <p className={`text-[9.5px] ${subColor}`}>{exp.location}</p>}
                {exp.bullets.filter(Boolean).length > 0 && (
                  <ul className={`mt-1 space-y-0.5 ${textColor}`}>
                    {exp.bullets.filter(Boolean).map((b, i) => (
                      <li key={i} className="flex gap-1.5">
                        <span style={{ color: inverted ? '#94A3B8' : accent }}>{bullet}</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      );
    }
    if (key === 'education' && data.education.length > 0) {
      return (
        <section key={key}>
          {headingEl(SECTION_LABELS.education)}
          <div className="space-y-2">
            {data.education.map((edu) => (
              <div key={edu.id}>
                <div className="flex items-baseline justify-between gap-2">
                  <p className={`font-semibold ${inverted ? 'text-white' : 'text-slate-900'}`}>
                    {edu.degree || 'Degree'}
                  </p>
                  <span className={`text-[9.5px] whitespace-nowrap tabular-nums ${subColor}`}>
                    {edu.startDate}
                    {edu.startDate && edu.endDate ? ' – ' : ''}
                    {edu.endDate}
                  </span>
                </div>
                <p className={subColor}>
                  {[edu.school, edu.location, edu.gpa ? `GPA ${edu.gpa}` : '']
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {edu.highlights && <p className={`mt-0.5 ${textColor}`}>{edu.highlights}</p>}
              </div>
            ))}
          </div>
        </section>
      );
    }
    if (key === 'projects' && data.projects.length > 0) {
      return (
        <section key={key}>
          {headingEl(SECTION_LABELS.projects)}
          <div className="space-y-2">
            {data.projects.map((p) => (
              <div key={p.id}>
                <p className={`font-semibold ${inverted ? 'text-white' : 'text-slate-900'}`}>
                  {p.name}
                  {p.tech ? <span className={`font-normal ${subColor}`}> · {p.tech}</span> : null}
                </p>
                {p.description && <p className={textColor}>{p.description}</p>}
                {p.bullets.filter(Boolean).length > 0 && (
                  <ul className={`mt-0.5 space-y-0.5 ${textColor}`}>
                    {p.bullets.filter(Boolean).map((b, i) => (
                      <li key={i} className="flex gap-1.5">
                        <span style={{ color: inverted ? '#94A3B8' : accent }}>{bullet}</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      );
    }
    if (key === 'technicalSkills' && data.technicalSkills.length > 0) {
      return (
        <section key={key}>
          {headingEl(SECTION_LABELS.technicalSkills)}
          <p className={textColor}>{data.technicalSkills.join(' · ')}</p>
        </section>
      );
    }
    if (key === 'softSkills' && data.softSkills.length > 0) {
      return (
        <section key={key}>
          {headingEl(SECTION_LABELS.softSkills)}
          <p className={textColor}>{data.softSkills.join(' · ')}</p>
        </section>
      );
    }
    if (key === 'languages' && data.languages.length > 0) {
      return (
        <section key={key}>
          {headingEl(SECTION_LABELS.languages)}
          <p className={textColor}>{data.languages.join(' · ')}</p>
        </section>
      );
    }
    if (key === 'certifications' && data.certifications.length > 0) {
      return (
        <section key={key}>
          {headingEl(SECTION_LABELS.certifications)}
          <div className="space-y-1">
            {data.certifications.map((c) => (
              <p key={c.id} className={textColor}>
                <span className="font-medium">{c.name}</span>
                {c.issuer ? ` — ${c.issuer}` : ''}
                {c.date ? ` (${c.date})` : ''}
              </p>
            ))}
          </div>
        </section>
      );
    }
    if ((key === 'achievements' || key === 'publications' || key === 'volunteer') && data[key].length > 0) {
      return (
        <section key={key}>
          {headingEl(SECTION_LABELS[key])}
          <ul className={`space-y-0.5 ${textColor}`}>
            {data[key].filter(Boolean).map((item, i) => (
              <li key={i} className="flex gap-1.5">
                <span style={{ color: inverted ? '#94A3B8' : accent }}>{bullet}</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      );
    }
    if (key === 'customSections' && data.customSections.length > 0) {
      return (
        <div key={key} className="space-y-3">
          {data.customSections.map((cs) => (
            <section key={cs.id}>
              {headingEl(cs.title || 'Additional')}
              <ul className={`space-y-0.5 ${textColor}`}>
                {cs.items.filter(Boolean).map((item, i) => (
                  <li key={i} className="flex gap-1.5">
                    <span style={{ color: inverted ? '#94A3B8' : accent }}>{bullet}</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      );
    }
    return null;
  };

  const contactItems = [
    data.personal.email,
    data.personal.phone,
    data.personal.location,
    data.personal.website,
    data.personal.linkedin,
    data.personal.github,
  ].filter(Boolean);

  const isDarkRail = template.layout === 'sidebar-left-dark';
  const isLeftTint = template.layout === 'sidebar-left-tint';
  const isRightRail = template.layout === 'sidebar-right-clean';
  const isBanner = template.layout === 'split-banner-top' || template.layout === 'two-col-header-card';
  const isSidebar = isDarkRail || isLeftTint || isRightRail;

  const sideSections = sectionOrder.filter((k) => SIDE_KEYS.includes(k));
  const mainSections = sectionOrder.filter((k) => !SIDE_KEYS.includes(k));

  const headerBlock = (
    <header
      className={`${
        template.headerAlign === 'center'
          ? 'text-center'
          : template.headerAlign === 'split'
            ? 'flex items-start justify-between gap-4'
            : ''
      } ${isBanner ? 'text-white' : ''}`}
    >
      <div>
        <h1
          className={`${compact ? 'text-lg' : 'text-[22px]'} font-bold tracking-tight leading-tight`}
          style={{ color: isBanner ? '#FFFFFF' : accent }}
        >
          {data.personal.fullName || 'Your Name'}
        </h1>
        {data.personal.headline && (
          <p className={`text-[11px] mt-0.5 ${isBanner ? 'text-white/85' : 'text-slate-600'}`}>
            {data.personal.headline}
          </p>
        )}
      </div>
      {contactItems.length > 0 && (
        <p
          className={`text-[9.5px] mt-1.5 ${
            template.headerAlign === 'split' ? 'text-right max-w-[220px] mt-0' : ''
          } ${isBanner ? 'text-white/80' : 'text-slate-500'}`}
        >
          {contactItems.join(' · ')}
        </p>
      )}
    </header>
  );

  return (
    <div
      className={`resume-paper print-only-sheet w-full bg-white text-slate-900 overflow-hidden ${fontClass(
        activeFont,
      )}`}
      style={{ minHeight: compact ? '280px' : '920px' }}
    >
      {isBanner && (
        <div className="px-8 py-6" style={{ backgroundColor: accent }}>
          {headerBlock}
        </div>
      )}

      {isSidebar ? (
        <div className="grid grid-cols-12 min-h-[inherit]">
          {!isRightRail && (
            <aside
              className="col-span-4 p-6 space-y-4"
              style={{
                backgroundColor: isDarkRail ? accent : `${accent}10`,
                color: isDarkRail ? '#FFFFFF' : '#0F172A',
              }}
            >
              <div className="space-y-1">
                <h1 className="text-[18px] font-bold leading-tight">
                  {data.personal.fullName || 'Your Name'}
                </h1>
                {data.personal.headline && (
                  <p className={`text-[10.5px] ${isDarkRail ? 'text-white/80' : 'text-slate-600'}`}>
                    {data.personal.headline}
                  </p>
                )}
              </div>
              {contactItems.length > 0 && (
                <div className={`space-y-0.5 text-[9.5px] ${isDarkRail ? 'text-white/75' : 'text-slate-600'}`}>
                  {contactItems.map((item, idx) => (
                    <p key={idx} className="break-all">
                      {item}
                    </p>
                  ))}
                </div>
              )}
              <div className="space-y-4 pt-2">
                {sideSections.map((k) => renderSection(k, isDarkRail))}
              </div>
            </aside>
          )}

          <main className={`${isRightRail ? 'col-span-8' : 'col-span-8'} p-7 ${gapClass}`}>
            {isRightRail && headerBlock}
            {mainSections.map((k) => renderSection(k))}
          </main>

          {isRightRail && (
            <aside className="col-span-4 p-6 space-y-4 bg-slate-50 border-l border-slate-200">
              {sideSections.map((k) => renderSection(k))}
            </aside>
          )}
        </div>
      ) : (
        <div className={`${padClass} ${gapClass}`}>
          {!isBanner && headerBlock}
          {template.layout === 'grid-executive' ? (
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-8 space-y-4">{mainSections.map((k) => renderSection(k))}</div>
              <div className="col-span-4 space-y-4">{sideSections.map((k) => renderSection(k))}</div>
            </div>
          ) : (
            sectionOrder.map((k) => renderSection(k))
          )}
        </div>
      )}
    </div>
  );
}
