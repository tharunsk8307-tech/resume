import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  passwordHash: text('password_hash'),
  fullName: text('full_name').notNull().default(''),
  photoUrl: text('photo_url').notNull().default(''),
  role: text('role').notNull().default('user'),
  careerStage: text('career_stage').notNull().default(''),
  education: text('education').notNull().default(''),
  experienceYears: text('experience_years').notNull().default(''),
  targetJobTitle: text('target_job_title').notNull().default(''),
  industry: text('industry').notNull().default(''),
  skills: jsonb('skills').$type<string[]>().notNull().default([]),
  careerGoals: text('career_goals').notNull().default(''),
  designPreference: text('design_preference').notNull().default('modern'),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  emailVerified: boolean('email_verified').notNull().default(false),
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  isActive: boolean('is_active').notNull().default(true),
  notificationPrefs: jsonb('notification_prefs')
    .$type<{ saves: boolean; ai: boolean; ats: boolean; reminders: boolean }>()
    .notNull()
    .default({ saves: true, ai: true, ats: true, reminders: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const resumes = pgTable('resumes', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  templateId: text('template_id').notNull().default('tpl-0001'),
  data: jsonb('data').notNull(),
  style: jsonb('style').notNull(),
  sectionOrder: jsonb('section_order').$type<string[]>().notNull().default([]),
  atsScore: integer('ats_score'),
  isPublic: boolean('is_public').notNull().default(false),
  shareSlug: text('share_slug').unique(),
  downloads: integer('downloads').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const resumeVersions = pgTable('resume_versions', {
  id: text('id').primaryKey(),
  resumeId: text('resume_id')
    .references(() => resumes.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  versionLabel: text('version_label').notNull(),
  templateId: text('template_id').notNull(),
  data: jsonb('data').notNull(),
  style: jsonb('style').notNull(),
  sectionOrder: jsonb('section_order').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const templateFavorites = pgTable(
  'template_favorites',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    templateId: text('template_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('user_template_unique').on(table.userId, table.templateId)],
);

export const atsAnalyses = pgTable('ats_analyses', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  resumeId: text('resume_id').references(() => resumes.id, { onDelete: 'set null' }),
  resumeTitle: text('resume_title').notNull(),
  overallScore: integer('overall_score').notNull(),
  report: jsonb('report').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const jobMatches = pgTable('job_matches', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  resumeId: text('resume_id').references(() => resumes.id, { onDelete: 'set null' }),
  jobTitle: text('job_title').notNull(),
  company: text('company').notNull().default(''),
  jobDescription: text('job_description').notNull(),
  matchScore: integer('match_score').notNull(),
  result: jsonb('result').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const coverLetters = pgTable('cover_letters', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  resumeId: text('resume_id').references(() => resumes.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  company: text('company').notNull(),
  jobTitle: text('job_title').notNull(),
  style: text('style').notNull().default('executive'),
  content: text('content').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const portfolios = pgTable('portfolios', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  slug: text('slug').notNull().unique(),
  theme: text('theme').notNull().default('editorial'),
  isPublic: boolean('is_public').notNull().default(false),
  content: jsonb('content').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const jobApplications = pgTable('job_applications', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  company: text('company').notNull(),
  jobTitle: text('job_title').notNull(),
  status: text('status').notNull().default('Applied'),
  appliedDate: text('applied_date').notNull(),
  interviewDate: text('interview_date').notNull().default(''),
  reminderDate: text('reminder_date').notNull().default(''),
  salaryRange: text('salary_range').notNull().default(''),
  jobDescription: text('job_description').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const careerPlans = pgTable('career_plans', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  targetRole: text('target_role').notNull(),
  plan: jsonb('plan').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  category: text('category').notNull().default('system'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const aiUsageLogs = pgTable('ai_usage_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  feature: text('feature').notNull(),
  model: text('model').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  target: text('target').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const authTokens = pgTable('auth_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(), // 'verify_email' | 'reset_password'
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
