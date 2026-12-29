import type { ResumeData, ResumeSectionKey, ResumeStyle } from './types.ts';

export const DEFAULT_SECTION_ORDER: ResumeSectionKey[] = [
  'summary',
  'experience',
  'projects',
  'education',
  'technicalSkills',
  'softSkills',
  'certifications',
  'achievements',
  'internships',
  'publications',
  'languages',
  'volunteer',
  'objective',
  'customSections',
];

export const SECTION_LABELS: Record<ResumeSectionKey, string> = {
  summary: 'Professional Summary',
  objective: 'Career Objective',
  experience: 'Work Experience',
  internships: 'Internships',
  education: 'Education',
  projects: 'Projects',
  technicalSkills: 'Technical Skills',
  softSkills: 'Soft Skills',
  certifications: 'Certifications',
  achievements: 'Achievements',
  publications: 'Publications',
  languages: 'Languages',
  volunteer: 'Volunteer Work',
  customSections: 'Custom Sections',
};

export const DEFAULT_RESUME_STYLE: ResumeStyle = {
  fontFamily: 'sans',
  accentColor: '#1E293B',
  density: 'balanced',
  pageLayout: 'one-page',
  showDividers: true,
};

export function createEmptyResumeData(overrides?: {
  fullName?: string;
  email?: string;
  headline?: string;
  skills?: string[];
  summary?: string;
  education?: string;
}): ResumeData {
  return {
    personal: {
      fullName: overrides?.fullName ?? '',
      headline: overrides?.headline ?? '',
      email: overrides?.email ?? '',
      phone: '',
      location: '',
      website: '',
      linkedin: '',
      github: '',
    },
    summary: overrides?.summary ?? '',
    objective: '',
    experience: [],
    internships: [],
    education: overrides?.education
      ? [
          {
            id: crypto.randomUUID(),
            degree: overrides.education,
            school: '',
            location: '',
            startDate: '',
            endDate: '',
            gpa: '',
            highlights: '',
          },
        ]
      : [],
    projects: [],
    technicalSkills: overrides?.skills ?? [],
    softSkills: [],
    certifications: [],
    achievements: [],
    publications: [],
    languages: [],
    volunteer: [],
    customSections: [],
  };
}
