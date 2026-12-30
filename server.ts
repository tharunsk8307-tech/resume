import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  consumeAuthToken,
  createApplication,
  createAuthToken,
  createCoverLetter,
  createLocalUser,
  createResume,
  createResumeVersion,
  deleteApplication,
  deleteCoverLetter,
  deleteResume,
  getAdminOverview,
  getOrCreateUser,
  getPortfolio,
  getPublicPortfolioBySlug,
  getPublicResumeBySlug,
  getResumeById,
  getUserByEmail,
  getUserById,
  listApplications,
  listAtsAnalyses,
  listCareerPlans,
  listCoverLetters,
  listFavoriteTemplates,
  listJobMatches,
  listNotifications,
  listResumes,
  listResumeVersions,
  logAiUsage,
  markNotificationRead,
  markUserEmailVerified,
  pushNotification,
  saveAtsAnalysis,
  saveCareerPlan,
  saveJobMatch,
  toggleFavoriteTemplate,
  toggleUserActive,
  updateApplication,
  updateCoverLetter,
  updateResume,
  updateUserPasswordHash,
  updateUserProfile,
  upsertPortfolio,
} from './src/db/repository.ts';
import { GEMINI_MODEL, generateJson, generateText } from './src/lib/gemini.ts';
import {
  checkAuthRateLimit,
  generateOneTimeToken,
  hashOneTimeToken,
  hashPassword,
  signSessionToken,
  verifyPassword,
} from './src/lib/localAuth.ts';
import {
  isEmailDeliveryConfigured,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from './src/lib/mailer.ts';
import {
  extractResumeFileText,
  MAX_RESUME_FILE_BYTES,
} from './src/lib/resumeFileParser.ts';
import { getAllTemplates, TOTAL_TEMPLATES_COUNT } from './src/shared/templates.ts';
import { DEFAULT_RESUME_STYLE, DEFAULT_SECTION_ORDER } from './src/shared/sampleResume.ts';
import type { ResumeData, ResumeSectionKey, ResumeStyle } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_FILE_BYTES },
});

function getAppBaseUrl(req: express.Request): string {
  const configured = process.env['APP_URL']?.trim();
  if (configured && /^https?:\/\//.test(configured)) {
    return configured.replace(/\/$/, '');
  }
  const proto = String(req.headers['x-forwarded-proto'] ?? req.protocol ?? 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] ?? req.get('host') ?? `localhost:${PORT}`).split(',')[0].trim();
  return `${proto}://${host}`;
}

const app = express();
app.use(express.json({ limit: '4mb' }));

function getCliArg(flag: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === flag && args[i + 1]) return args[i + 1];
    if (arg.startsWith(`${flag}=`)) return arg.slice(flag.length + 1);
  }
  return undefined;
}

const PORT = Number(getCliArg('--port') ?? process.env['PORT'] ?? 3000);
const HOST = getCliArg('--host') ?? '0.0.0.0';

async function resolveCurrentUser(req: AuthRequest) {
  const token = req.user!;
  const user = await getOrCreateUser(
    token.uid,
    token.email ?? '',
    typeof token.name === 'string' ? token.name : '',
    typeof token.picture === 'string' ? token.picture : '',
  );
  if (!user.isActive) {
    const err = new Error('This account has been deactivated by an administrator.') as Error & { status?: number };
    err.status = 403;
    throw err;
  }
  return user;
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'profile'
  );
}

// ---------- Server-Side Email/Password Authentication ----------
const registerBodySchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(180),
  password: z.string().min(8).max(128),
});

const loginBodySchema = z.object({
  email: z.string().trim().email().max(180),
  password: z.string().min(1).max(128),
});

app.get('/api/auth/config', (_req, res) => {
  res.json({ emailDeliveryConfigured: isEmailDeliveryConfigured() });
});

app.get('/.well-known/assetlinks.json', (_req, res) => {
  const fingerprints = (process.env['ANDROID_SHA256_FINGERPRINTS'] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  res.json([
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: 'studio.ai.skillvex',
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ]);
});

app.post('/api/auth/mobile-oauth/create-code', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    if (!checkAuthRateLimit(`mobcode:${req.ip}:${user.id}`)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a moment.' });
      return;
    }
    const { rawToken, tokenHash } = generateOneTimeToken();
    const expiresAt = new Date(Date.now() + 2 * 60 * 1000); // 2-minute single-use code
    await createAuthToken(user.id, 'mobile_oauth', tokenHash, expiresAt);
    const baseUrl = getAppBaseUrl(req);
    res.json({
      code: rawToken,
      redirectUrl: `${baseUrl}/auth/mobile-callback?code=${encodeURIComponent(rawToken)}`,
      fallbackUrl: `skillvex://auth-callback?code=${encodeURIComponent(rawToken)}`,
    });
  } catch (error) {
    console.error('Create mobile OAuth code error:', error);
    const status = (error as { status?: number })?.status ?? 500;
    res.status(status).json({ error: error instanceof Error ? error.message : 'Unable to start mobile sign-in.' });
  }
});

