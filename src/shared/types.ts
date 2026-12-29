export type CareerStage =
  | 'Student'
  | 'Fresher'
  | 'Intern'
  | 'Experienced professional'
  | 'Career switcher'
  | 'Freelancer'
  | 'Executive';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  photoUrl: string;
  role: 'user' | 'admin' | string;
  careerStage: string;
  education: string;
  experienceYears: string;
  targetJobTitle: string;
  industry: string;
  skills: string[];
  careerGoals: string;
  designPreference: string;
  onboardingCompleted: boolean;
  emailVerified?: boolean;
  emailVerifiedAt?: string | null;
  hasPassword?: boolean;
  isActive: boolean;
  notificationPrefs: {
    saves: boolean;
    ai: boolean;
    ats: boolean;
    reminders: boolean;
  };
  createdAt?: string;
}

export interface ResumePersonal {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
}

export interface ResumeExperience {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  bullets: string[];
}

export interface ResumeEducation {
  id: string;
  degree: string;
  school: string;
  location: string;
  startDate: string;
  endDate: string;
  gpa: string;
  highlights: string;
}

export interface ResumeProject {
  id: string;
  name: string;
  role: string;
  link: string;
  tech: string;
  description: string;
  bullets: string[];
}

export interface ResumeCertification {
  id: string;
  name: string;
  issuer: string;
  date: string;
  credentialId: string;
}

export interface ResumeCustomSection {
  id: string;
  title: string;
  items: string[];
}

export interface ResumeData {
  personal: ResumePersonal;
  summary: string;
  objective: string;
  experience: ResumeExperience[];
  internships: ResumeExperience[];
  education: ResumeEducation[];
  projects: ResumeProject[];
  technicalSkills: string[];
  softSkills: string[];
  certifications: ResumeCertification[];
  achievements: string[];
  publications: string[];
  languages: string[];
  volunteer: string[];
  customSections: ResumeCustomSection[];
}

export interface ResumeStyle {
  fontFamily: 'sans' | 'serif' | 'editorial' | 'mono';
  accentColor: string;
  density: 'compact' | 'balanced' | 'relaxed';
  pageLayout: 'one-page' | 'multi-page';
  showDividers: boolean;
}

export type ResumeSectionKey =
  | 'summary'
  | 'objective'
  | 'experience'
  | 'internships'
  | 'education'
  | 'projects'
  | 'technicalSkills'
  | 'softSkills'
  | 'certifications'
  | 'achievements'
  | 'publications'
  | 'languages'
  | 'volunteer'
  | 'customSections';

