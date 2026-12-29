import type { ResumeTemplate, TemplateLayoutId } from './types.ts';

export const TEMPLATE_CATEGORIES = [
  'ATS-Friendly',
  'Modern',
  'Minimalist',
  'Professional',
  'Software Developer',
  'AI/ML Engineer',
  'Data Scientist',
  'Cybersecurity',
  'Web Developer',
  'Designer',
  'Business',
  'Management',
  'Executive',
  'Fresher',
  'Student',
  'Internship',
  'Academic',
  'Research',
  'Healthcare',
  'Finance',
  'Marketing',
  'Creative',
  'Operations',
] as const;

export const TEMPLATE_COLOR_PALETTES = [
  { name: 'Slate Navy', primary: '#1E293B', secondary: '#475569' },
  { name: 'Royal Indigo', primary: '#3730A3', secondary: '#6366F1' },
  { name: 'Ocean Blue', primary: '#0369A1', secondary: '#0EA5E9' },
  { name: 'Forest Teal', primary: '#0F766E', secondary: '#14B8A6' },
  { name: 'Burgundy Wine', primary: '#881337', secondary: '#BE123C' },
  { name: 'Graphite Bronze', primary: '#292524', secondary: '#92400E' },
] as const;

const LAYOUTS: {
  id: TemplateLayoutId;
  label: string;
  atsBase: number;
  headerAlign: 'left' | 'center' | 'split';
  dividerStyle: 'line' | 'double' | 'dotted' | 'none' | 'filled-heading';
  bulletStyle: 'disc' | 'square' | 'dash';
}[] = [
  { id: 'compact-ats', label: 'ATS Single Column', atsBase: 98, headerAlign: 'left', dividerStyle: 'line', bulletStyle: 'disc' },
  { id: 'single-classic', label: 'Classic Linear', atsBase: 97, headerAlign: 'left', dividerStyle: 'double', bulletStyle: 'disc' },
  { id: 'single-centered', label: 'Centered Editorial', atsBase: 95, headerAlign: 'center', dividerStyle: 'line', bulletStyle: 'dash' },
  { id: 'minimal-hairline', label: 'Swiss Hairline', atsBase: 96, headerAlign: 'split', dividerStyle: 'line', bulletStyle: 'dash' },
  { id: 'sidebar-left-tint', label: 'Tinted Left Rail', atsBase: 91, headerAlign: 'left', dividerStyle: 'line', bulletStyle: 'square' },
  { id: 'sidebar-left-dark', label: 'Executive Dark Rail', atsBase: 89, headerAlign: 'left', dividerStyle: 'none', bulletStyle: 'square' },
  { id: 'sidebar-right-clean', label: 'Right Index Rail', atsBase: 90, headerAlign: 'left', dividerStyle: 'dotted', bulletStyle: 'disc' },
  { id: 'split-banner-top', label: 'Horizon Header', atsBase: 92, headerAlign: 'split', dividerStyle: 'filled-heading', bulletStyle: 'disc' },
  { id: 'grid-executive', label: 'Boardroom Grid', atsBase: 93, headerAlign: 'split', dividerStyle: 'double', bulletStyle: 'square' },
  { id: 'timeline-modern', label: 'Chronological Track', atsBase: 92, headerAlign: 'left', dividerStyle: 'line', bulletStyle: 'disc' },
  { id: 'editorial-serif', label: 'Journal Monograph', atsBase: 94, headerAlign: 'center', dividerStyle: 'double', bulletStyle: 'dash' },
  { id: 'two-col-header-card', label: 'Structured Folio', atsBase: 93, headerAlign: 'split', dividerStyle: 'filled-heading', bulletStyle: 'square' },
];