app.post('/api/auth/mobile-oauth/exchange', async (req, res) => {
  try {
    const code = String(req.body?.code ?? '').trim();
    if (!code || code.length < 16) {
      res.status(400).json({ error: 'Invalid or missing sign-in code.' });
      return;
    }
    if (!checkAuthRateLimit(`mobex:${req.ip}`)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a moment.' });
      return;
    }
    const consumed = await consumeAuthToken(hashOneTimeToken(code), 'mobile_oauth');
    if (!consumed) {
      res.status(401).json({ error: 'This sign-in code is invalid or has expired. Please try again.' });
      return;
    }
    const row = await getUserById(consumed.userId);
    if (!row || !row.isActive) {
      res.status(403).json({ error: 'This account is unavailable or deactivated.' });
      return;
    }
    const token = signSessionToken({
      uid: row.uid,
      email: row.email,
      name: row.fullName,
    });
    const { passwordHash: _ph, ...safeUser } = row;
    res.json({ token, user: { ...safeUser, hasPassword: Boolean(_ph) } });
  } catch (error) {
    console.error('Exchange mobile OAuth code error:', error);
    res.status(500).json({ error: 'Unable to complete mobile sign-in right now.' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const parsed = registerBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a valid name, email address, and password (8+ characters).' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const rateKey = `reg:${req.ip}:${email}`;
    if (!checkAuthRateLimit(rateKey)) {
      res.status(429).json({ error: 'Too many registration attempts. Please try again shortly.' });
      return;
    }
    const existing = await getUserByEmail(email);
    if (existing) {
      res.status(409).json({
        error: existing.passwordHash
          ? 'An account with this email already exists. Please sign in instead.'
          : 'This email is already linked to Google Sign-In. Click Continue with Google above.',
      });
      return;
    }
    const passwordHash = hashPassword(parsed.data.password);
    const user = await createLocalUser(email, parsed.data.fullName, passwordHash);

    // Issue a 24-hour email verification token (SHA-256 hash stored only).
    const { rawToken, tokenHash } = generateOneTimeToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await createAuthToken(user.id, 'verify_email', tokenHash, expiresAt);

    let verificationEmailSent = false;
    const emailDeliveryConfigured = isEmailDeliveryConfigured();
    if (emailDeliveryConfigured) {
      try {
        const verifyUrl = `${getAppBaseUrl(req)}/?verifyToken=${encodeURIComponent(rawToken)}`;
        const delivery = await sendVerificationEmail(user.email, user.fullName, verifyUrl);
        verificationEmailSent = delivery.sent;
      } catch (mailErr) {
        console.error('Verification email delivery failed:', mailErr);
      }
    }

    const token = signSessionToken({ uid: user.uid, email: user.email, name: user.fullName });
    res.status(201).json({ token, user, verificationEmailSent, emailDeliveryConfigured });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Unable to create account. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const parsed = loginBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid email address and password.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const rateKey = `login:${req.ip}:${email}`;
    if (!checkAuthRateLimit(rateKey)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes and try again.' });
      return;
    }
    const account = await getUserByEmail(email);
    if (!account) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!account.passwordHash) {
      res.status(401).json({ error: 'This account uses Google Sign-In. Please click Continue with Google.' });
      return;
    }
    if (!verifyPassword(parsed.data.password, account.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!account.isActive) {
      res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
      return;
    }
    const token = signSessionToken({ uid: account.uid, email: account.email, name: account.fullName });
    const { passwordHash: _omitted, ...safeUser } = account;
    res.json({ token, user: { ...safeUser, hasPassword: true } });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Unable to sign in. Please try again.' });
  }
});

app.post('/api/auth/resend-verification', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    if (user.emailVerified) {
      res.json({ alreadyVerified: true, message: 'Your email address is already verified.' });
      return;
    }
    if (!checkAuthRateLimit(`verify:${req.ip}:${user.email}`)) {
      res.status(429).json({ error: 'Too many verification requests. Please wait a few minutes.' });
      return;
    }
    const emailDeliveryConfigured = isEmailDeliveryConfigured();
    if (!emailDeliveryConfigured) {
      res.json({
        sent: false,
        emailDeliveryConfigured: false,
        message:
          'Outbound email delivery is not configured yet. Add RESEND_API_KEY or SMTP settings in Secrets to send verification links.',
      });
      return;
    }
    const { rawToken, tokenHash } = generateOneTimeToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await createAuthToken(user.id, 'verify_email', tokenHash, expiresAt);
    const verifyUrl = `${getAppBaseUrl(req)}/?verifyToken=${encodeURIComponent(rawToken)}`;
    await sendVerificationEmail(user.email, user.fullName, verifyUrl);
    res.json({
      sent: true,
      emailDeliveryConfigured: true,
      message: `Verification link sent to ${user.email}. Check your inbox and spam folder.`,
    });
  } catch (error) {
    console.error('Resend verification error:', error);
    res.status(500).json({ error: 'Unable to send verification email right now.' });
  }
});

app.post('/api/auth/verify-email', async (req, res) => {
  try {
    const rawToken = String(req.body?.token ?? '').trim();
    if (!rawToken || rawToken.length < 16) {
      res.status(400).json({ error: 'Invalid or missing verification token.' });
      return;
    }
    if (!checkAuthRateLimit(`verify-confirm:${req.ip}`)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }
    const tokenHash = hashOneTimeToken(rawToken);
    const consumed = await consumeAuthToken(tokenHash, 'verify_email');
    if (!consumed) {
      res.status(400).json({ error: 'This verification link is invalid or has expired.' });
      return;
    }
    const updated = await markUserEmailVerified(consumed.userId);
    res.json({ verified: true, user: updated, message: 'Email verified successfully.' });
  } catch (error) {
    console.error('Verify email error:', error);
    res.status(500).json({ error: 'Unable to verify email right now.' });
  }
});