export interface ResumeRecord {
  id: string;
  title: string;
  templateId: string;
  data: ResumeData;
  style: ResumeStyle;
  sectionOrder: ResumeSectionKey[];
  atsScore: number | null;
  isPublic: boolean;
  shareSlug: string | null;
  downloads: number;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeVersionRecord {
  id: string;
  resumeId: string;
  versionLabel: string;
  templateId: string;
  data: ResumeData;
  style: ResumeStyle;
  sectionOrder: ResumeSectionKey[];
  createdAt: string;
}

export type TemplateLayoutId =
  | 'single-classic'
  | 'single-centered'
  | 'sidebar-left-dark'
  | 'sidebar-left-tint'
  | 'sidebar-right-clean'
  | 'split-banner-top'
  | 'grid-executive'
  | 'timeline-modern'
  | 'compact-ats'
  | 'editorial-serif'
  | 'minimal-hairline'
  | 'two-col-header-card';

export interface ResumeTemplate {
  id: string;
  name: string;
  category: string;
  industry: string;
  experienceLevel: 'Entry' | 'Mid' | 'Senior' | 'Executive' | 'All';
  tier: 'Free' | 'Premium';
  layout: TemplateLayoutId;
  fontFamily: 'sans' | 'serif' | 'editorial' | 'mono';
  accentColor: string;
  accentSecondary: string;
  colorName: string;
  headerAlign: 'left' | 'center' | 'split';
  dividerStyle: 'line' | 'double' | 'dotted' | 'none' | 'filled-heading';
  bulletStyle: 'disc' | 'square' | 'dash';
  density: 'compact' | 'balanced' | 'relaxed';
  atsScore: number;
  popularity: number;
  isNew: boolean;
  description: string;
}

export interface AtsCategoryScore {
  name: string;
  score: number;
  notes: string;
}

export interface AtsIssue {
  severity: 'high' | 'medium' | 'low';
  section: string;
  issue: string;
  fix: string;
}

export interface AtsReport {
  overallScore: number;
  categories: AtsCategoryScore[];
  missingKeywords: string[];
  formattingIssues: AtsIssue[];
  recommendations: string[];
  checklist: { item: string; done: boolean }[];
  disclaimer: string;
}

export interface AtsAnalysisRecord {
  id: string;
  resumeId: string | null;
  resumeTitle: string;
  overallScore: number;
  report: AtsReport;
  createdAt: string;
}

export interface JobMatchResult {
  matchPercentage: number;
  extractedTitle: string;
  requiredSkills: string[];
  preferredSkills: string[];
  experienceRequirement: string;
  matchingSkills: string[];
  missingSkills: string[];
  keywordGaps: string[];
  experienceGap: string;
  tailoredSummary: string;
  recommendations: string[];
  disclaimer: string;
}

export interface JobMatchRecord {
  id: string;
  resumeId: string | null;
  jobTitle: string;
  company: string;
  jobDescription: string;
  matchScore: number;
  result: JobMatchResult;
  createdAt: string;
}

export interface CoverLetterRecord {
  id: string;
  resumeId: string | null;
  title: string;
  company: string;
  jobTitle: string;
  style: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface PortfolioContent {
  displayName: string;
  headline: string;
  bio: string;
  email: string;
  location: string;
  website: string;
  github: string;
  linkedin: string;
  skills: string[];
  achievements: string[];
  experience: { role: string; company: string; period: string; summary: string }[];
  education: { degree: string; school: string; period: string }[];
  projects: { id: string; title: string; tech: string; description: string; link: string }[];
}

export interface PortfolioRecord {
  id: string;
  slug: string;
  theme: 'editorial' | 'midnight' | 'minimal';
  isPublic: boolean;
  content: PortfolioContent;
  updatedAt: string;
}

export type ApplicationStatus =
  | 'Interested'
  | 'Applied'
  | 'Screening'
  | 'Interview'
  | 'Offer'
  | 'Rejected'
  | 'Accepted';

export interface JobApplicationRecord {
  id: string;
  company: string;
  jobTitle: string;
  status: ApplicationStatus;
  appliedDate: string;
  interviewDate: string;
  reminderDate: string;
  salaryRange: string;
  jobDescription: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CareerPlanContent {
  roadmap: { phase: string; timeframe: string; goals: string[]; milestones: string[] }[];
  skillGaps: { skill: string; priority: 'High' | 'Medium' | 'Low'; reason: string }[];
  suggestedRoles: string[];
  learningRecommendations: string[];
  projectIdeas: string[];
  certifications: string[];
  hrQuestions: string[];
  technicalQuestions: string[];
}

export interface CareerPlanRecord {
  id: string;
  targetRole: string;
  plan: CareerPlanContent;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  title: string;
  message: string;
  category: string;
  isRead: boolean;
  createdAt: string;
}

export interface AdminOverview {
  stats: {
    totalUsers: number;
    activeUsers: number;
    totalResumes: number;
    totalAnalyses: number;
    totalApplications: number;
    totalAiCalls: number;
    totalTemplates: number;
  };
  users: {
    id: number;
    email: string;
    fullName: string;
    role: string;
    isActive: boolean;
    careerStage: string;
    createdAt: string;
  }[];
  recentLogs: {
    id: number;
    action: string;
    target: string;
    createdAt: string;
  }[];
  aiUsageByFeature: { feature: string; count: number }[];
}

export type AppRoute =
  | 'dashboard'
  | 'resumes'
  | 'editor'
  | 'templates'
  | 'ats'
  | 'matcher'
  | 'cover-letters'
  | 'career'
  | 'portfolio'
  | 'tracker'
  | 'notifications'
  | 'admin'
  | 'settings';