const ARCHETYPES: {
  prefix: string;
  font: 'sans' | 'serif' | 'editorial' | 'mono';
  density: 'compact' | 'balanced' | 'relaxed';
  level: 'Entry' | 'Mid' | 'Senior' | 'Executive' | 'All';
  industry: string;
  catIndex: number;
  summary: string;
}[] = [
  { prefix: 'Apex', font: 'sans', density: 'balanced', level: 'Senior', industry: 'Technology', catIndex: 0, summary: 'High-clarity linear hierarchy tuned for enterprise parsing.' },
  { prefix: 'Meridian', font: 'sans', density: 'compact', level: 'Mid', industry: 'Software', catIndex: 4, summary: 'Dense engineering format emphasizing systems scope and shipped output.' },
  { prefix: 'Atelier', font: 'editorial', density: 'relaxed', level: 'Senior', industry: 'Design', catIndex: 9, summary: 'Airy editorial proportions crafted for product and brand portfolios.' },
  { prefix: 'Tensor', font: 'mono', density: 'compact', level: 'Senior', industry: 'AI & Data', catIndex: 5, summary: 'Precision monospace labels with structured metric alignment.' },
  { prefix: 'Ledger', font: 'serif', density: 'balanced', level: 'Executive', industry: 'Finance', catIndex: 19, summary: 'Classic serif authority built for advisory and corporate finance.' },
  { prefix: 'Vanguard', font: 'sans', density: 'balanced', level: 'Executive', industry: 'Leadership', catIndex: 12, summary: 'Board-ready hierarchy leading with measurable business stewardship.' },
  { prefix: 'Scholar', font: 'serif', density: 'relaxed', level: 'Entry', industry: 'Academia', catIndex: 16, summary: 'Structured academic CV flow suited for publications and fellowships.' },
  { prefix: 'Pulse', font: 'sans', density: 'balanced', level: 'Mid', industry: 'Healthcare', catIndex: 18, summary: 'Clean scannable layout tailored for clinical and biotech roles.' },
  { prefix: 'Canvas', font: 'editorial', density: 'balanced', level: 'Mid', industry: 'Marketing', catIndex: 20, summary: 'Balanced campaign storytelling with refined visual pacing.' },
  { prefix: 'Bastion', font: 'mono', density: 'compact', level: 'Senior', industry: 'Security', catIndex: 7, summary: 'Structured technical matrix ideal for security and infrastructure.' },
  { prefix: 'Launchpad', font: 'sans', density: 'relaxed', level: 'Entry', industry: 'Early Career', catIndex: 13, summary: 'Highlights projects, coursework, and internships cleanly.' },
  { prefix: 'Vector', font: 'sans', density: 'compact', level: 'Mid', industry: 'Data Science', catIndex: 6, summary: 'Data-first composition with crisp separation of modeling and tooling.' },
  { prefix: 'Monolith', font: 'sans', density: 'balanced', level: 'All', industry: 'Operations', catIndex: 22, summary: 'Minimal architectural structure designed for cross-functional operators.' },
  { prefix: 'Chronicle', font: 'serif', density: 'balanced', level: 'Mid', industry: 'Research', catIndex: 17, summary: 'Measured serif prose and clear chronological section anchors.' },
  { prefix: 'Kinetix', font: 'sans', density: 'compact', level: 'Entry', industry: 'Web Engineering', catIndex: 8, summary: 'Modern web developer blueprint with tight project scannability.' },
];

const SUFFIXES = ['Pro', 'Lite', 'Edition', 'Standard', 'Core', 'Prime', 'Studio', 'Classic', 'Select', 'Refined', 'Index', 'Focus'];

// Generates 12 * 15 * 6 = 1,080 distinct, reproducible templates.
let cachedTemplates: ResumeTemplate[] | null = null;

export function getAllTemplates(): ResumeTemplate[] {
  if (cachedTemplates) return cachedTemplates;
  const list: ResumeTemplate[] = [];
  let counter = 1;

  for (let lIdx = 0; lIdx < LAYOUTS.length; lIdx++) {
    const layout = LAYOUTS[lIdx];
    for (let aIdx = 0; aIdx < ARCHETYPES.length; aIdx++) {
      const arch = ARCHETYPES[aIdx];
      for (let cIdx = 0; cIdx < TEMPLATE_COLOR_PALETTES.length; cIdx++) {
        const palette = TEMPLATE_COLOR_PALETTES[cIdx];
        const category =
          counter % 5 === 0
            ? TEMPLATE_CATEGORIES[(lIdx * 3 + aIdx + cIdx) % TEMPLATE_CATEGORIES.length]
            : TEMPLATE_CATEGORIES[arch.catIndex];

        const id = `tpl-${String(counter).padStart(4, '0')}`;
        const name = `${arch.prefix} ${layout.label.split(' ')[0]} ${SUFFIXES[(lIdx + aIdx + cIdx) % SUFFIXES.length]}`;
        const densityAdjust = arch.density === 'compact' ? 1 : arch.density === 'relaxed' ? -1 : 0;
        const atsScore = Math.min(99, Math.max(85, layout.atsBase + densityAdjust));
        const popularity = ((counter * 73) % 950) + 50;
        const isNew = counter % 11 === 0 || counter <= 18;
        const tier: 'Free' | 'Premium' = counter % 3 === 0 ? 'Premium' : 'Free';

        list.push({
          id,
          name,
          category,
          industry: arch.industry,
          experienceLevel: arch.level,
          tier,
          layout: layout.id,
          fontFamily: arch.font,
          accentColor: palette.primary,
          accentSecondary: palette.secondary,
          colorName: palette.name,
          headerAlign: layout.headerAlign,
          dividerStyle: layout.dividerStyle,
          bulletStyle: layout.bulletStyle,
          density: arch.density,
          atsScore,
          popularity,
          isNew,
          description: `${arch.summary} Built with the ${layout.label} structure in ${palette.name}.`,
        });

        counter += 1;
      }
    }
  }

  cachedTemplates = list;
  return cachedTemplates;
}

export const TOTAL_TEMPLATES_COUNT = 1080;

export function getTemplateById(id: string): ResumeTemplate {
  const all = getAllTemplates();
  return all.find((t) => t.id === id) ?? all[0];
}