app.post('/api/auth/forgot', async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    const rateKey = `forgot:${req.ip}:${email}`;
    if (!checkAuthRateLimit(rateKey)) {
      res.status(429).json({ error: 'Too many requests. Please wait a few minutes.' });
      return;
    }
    const emailDeliveryConfigured = isEmailDeliveryConfigured();
    if (!emailDeliveryConfigured) {
      res.json({
        sent: false,
        emailDeliveryConfigured: false,
        message:
          'Outbound email delivery is not configured yet. Add RESEND_API_KEY or SMTP settings in Secrets to send reset emails, or sign in with Google / change your password in Settings once signed in.',
      });
      return;
    }
    // Always return a neutral message regardless of whether the account exists.
    const account = await getUserByEmail(email);
    if (account && account.passwordHash && account.isActive) {
      const { rawToken, tokenHash } = generateOneTimeToken();
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await createAuthToken(account.id, 'reset_password', tokenHash, expiresAt);
      const resetUrl = `${getAppBaseUrl(req)}/?resetToken=${encodeURIComponent(rawToken)}`;
      await sendPasswordResetEmail(account.email, account.fullName, resetUrl).catch((err) => {
        console.error('Password reset email error:', err);
      });
    }
    res.json({
      sent: true,
      emailDeliveryConfigured: true,
      message: 'If an email/password account matches that address, a reset link has been sent (valid for 60 minutes).',
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Unable to process reset request right now.' });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const rawToken = String(req.body?.token ?? '').trim();
    const newPassword = String(req.body?.newPassword ?? '');
    if (!rawToken || rawToken.length < 16) {
      res.status(400).json({ error: 'Invalid or missing password reset token.' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }
    if (!checkAuthRateLimit(`reset:${req.ip}`)) {
      res.status(429).json({ error: 'Too many reset attempts. Please wait a few minutes.' });
      return;
    }
    const tokenHash = hashOneTimeToken(rawToken);
    const consumed = await consumeAuthToken(tokenHash, 'reset_password');
    if (!consumed) {
      res.status(400).json({ error: 'This password reset link is invalid or has expired.' });
      return;
    }
    const newHash = hashPassword(newPassword);
    await updateUserPasswordHash(consumed.userId, newHash);
    res.json({ ok: true, message: 'Password updated! You can now sign in with your new password.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Unable to reset password right now.' });
  }
});

app.post('/api/auth/change-password', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    if (!checkAuthRateLimit(`changepw:${req.ip}:${user.email}`)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }
    const currentPassword = String(req.body?.currentPassword ?? '');
    const newPassword = String(req.body?.newPassword ?? '');
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }
    const account = await getUserByEmail(user.email);
    if (!account || !account.passwordHash) {
      res.status(400).json({ error: 'Password changes apply only to email/password accounts (your account uses Google Sign-In).' });
      return;
    }
    if (!verifyPassword(currentPassword, account.passwordHash)) {
      res.status(401).json({ error: 'Your current password is incorrect.' });
      return;
    }
    const updatedHash = hashPassword(newPassword);
    await updateUserPasswordHash(account.id, updatedHash);
    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Unable to update password right now.' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  res.json({ ok: true });
});

// ---------- Public Share Routes ----------
app.get('/api/public/resumes/:slug', async (req, res) => {
  try {
    const row = await getPublicResumeBySlug(req.params.slug);
    if (!row) {
      res.status(404).json({ error: 'Shared resume not found or private.' });
      return;
    }
    res.json({ resume: row });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.get('/api/public/portfolios/:slug', async (req, res) => {
  try {
    const row = await getPublicPortfolioBySlug(req.params.slug);
    if (!row) {
      res.status(404).json({ error: 'Public portfolio not found.' });
      return;
    }
    res.json({ portfolio: row });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

// ---------- Template Marketplace (Paginated 1,080+ templates) ----------
app.get('/api/templates', async (req, res) => {
  const all = getAllTemplates();
  const search = String(req.query.q ?? '').trim().toLowerCase();
  const category = String(req.query.category ?? '').trim();
  const tier = String(req.query.tier ?? '').trim();
  const level = String(req.query.level ?? '').trim();
  const color = String(req.query.color ?? '').trim();
  const sort = String(req.query.sort ?? 'popular').trim();
  const page = Math.max(1, Number(req.query.page ?? 1));
  const pageSize = Math.min(48, Math.max(6, Number(req.query.pageSize ?? 24)));

  let filtered = all;
  if (search) {
    filtered = filtered.filter(
      (t) =>
        t.name.toLowerCase().includes(search) ||
        t.category.toLowerCase().includes(search) ||
        t.industry.toLowerCase().includes(search) ||
        t.description.toLowerCase().includes(search),
    );
  }
  if (category && category !== 'All') filtered = filtered.filter((t) => t.category === category);
  if (tier && tier !== 'All') filtered = filtered.filter((t) => t.tier === tier);
  if (level && level !== 'All') filtered = filtered.filter((t) => t.experienceLevel === level);
  if (color && color !== 'All') filtered = filtered.filter((t) => t.colorName === color);

  if (sort === 'ats') filtered = [...filtered].sort((a, b) => b.atsScore - a.atsScore);
  else if (sort === 'new') filtered = [...filtered].sort((a, b) => Number(b.isNew) - Number(a.isNew));
  else if (sort === 'name') filtered = [...filtered].sort((a, b) => a.name.localeCompare(b.name));
  else filtered = [...filtered].sort((a, b) => b.popularity - a.popularity);

  const total = filtered.length;
  const items = filtered.slice((page - 1) * pageSize, page * pageSize);
  res.json({ items, total, catalogTotal: TOTAL_TEMPLATES_COUNT, page, pageSize });
});

// ---------- User / Profile / Onboarding ----------
app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const favoriteTemplateIds = await listFavoriteTemplates(user.id);
    res.json({ user, favoriteTemplateIds });
  } catch (error) {
    const status = (error as { status?: number })?.status ?? 500;
    res.status(status).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

const profileSchema = z.object({
  fullName: z.string().max(120).optional(),
  careerStage: z.string().max(80).optional(),
  education: z.string().max(200).optional(),
  experienceYears: z.string().max(60).optional(),
  targetJobTitle: z.string().max(120).optional(),
  industry: z.string().max(100).optional(),
  skills: z.array(z.string().max(60)).max(60).optional(),
  careerGoals: z.string().max(1000).optional(),
  designPreference: z.string().max(60).optional(),
  onboardingCompleted: z.boolean().optional(),
  notificationPrefs: z
    .object({
      saves: z.boolean(),
      ai: z.boolean(),
      ats: z.boolean(),
      reminders: z.boolean(),
    })
    .optional(),
});

app.put('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile payload.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    const updated = await updateUserProfile(user.id, parsed.data);
    res.json({ user: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

// ---------- Favorites ----------
app.post('/api/templates/:id/favorite', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const favorited = await toggleFavoriteTemplate(user.id, req.params.id);
    const favoriteTemplateIds = await listFavoriteTemplates(user.id);
    res.json({ favorited, favoriteTemplateIds });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

// ---------- Resumes CRUD & Versions ----------
app.get('/api/resumes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const rows = await listResumes(user.id);
    res.json({ resumes: rows });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.post('/api/resumes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const title = String(req.body?.title ?? 'Untitled Resume').slice(0, 140);
    const templateId = String(req.body?.templateId ?? 'tpl-0001').slice(0, 40);
    const data = req.body?.data as ResumeData;
    const style = (req.body?.style ?? DEFAULT_RESUME_STYLE) as ResumeStyle;
    const sectionOrder = (req.body?.sectionOrder ?? DEFAULT_SECTION_ORDER) as ResumeSectionKey[];
    const row = await createResume(user.id, {
      id: crypto.randomUUID(),
      title,
      templateId,
      data,
      style,
      sectionOrder,
    });
    await pushNotification(user.id, 'Resume created', `Created "${title}".`, 'resume');
    res.status(201).json({ resume: row });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.get('/api/resumes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const row = await getResumeById(user.id, req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }
    res.json({ resume: row });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.put('/api/resumes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const patch: Parameters<typeof updateResume>[2] = {};
    if (typeof req.body?.title === 'string') patch.title = req.body.title.slice(0, 140);
    if (typeof req.body?.templateId === 'string') patch.templateId = req.body.templateId.slice(0, 40);
    if (req.body?.data) patch.data = req.body.data as ResumeData;
    if (req.body?.style) patch.style = req.body.style as ResumeStyle;
    if (Array.isArray(req.body?.sectionOrder)) patch.sectionOrder = req.body.sectionOrder;
    if (typeof req.body?.isPublic === 'boolean') {
      patch.isPublic = req.body.isPublic;
      if (req.body.isPublic && !req.body.shareSlug) {
        patch.shareSlug = `${slugify(patch.title ?? 'resume')}-${req.params.id.slice(0, 6)}`;
      }
    }
    if (typeof req.body?.shareSlug === 'string') patch.shareSlug = slugify(req.body.shareSlug);
    if (typeof req.body?.downloads === 'number') patch.downloads = req.body.downloads;

    const updated = await updateResume(user.id, req.params.id, patch);
    if (!updated) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }
    res.json({ resume: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.post('/api/resumes/:id/duplicate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const source = await getResumeById(user.id, req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }
    const copy = await createResume(user.id, {
      id: crypto.randomUUID(),
      title: `${source.title} (Copy)`,
      templateId: source.templateId,
      data: source.data as ResumeData,
      style: source.style as ResumeStyle,
      sectionOrder: source.sectionOrder as ResumeSectionKey[],
    });
    res.status(201).json({ resume: copy });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.delete('/api/resumes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const ok = await deleteResume(user.id, req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.get('/api/resumes/:id/versions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const versions = await listResumeVersions(user.id, req.params.id);
    res.json({ versions });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.post('/api/resumes/:id/versions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const label = String(req.body?.label ?? `Snapshot ${new Date().toLocaleTimeString()}`).slice(0, 80);
    const version = await createResumeVersion(user.id, req.params.id, label);
    if (!version) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }
    res.status(201).json({ version });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

// ---------- AI Writing Assistant ----------
app.post('/api/ai/write', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const action = String(req.body?.action ?? 'improve');
    const section = String(req.body?.section ?? 'summary');
    const text = String(req.body?.text ?? '').slice(0, 6000);
    const context = String(req.body?.context ?? '').slice(0, 2000);
    const tone = String(req.body?.tone ?? 'professional').slice(0, 60);

    const prompt = [
      `Action: ${action}`,
      `Section: ${section}`,
      `Desired tone: ${tone}`,
      context ? `User role/context: ${context}` : '',
      text ? `Existing draft:\n${text}` : 'Generate a crisp draft grounded only in the context provided above. Use placeholders like [metric] if exact numbers are not provided.',
      'Return ONLY the improved text without quotes, markdown fences, or preamble.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const result = await generateText({
      prompt,
      systemInstruction:
        'You are an executive resume editor. Never fabricate qualifications, certifications, employers, degrees, or unverified metrics. Preserve factual accuracy strictly.',
      thinkingLevel: 'low',
    });

    await logAiUsage(user.id, `write:${action}`, GEMINI_MODEL);
    await pushNotification(user.id, 'AI writing ready', `Completed "${action}" for ${section}.`, 'ai');
    res.json({ result });
  } catch (error) {
    console.error('AI write error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'AI generation failed.' });
  }
});

// ---------- Resume File Upload Extraction (PDF / DOCX / TXT) ----------
app.post('/api/resumes/extract-file', requireAuth, (req: AuthRequest, res) => {
  resumeUpload.single('file')(req, res, async (uploadErr: unknown) => {
    if (uploadErr) {
      const code = (uploadErr as { code?: string })?.code;
      res.status(400).json({
        error:
          code === 'LIMIT_FILE_SIZE'
            ? 'File exceeds the 5 MB upload limit. Please compress or export a smaller PDF/DOCX.'
            : 'Unable to process uploaded file.',
      });
      return;
    }
    try {
      await resolveCurrentUser(req);
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Select a .pdf, .docx, or .txt resume file to upload.' });
        return;
      }
      const extracted = await extractResumeFileText(file.buffer, file.originalname, file.mimetype);
      res.json(extracted);
    } catch (error) {
      console.error('Resume file extraction error:', error);
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Unable to extract text from file.',
      });
    }
  });
});

// ---------- AI Full Resume Draft / Parse ----------
app.post('/api/ai/parse-resume', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const rawText = String(req.body?.rawText ?? '').trim().slice(0, 18000);
    if (!rawText) {
      res.status(400).json({ error: 'Please paste resume text or profile notes.' });
      return;
    }

    const parsed = await generateJson<{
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
    }>({
      prompt: `Extract structured resume data strictly from this text without inventing any facts, employers, degrees, or metrics:\n\n${rawText}`,
      systemInstruction: 'Return accurate structured JSON representing only information present in the provided text. Leave missing fields empty.',
      schema: {
        type: 'object',
        properties: {
          fullName: { type: 'string' },
          headline: { type: 'string' },
          email: { type: 'string' },
          phone: { type: 'string' },
          location: { type: 'string' },
          website: { type: 'string' },
          linkedin: { type: 'string' },
          github: { type: 'string' },
          summary: { type: 'string' },
          technicalSkills: { type: 'array', items: { type: 'string' } },
          softSkills: { type: 'array', items: { type: 'string' } },
          achievements: { type: 'array', items: { type: 'string' } },
          languages: { type: 'array', items: { type: 'string' } },
          experience: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                role: { type: 'string' },
                company: { type: 'string' },
                location: { type: 'string' },
                startDate: { type: 'string' },
                endDate: { type: 'string' },
                bullets: { type: 'array', items: { type: 'string' } },
              },
              required: ['role', 'company', 'bullets'],
            },
          },
          education: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                degree: { type: 'string' },
                school: { type: 'string' },
                location: { type: 'string' },
                startDate: { type: 'string' },
                endDate: { type: 'string' },
                gpa: { type: 'string' },
              },
              required: ['degree', 'school'],
            },
          },
          projects: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                tech: { type: 'string' },
                description: { type: 'string' },
                bullets: { type: 'array', items: { type: 'string' } },
              },
              required: ['name'],
            },
          },
          certifications: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                issuer: { type: 'string' },
                date: { type: 'string' },
              },
              required: ['name'],
            },
          },
        },
        required: ['fullName', 'summary', 'technicalSkills', 'experience', 'education', 'projects'],
      },
    });

    await logAiUsage(user.id, 'parse-resume', GEMINI_MODEL);
    res.json({ parsed });
  } catch (error) {
    console.error('Parse resume error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Resume parsing failed.' });
  }
});

// ---------- ATS Analyzer ----------
app.get('/api/ats', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const analyses = await listAtsAnalyses(user.id);
    res.json({ analyses });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.post('/api/ats/analyze', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const resumeId = req.body?.resumeId ? String(req.body.resumeId) : null;
    let resumeTitle = String(req.body?.resumeTitle ?? 'Uploaded Resume');
    let resumePayloadText = '';

    if (resumeId) {
      const r = await getResumeById(user.id, resumeId);
      if (!r) {
        res.status(404).json({ error: 'Resume not found.' });
        return;
      }
      resumeTitle = r.title;
      resumePayloadText = JSON.stringify(r.data, null, 2);
    } else {
      resumePayloadText = String(req.body?.rawText ?? '').slice(0, 15000);
    }

    if (!resumePayloadText.trim()) {
      res.status(400).json({ error: 'Select a resume or paste resume text to analyze.' });
      return;
    }

    const report = await generateJson<{
      overallScore: number;
      categories: { name: string; score: number; notes: string }[];
      missingKeywords: string[];
      formattingIssues: { severity: 'high' | 'medium' | 'low'; section: string; issue: string; fix: string }[];
      recommendations: string[];
      checklist: { item: string; done: boolean }[];
      disclaimer: string;
    }>({
      prompt: `Analyze this resume for Applicant Tracking System (ATS) compatibility, readability, section completeness, contact details, dates, bullet impact, and keyword quality.\n\nResume content:\n${resumePayloadText}`,
      systemInstruction:
        'You are an honest ATS analysis auditor. Scores are estimates from 0 to 100 and must reflect real strengths and gaps. Include a clear disclaimer that scores are estimates and do not guarantee employer selection.',
      schema: {
        type: 'object',
        properties: {
          overallScore: { type: 'integer' },
          categories: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                score: { type: 'integer' },
                notes: { type: 'string' },
              },
              required: ['name', 'score', 'notes'],
            },
          },
          missingKeywords: { type: 'array', items: { type: 'string' } },
          formattingIssues: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                severity: { type: 'string' },
                section: { type: 'string' },
                issue: { type: 'string' },
                fix: { type: 'string' },
              },
              required: ['severity', 'section', 'issue', 'fix'],
            },
          },
          recommendations: { type: 'array', items: { type: 'string' } },
          checklist: {
            type: 'array',
            items: {
              type: 'object',
              properties: { item: { type: 'string' }, done: { type: 'boolean' } },
              required: ['item', 'done'],
            },
          },
          disclaimer: { type: 'string' },
        },
        required: ['overallScore', 'categories', 'missingKeywords', 'formattingIssues', 'recommendations', 'checklist', 'disclaimer'],
      },
    });

    const saved = await saveAtsAnalysis(user.id, resumeId, resumeTitle, Math.min(100, Math.max(0, report.overallScore)), report);
    await logAiUsage(user.id, 'ats-analysis', GEMINI_MODEL);
    await pushNotification(user.id, 'ATS analysis complete', `Scored ${report.overallScore}/100 for "${resumeTitle}".`, 'ats');
    res.status(201).json({ analysis: saved });
  } catch (error) {
    console.error('ATS analysis error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'ATS analysis failed.' });
  }
});

// ---------- Job Description Matcher ----------
app.get('/api/matches', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const matches = await listJobMatches(user.id);
    res.json({ matches });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.post('/api/matches/analyze', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const resumeId = req.body?.resumeId ? String(req.body.resumeId) : null;
    const jobTitle = String(req.body?.jobTitle ?? '').slice(0, 140);
    const company = String(req.body?.company ?? '').slice(0, 140);
    const jobDescription = String(req.body?.jobDescription ?? '').slice(0, 15000);
    if (!jobDescription.trim()) {
      res.status(400).json({ error: 'Job description is required.' });
      return;
    }

    let resumeText = '';
    if (resumeId) {
      const r = await getResumeById(user.id, resumeId);
      if (r) resumeText = JSON.stringify(r.data, null, 2);
    } else {
      resumeText = String(req.body?.resumeText ?? '').slice(0, 15000);
    }
    if (!resumeText.trim()) {
      res.status(400).json({ error: 'Select a resume or paste resume content.' });
      return;
    }

    const result = await generateJson<{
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
    }>({
      prompt: `Compare this candidate resume against the target job description.\n\nTarget Title: ${jobTitle || 'Extract from JD'}\nCompany: ${company || 'Not specified'}\n\nJOB DESCRIPTION:\n${jobDescription}\n\nCANDIDATE RESUME:\n${resumeText}`,
      systemInstruction:
        'Never claim the candidate possesses any skill not explicitly supported by the resume. Provide a grounded tailored professional summary using only facts from the resume. Scores are estimates.',
      schema: {
        type: 'object',
        properties: {
          matchPercentage: { type: 'integer' },
          extractedTitle: { type: 'string' },
          requiredSkills: { type: 'array', items: { type: 'string' } },
          preferredSkills: { type: 'array', items: { type: 'string' } },
          experienceRequirement: { type: 'string' },
          matchingSkills: { type: 'array', items: { type: 'string' } },
          missingSkills: { type: 'array', items: { type: 'string' } },
          keywordGaps: { type: 'array', items: { type: 'string' } },
          experienceGap: { type: 'string' },
          tailoredSummary: { type: 'string' },
          recommendations: { type: 'array', items: { type: 'string' } },
          disclaimer: { type: 'string' },
        },
        required: [
          'matchPercentage',
          'extractedTitle',
          'requiredSkills',
          'preferredSkills',
          'experienceRequirement',
          'matchingSkills',
          'missingSkills',
          'keywordGaps',
          'experienceGap',
          'tailoredSummary',
          'recommendations',
          'disclaimer',
        ],
      },
    });

    const saved = await saveJobMatch(user.id, {
      resumeId,
      jobTitle: jobTitle || result.extractedTitle || 'Target Role',
      company,
      jobDescription,
      matchScore: Math.min(100, Math.max(0, result.matchPercentage)),
      result,
    });
    await logAiUsage(user.id, 'job-match', GEMINI_MODEL);
    await pushNotification(user.id, 'Job match complete', `Matched ${result.matchPercentage}% with ${company || result.extractedTitle}.`, 'match');
    res.status(201).json({ match: saved });
  } catch (error) {
    console.error('Job match error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Job matching failed.' });
  }
});

// ---------- Cover Letters ----------
app.get('/api/cover-letters', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const items = await listCoverLetters(user.id);
    res.json({ coverLetters: items });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.post('/api/cover-letters/generate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const company = String(req.body?.company ?? '').trim().slice(0, 140);
    const jobTitle = String(req.body?.jobTitle ?? '').trim().slice(0, 140);
    const style = String(req.body?.style ?? 'executive').slice(0, 40);
    const jobDescription = String(req.body?.jobDescription ?? '').slice(0, 8000);
    const resumeId = req.body?.resumeId ? String(req.body.resumeId) : null;
    if (!company || !jobTitle) {
      res.status(400).json({ error: 'Company and job title are required.' });
      return;
    }

    let candidateContext = `Name: ${user.fullName || 'Candidate'}\nTarget: ${user.targetJobTitle}\nSkills: ${(user.skills ?? []).join(', ')}`;
    if (resumeId) {
      const r = await getResumeById(user.id, resumeId);
      if (r) candidateContext = JSON.stringify(r.data, null, 2);
    }

    const content = await generateText({
      prompt: `Write a tailored ${style} cover letter for ${jobTitle} at ${company}.\n\nJob Description:\n${jobDescription || 'Standard role expectations.'}\n\nCandidate Facts:\n${candidateContext}`,
      systemInstruction:
        'Write a crisp, natural, human-sounding 3–4 paragraph cover letter with proper greeting and sign-off. Do not invent employers, degrees, certifications, or fake metrics.',
    });

    const saved = await createCoverLetter(user.id, {
      resumeId,
      title: `${company} — ${jobTitle}`,
      company,
      jobTitle,
      style,
      content,
    });
    await logAiUsage(user.id, 'cover-letter', GEMINI_MODEL);
    await pushNotification(user.id, 'Cover letter drafted', `Drafted cover letter for ${company}.`, 'ai');
    res.status(201).json({ coverLetter: saved });
  } catch (error) {
    console.error('Cover letter error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Cover letter generation failed.' });
  }
});

app.put('/api/cover-letters/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const updated = await updateCoverLetter(user.id, req.params.id, {
      title: typeof req.body?.title === 'string' ? req.body.title.slice(0, 140) : undefined,
      content: typeof req.body?.content === 'string' ? req.body.content.slice(0, 20000) : undefined,
      style: typeof req.body?.style === 'string' ? req.body.style.slice(0, 40) : undefined,
      company: typeof req.body?.company === 'string' ? req.body.company.slice(0, 140) : undefined,
      jobTitle: typeof req.body?.jobTitle === 'string' ? req.body.jobTitle.slice(0, 140) : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Cover letter not found.' });
      return;
    }
    res.json({ coverLetter: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.delete('/api/cover-letters/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const ok = await deleteCoverLetter(user.id, req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Cover letter not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

// ---------- AI Career Assistant ----------
app.get('/api/career/plans', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const plans = await listCareerPlans(user.id);
    res.json({ plans });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.post('/api/career/roadmap', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const targetRole = String(req.body?.targetRole ?? user.targetJobTitle ?? '').trim().slice(0, 140);
    const currentSkills = String(req.body?.currentSkills ?? (user.skills ?? []).join(', ')).slice(0, 2000);
    const goals = String(req.body?.goals ?? user.careerGoals ?? '').slice(0, 2000);
    if (!targetRole) {
      res.status(400).json({ error: 'Target role is required.' });
      return;
    }

    const plan = await generateJson({
      prompt: `Build a personalized career roadmap for transitioning or advancing toward: ${targetRole}.\nCurrent stage: ${user.careerStage}\nCurrent skills: ${currentSkills}\nGoals: ${goals}`,
      systemInstruction: 'Provide practical, actionable, realistic guidance without guaranteeing salaries or job offers.',
      schema: {
        type: 'object',
        properties: {
          roadmap: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                phase: { type: 'string' },
                timeframe: { type: 'string' },
                goals: { type: 'array', items: { type: 'string' } },
                milestones: { type: 'array', items: { type: 'string' } },
              },
              required: ['phase', 'timeframe', 'goals', 'milestones'],
            },
          },
          skillGaps: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                skill: { type: 'string' },
                priority: { type: 'string' },
                reason: { type: 'string' },
              },
              required: ['skill', 'priority', 'reason'],
            },
          },
          suggestedRoles: { type: 'array', items: { type: 'string' } },
          learningRecommendations: { type: 'array', items: { type: 'string' } },
          projectIdeas: { type: 'array', items: { type: 'string' } },
          certifications: { type: 'array', items: { type: 'string' } },
          hrQuestions: { type: 'array', items: { type: 'string' } },
          technicalQuestions: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'roadmap',
          'skillGaps',
          'suggestedRoles',
          'learningRecommendations',
          'projectIdeas',
          'certifications',
          'hrQuestions',
          'technicalQuestions',
        ],
      },
    });

    const saved = await saveCareerPlan(user.id, targetRole, plan);
    await logAiUsage(user.id, 'career-roadmap', GEMINI_MODEL);
    await pushNotification(user.id, 'Career roadmap created', `Generated roadmap for ${targetRole}.`, 'ai');
    res.status(201).json({ plan: saved });
  } catch (error) {
    console.error('Career roadmap error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Roadmap generation failed.' });
  }
});

app.post('/api/career/mock-interview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const question = String(req.body?.question ?? '').slice(0, 1000);
    const answer = String(req.body?.answer ?? '').slice(0, 4000);
    const role = String(req.body?.role ?? user.targetJobTitle ?? 'Role').slice(0, 140);
    if (!question || !answer) {
      res.status(400).json({ error: 'Question and answer are required.' });
      return;
    }

    const feedback = await generateText({
      prompt: `Role: ${role}\nInterview Question: ${question}\nCandidate Answer:\n${answer}\n\nProvide concise, constructive interview coaching: strengths, what to tighten, STAR structure tips, and one stronger sample framing using only facts the candidate shared.`,
      systemInstruction: 'Be encouraging, specific, and practical.',
      thinkingLevel: 'low',
    });

    await logAiUsage(user.id, 'mock-interview', GEMINI_MODEL);
    res.json({ feedback });
  } catch (error) {
    console.error('Mock interview error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Interview feedback failed.' });
  }
});

// ---------- Portfolio ----------
app.get('/api/portfolio', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const portfolio = await getPortfolio(user.id);
    res.json({ portfolio });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.put('/api/portfolio', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const rawSlug = String(req.body?.slug ?? user.fullName ?? user.email.split('@')[0]);
    const slug = slugify(rawSlug);
    const theme = ['editorial', 'midnight', 'minimal'].includes(req.body?.theme)
      ? req.body.theme
      : 'editorial';
    const isPublic = Boolean(req.body?.isPublic);
    const content = req.body?.content ?? {};
    const saved = await upsertPortfolio(user.id, { slug, theme, isPublic, content });
    res.json({ portfolio: saved });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Slug may already be taken or database error occurred.' });
  }
});

// ---------- Job Application Tracker ----------
app.get('/api/applications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const applications = await listApplications(user.id);
    res.json({ applications });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.post('/api/applications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const company = String(req.body?.company ?? '').trim().slice(0, 140);
    const jobTitle = String(req.body?.jobTitle ?? '').trim().slice(0, 140);
    if (!company || !jobTitle) {
      res.status(400).json({ error: 'Company and job title are required.' });
      return;
    }
    const row = await createApplication(user.id, {
      company,
      jobTitle,
      status: String(req.body?.status ?? 'Applied').slice(0, 40),
      appliedDate: String(req.body?.appliedDate ?? new Date().toISOString().slice(0, 10)).slice(0, 20),
      interviewDate: String(req.body?.interviewDate ?? '').slice(0, 20),
      reminderDate: String(req.body?.reminderDate ?? '').slice(0, 20),
      salaryRange: String(req.body?.salaryRange ?? '').slice(0, 60),
      jobDescription: String(req.body?.jobDescription ?? '').slice(0, 10000),
      notes: String(req.body?.notes ?? '').slice(0, 4000),
    });
    await pushNotification(user.id, 'Application tracked', `Added ${company} — ${jobTitle}.`, 'application');
    res.status(201).json({ application: row });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.put('/api/applications/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const updated = await updateApplication(user.id, req.params.id, {
      company: typeof req.body?.company === 'string' ? req.body.company.slice(0, 140) : undefined,
      jobTitle: typeof req.body?.jobTitle === 'string' ? req.body.jobTitle.slice(0, 140) : undefined,
      status: typeof req.body?.status === 'string' ? req.body.status.slice(0, 40) : undefined,
      appliedDate: typeof req.body?.appliedDate === 'string' ? req.body.appliedDate.slice(0, 20) : undefined,
      interviewDate: typeof req.body?.interviewDate === 'string' ? req.body.interviewDate.slice(0, 20) : undefined,
      reminderDate: typeof req.body?.reminderDate === 'string' ? req.body.reminderDate.slice(0, 20) : undefined,
      salaryRange: typeof req.body?.salaryRange === 'string' ? req.body.salaryRange.slice(0, 60) : undefined,
      jobDescription: typeof req.body?.jobDescription === 'string' ? req.body.jobDescription.slice(0, 10000) : undefined,
      notes: typeof req.body?.notes === 'string' ? req.body.notes.slice(0, 4000) : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    res.json({ application: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.delete('/api/applications/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const ok = await deleteApplication(user.id, req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

// ---------- Notifications ----------
app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const items = await listNotifications(user.id);
    res.json({ notifications: items });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.post('/api/notifications/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    await markNotificationRead(user.id, req.body?.id ? String(req.body.id) : undefined);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

// ---------- Admin Dashboard ----------
app.get('/api/admin/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    if (user.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    const overview = await getAdminOverview(TOTAL_TEMPLATES_COUNT);
    res.json({ overview });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

app.patch('/api/admin/users/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    if (user.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    const targetId = Number(req.params.id);
    if (!Number.isFinite(targetId)) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }
    const nextActive = Boolean(req.body?.isActive);
    if (targetId === user.id && !nextActive) {
      res.status(400).json({ error: 'You cannot deactivate your own administrator account.' });
      return;
    }
    const updated = await toggleUserActive(user.id, targetId, nextActive);
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server error' });
  }
});

// ---------- Vite / Static Serving ----------
async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env['DISABLE_HMR'] === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    const shutdown = () => {
      vite.close().finally(() => {
        httpServer.close(() => process.exit(0));
      });
    };
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });

    const shutdown = () => {
      httpServer.close(() => process.exit(0));
    };
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
  }

  httpServer.on('error', (err) => {
    console.error('HTTP server error:', err);
    process.exit(1);
  });

  httpServer.listen(PORT, HOST, () => {
    console.log(`Skillvex server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
