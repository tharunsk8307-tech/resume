import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  aiUsageLogs,
  atsAnalyses,
  auditLogs,
  authTokens,
  careerPlans,
  coverLetters,
  jobApplications,
  jobMatches,
  notifications,
  portfolios,
  resumes,
  resumeVersions,
  templateFavorites,
  users,
} from './schema.ts';
import type { ResumeData, ResumeSectionKey, ResumeStyle } from '../shared/types.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database error (${context}):`, error);
  throw new Error('Database request failed. Please try again later.', { cause: error });
}

export function sanitizeUser<T extends { passwordHash?: string | null }>(
  row: T,
): Omit<T, 'passwordHash'> & { hasPassword: boolean } {
  const { passwordHash, ...safe } = row;
  return { ...safe, hasPassword: Boolean(passwordHash) };
}

export async function getUserByEmail(email: string) {
  try {
    const normalized = email.trim().toLowerCase();
    const rows = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${normalized}`)
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('getUserByEmail', error);
  }
}

export async function createLocalUser(email: string, fullName: string, passwordHash: string) {
  try {
    const normalized = email.trim().toLowerCase();
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
    const adminEnv = process.env['ADMIN_EMAIL']?.toLowerCase();
    const isAdmin = (adminEnv && normalized === adminEnv) || count === 0;
    const uid = `email:${crypto.randomUUID()}`;

    const [inserted] = await db
      .insert(users)
      .values({
        uid,
        email: normalized,
        passwordHash,
        fullName: fullName.trim() || normalized.split('@')[0] || 'User',
        role: isAdmin ? 'admin' : 'user',
      })
      .returning();

    await db.insert(auditLogs).values({
      userId: inserted.id,
      action: 'user.registered_email',
      target: normalized,
    });

    await db.insert(notifications).values({
      id: crypto.randomUUID(),
      userId: inserted.id,
      title: 'Welcome to Skillvex',
      message: 'Complete your profile or create your first resume to get started.',
      category: 'system',
    });

    return sanitizeUser(inserted);
  } catch (error) {
    wrapDbError('createLocalUser', error);
  }
}

export async function getOrCreateUser(uid: string, email: string, fullName = '', photoUrl = '') {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      const updated = await db
        .update(users)
        .set({
          email: email || existing[0].email,
          photoUrl: photoUrl || existing[0].photoUrl,
          emailVerified: true,
          emailVerifiedAt: existing[0].emailVerifiedAt ?? new Date(),
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid))
        .returning();
      return sanitizeUser(updated[0]);
    }

    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
    const adminEnv = process.env['ADMIN_EMAIL']?.toLowerCase();
    const isAdmin = (adminEnv && email.toLowerCase() === adminEnv) || count === 0;

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName: fullName || email.split('@')[0] || 'User',
        photoUrl,
        role: isAdmin ? 'admin' : 'user',
        emailVerified: true,
        emailVerifiedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, emailVerified: true, updatedAt: new Date() },
      })
      .returning();

    await db.insert(auditLogs).values({
      userId: inserted[0].id,
      action: 'user.registered',
      target: email,
    });

    await db.insert(notifications).values({
      id: crypto.randomUUID(),
      userId: inserted[0].id,
      title: 'Welcome to Skillvex',
      message: 'Complete your profile or create your first resume to get started.',
      category: 'system',
    });

    return sanitizeUser(inserted[0]);
  } catch (error) {
    wrapDbError('getOrCreateUser', error);
  }
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ? sanitizeUser(rows[0]) : null;
  } catch (error) {
    wrapDbError('getUserByUid', error);
  }
}

export async function updateUserProfile(
  userId: number,
  patch: Partial<{
    fullName: string;
    careerStage: string;
    education: string;
    experienceYears: string;
    targetJobTitle: string;
    industry: string;
    skills: string[];
    careerGoals: string;
    designPreference: string;
    onboardingCompleted: boolean;
    notificationPrefs: { saves: boolean; ai: boolean; ats: boolean; reminders: boolean };
  }>,
) {
  try {
    const updated = await db
      .update(users)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    return sanitizeUser(updated[0]);
  } catch (error) {
    wrapDbError('updateUserProfile', error);
  }
}

export async function getUserById(userId: number) {
  try {
    const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('getUserById', error);
  }
}

export async function createAuthToken(
  userId: number,
  type: 'verify_email' | 'reset_password' | 'mobile_oauth',
  tokenHash: string,
  expiresAt: Date,
) {
  try {
    // Invalidate older unused tokens of the same type for this user.
    await db
      .update(authTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(authTokens.userId, userId),
          eq(authTokens.type, type),
          sql`${authTokens.usedAt} IS NULL`,
        ),
      );
    const [inserted] = await db
      .insert(authTokens)
      .values({ userId, type, tokenHash, expiresAt })
      .returning();
    return inserted;
  } catch (error) {
    wrapDbError('createAuthToken', error);
  }
}

export async function consumeAuthToken(
  tokenHash: string,
  type: 'verify_email' | 'reset_password' | 'mobile_oauth',
) {
  try {
    const [consumed] = await db
      .update(authTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(authTokens.tokenHash, tokenHash),
          eq(authTokens.type, type),
          sql`${authTokens.usedAt} IS NULL`,
          sql`${authTokens.expiresAt} > NOW()`,
        ),
      )
      .returning();
    return consumed ?? null;
  } catch (error) {
    wrapDbError('consumeAuthToken', error);
  }
}

export async function markUserEmailVerified(userId: number) {
  try {
    const [updated] = await db
      .update(users)
      .set({ emailVerified: true, emailVerifiedAt: new Date(), updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    if (updated) {
      await db.insert(auditLogs).values({
        userId: updated.id,
        action: 'user.email_verified',
        target: updated.email,
      });
    }
    return updated ? sanitizeUser(updated) : null;
  } catch (error) {
    wrapDbError('markUserEmailVerified', error);
  }
}

export async function updateUserPasswordHash(userId: number, passwordHash: string) {
  try {
    const [updated] = await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    if (updated) {
      await db.insert(auditLogs).values({
        userId: updated.id,
        action: 'user.password_changed',
        target: updated.email,
      });
    }
    return updated ? sanitizeUser(updated) : null;
  } catch (error) {
    wrapDbError('updateUserPasswordHash', error);
  }
}

export async function listResumes(userId: number) {
  try {
    return await db
      .select()
      .from(resumes)
      .where(eq(resumes.userId, userId))
      .orderBy(desc(resumes.updatedAt));
  } catch (error) {
    wrapDbError('listResumes', error);
  }
}

export async function getResumeById(userId: number, resumeId: string) {
  try {
    const rows = await db
      .select()
      .from(resumes)
      .where(and(eq(resumes.id, resumeId), eq(resumes.userId, userId)))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('getResumeById', error);
  }
}

export async function createResume(
  userId: number,
  payload: {
    id: string;
    title: string;
    templateId: string;
    data: ResumeData;
    style: ResumeStyle;
    sectionOrder: ResumeSectionKey[];
  },
) {
  try {
    const inserted = await db
      .insert(resumes)
      .values({
        id: payload.id,
        userId,
        title: payload.title,
        templateId: payload.templateId,
        data: payload.data,
        style: payload.style,
        sectionOrder: payload.sectionOrder,
      })
      .returning();

    await db.insert(resumeVersions).values({
      id: crypto.randomUUID(),
      resumeId: inserted[0].id,
      userId,
      versionLabel: 'Initial version',
      templateId: payload.templateId,
      data: payload.data,
      style: payload.style,
      sectionOrder: payload.sectionOrder,
    });

    await db.insert(auditLogs).values({
      userId,
      action: 'resume.created',
      target: payload.title,
    });

    return inserted[0];
  } catch (error) {
    wrapDbError('createResume', error);
  }
}

export async function updateResume(
  userId: number,
  resumeId: string,
  patch: Partial<{
    title: string;
    templateId: string;
    data: ResumeData;
    style: ResumeStyle;
    sectionOrder: ResumeSectionKey[];
    atsScore: number | null;
    isPublic: boolean;
    shareSlug: string | null;
    downloads: number;
  }>,
) {
  try {
    const updated = await db
      .update(resumes)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(resumes.id, resumeId), eq(resumes.userId, userId)))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    wrapDbError('updateResume', error);
  }
}

export async function deleteResume(userId: number, resumeId: string) {
  try {
    const deleted = await db
      .delete(resumes)
      .where(and(eq(resumes.id, resumeId), eq(resumes.userId, userId)))
      .returning({ id: resumes.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('deleteResume', error);
  }
}

export async function createResumeVersion(
  userId: number,
  resumeId: string,
  label: string,
) {
  try {
    const existing = await getResumeById(userId, resumeId);
    if (!existing) return null;
    const inserted = await db
      .insert(resumeVersions)
      .values({
        id: crypto.randomUUID(),
        resumeId,
        userId,
        versionLabel: label,
        templateId: existing.templateId,
        data: existing.data,
        style: existing.style,
        sectionOrder: existing.sectionOrder,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    wrapDbError('createResumeVersion', error);
  }
}

export async function listResumeVersions(userId: number, resumeId: string) {
  try {
    return await db
      .select()
      .from(resumeVersions)
      .where(and(eq(resumeVersions.resumeId, resumeId), eq(resumeVersions.userId, userId)))
      .orderBy(desc(resumeVersions.createdAt));
  } catch (error) {
    wrapDbError('listResumeVersions', error);
  }
}

export async function getPublicResumeBySlug(slug: string) {
  try {
    const rows = await db
      .select({
        id: resumes.id,
        title: resumes.title,
        templateId: resumes.templateId,
        data: resumes.data,
        style: resumes.style,
        sectionOrder: resumes.sectionOrder,
        updatedAt: resumes.updatedAt,
      })
      .from(resumes)
      .where(and(eq(resumes.shareSlug, slug), eq(resumes.isPublic, true)))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('getPublicResumeBySlug', error);
  }
}

export async function listFavoriteTemplates(userId: number) {
  try {
    const rows = await db
      .select({ templateId: templateFavorites.templateId })
      .from(templateFavorites)
      .where(eq(templateFavorites.userId, userId));
    return rows.map((r) => r.templateId);
  } catch (error) {
    wrapDbError('listFavoriteTemplates', error);
  }
}

export async function toggleFavoriteTemplate(userId: number, templateId: string) {
  try {
    const existing = await db
      .select()
      .from(templateFavorites)
      .where(
        and(eq(templateFavorites.userId, userId), eq(templateFavorites.templateId, templateId)),
      )
      .limit(1);
    if (existing.length > 0) {
      await db
        .delete(templateFavorites)
        .where(
          and(eq(templateFavorites.userId, userId), eq(templateFavorites.templateId, templateId)),
        );
      return false;
    }
    await db.insert(templateFavorites).values({ userId, templateId });
    return true;
  } catch (error) {
    wrapDbError('toggleFavoriteTemplate', error);
  }
}

export async function logAiUsage(userId: number, feature: string, model: string) {
  try {
    await db.insert(aiUsageLogs).values({ userId, feature, model });
  } catch (error) {
    console.error('Failed to log AI usage:', error);
  }
}

export async function pushNotification(
  userId: number,
  title: string,
  message: string,
  category: string,
) {
  try {
    const [inserted] = await db
      .insert(notifications)
      .values({ id: crypto.randomUUID(), userId, title, message, category })
      .returning();
    return inserted;
  } catch (error) {
    console.error('Failed to create notification:', error);
    return null;
  }
}

export async function listNotifications(userId: number) {
  try {
    return await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(60);
  } catch (error) {
    wrapDbError('listNotifications', error);
  }
}

export async function markNotificationRead(userId: number, id?: string) {
  try {
    if (id) {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
    } else {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.userId, userId));
    }
  } catch (error) {
    wrapDbError('markNotificationRead', error);
  }
}

export async function listAtsAnalyses(userId: number) {
  try {
    return await db
      .select()
      .from(atsAnalyses)
      .where(eq(atsAnalyses.userId, userId))
      .orderBy(desc(atsAnalyses.createdAt))
      .limit(30);
  } catch (error) {
    wrapDbError('listAtsAnalyses', error);
  }
}

export async function saveAtsAnalysis(
  userId: number,
  resumeId: string | null,
  resumeTitle: string,
  overallScore: number,
  report: unknown,
) {
  try {
    const [inserted] = await db
      .insert(atsAnalyses)
      .values({
        id: crypto.randomUUID(),
        userId,
        resumeId,
        resumeTitle,
        overallScore,
        report,
      })
      .returning();
    if (resumeId) {
      await db
        .update(resumes)
        .set({ atsScore: overallScore, updatedAt: new Date() })
        .where(and(eq(resumes.id, resumeId), eq(resumes.userId, userId)));
    }
    return inserted;
  } catch (error) {
    wrapDbError('saveAtsAnalysis', error);
  }
}

export async function listJobMatches(userId: number) {
  try {
    return await db
      .select()
      .from(jobMatches)
      .where(eq(jobMatches.userId, userId))
      .orderBy(desc(jobMatches.createdAt))
      .limit(30);
  } catch (error) {
    wrapDbError('listJobMatches', error);
  }
}

export async function saveJobMatch(
  userId: number,
  payload: {
    resumeId: string | null;
    jobTitle: string;
    company: string;
    jobDescription: string;
    matchScore: number;
    result: unknown;
  },
) {
  try {
    const [inserted] = await db
      .insert(jobMatches)
      .values({ id: crypto.randomUUID(), userId, ...payload })
      .returning();
    return inserted;
  } catch (error) {
    wrapDbError('saveJobMatch', error);
  }
}

export async function listCoverLetters(userId: number) {
  try {
    return await db
      .select()
      .from(coverLetters)
      .where(eq(coverLetters.userId, userId))
      .orderBy(desc(coverLetters.updatedAt));
  } catch (error) {
    wrapDbError('listCoverLetters', error);
  }
}

export async function createCoverLetter(
  userId: number,
  payload: {
    resumeId: string | null;
    title: string;
    company: string;
    jobTitle: string;
    style: string;
    content: string;
  },
) {
  try {
    const [inserted] = await db
      .insert(coverLetters)
      .values({ id: crypto.randomUUID(), userId, ...payload })
      .returning();
    return inserted;
  } catch (error) {
    wrapDbError('createCoverLetter', error);
  }
}

export async function updateCoverLetter(
  userId: number,
  id: string,
  patch: Partial<{ title: string; content: string; style: string; company: string; jobTitle: string }>,
) {
  try {
    const [updated] = await db
      .update(coverLetters)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(coverLetters.id, id), eq(coverLetters.userId, userId)))
      .returning();
    return updated ?? null;
  } catch (error) {
    wrapDbError('updateCoverLetter', error);
  }
}

export async function deleteCoverLetter(userId: number, id: string) {
  try {
    const deleted = await db
      .delete(coverLetters)
      .where(and(eq(coverLetters.id, id), eq(coverLetters.userId, userId)))
      .returning({ id: coverLetters.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('deleteCoverLetter', error);
  }
}

export async function getPortfolio(userId: number) {
  try {
    const rows = await db.select().from(portfolios).where(eq(portfolios.userId, userId)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('getPortfolio', error);
  }
}

export async function upsertPortfolio(
  userId: number,
  payload: { slug: string; theme: string; isPublic: boolean; content: unknown },
) {
  try {
    const [row] = await db
      .insert(portfolios)
      .values({ id: crypto.randomUUID(), userId, ...payload })
      .onConflictDoUpdate({
        target: portfolios.userId,
        set: {
          slug: payload.slug,
          theme: payload.theme,
          isPublic: payload.isPublic,
          content: payload.content,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('upsertPortfolio', error);
  }
}

export async function getPublicPortfolioBySlug(slug: string) {
  try {
    const rows = await db
      .select()
      .from(portfolios)
      .where(and(eq(portfolios.slug, slug), eq(portfolios.isPublic, true)))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('getPublicPortfolioBySlug', error);
  }
}

export async function listApplications(userId: number) {
  try {
    return await db
      .select()
      .from(jobApplications)
      .where(eq(jobApplications.userId, userId))
      .orderBy(desc(jobApplications.updatedAt));
  } catch (error) {
    wrapDbError('listApplications', error);
  }
}

export async function createApplication(
  userId: number,
  payload: {
    company: string;
    jobTitle: string;
    status: string;
    appliedDate: string;
    interviewDate: string;
    reminderDate: string;
    salaryRange: string;
    jobDescription: string;
    notes: string;
  },
) {
  try {
    const [row] = await db
      .insert(jobApplications)
      .values({ id: crypto.randomUUID(), userId, ...payload })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createApplication', error);
  }
}

export async function updateApplication(
  userId: number,
  id: string,
  patch: Partial<{
    company: string;
    jobTitle: string;
    status: string;
    appliedDate: string;
    interviewDate: string;
    reminderDate: string;
    salaryRange: string;
    jobDescription: string;
    notes: string;
  }>,
) {
  try {
    const [row] = await db
      .update(jobApplications)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(jobApplications.id, id), eq(jobApplications.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('updateApplication', error);
  }
}

export async function deleteApplication(userId: number, id: string) {
  try {
    const deleted = await db
      .delete(jobApplications)
      .where(and(eq(jobApplications.id, id), eq(jobApplications.userId, userId)))
      .returning({ id: jobApplications.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('deleteApplication', error);
  }
}

export async function listCareerPlans(userId: number) {
  try {
    return await db
      .select()
      .from(careerPlans)
      .where(eq(careerPlans.userId, userId))
      .orderBy(desc(careerPlans.createdAt))
      .limit(10);
  } catch (error) {
    wrapDbError('listCareerPlans', error);
  }
}

export async function saveCareerPlan(userId: number, targetRole: string, plan: unknown) {
  try {
    const [row] = await db
      .insert(careerPlans)
      .values({ id: crypto.randomUUID(), userId, targetRole, plan })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('saveCareerPlan', error);
  }
}

export async function getAdminOverview(totalTemplates: number) {
  try {
    const [
      userCount,
      activeCount,
      resumeCount,
      analysisCount,
      appCount,
      aiCount,
      userRows,
      recentLogRows,
      featureRows,
    ] = await Promise.all([
      db.select({ c: sql<number>`count(*)::int` }).from(users),
      db.select({ c: sql<number>`count(*)::int` }).from(users).where(eq(users.isActive, true)),
      db.select({ c: sql<number>`count(*)::int` }).from(resumes),
      db.select({ c: sql<number>`count(*)::int` }).from(atsAnalyses),
      db.select({ c: sql<number>`count(*)::int` }).from(jobApplications),
      db.select({ c: sql<number>`count(*)::int` }).from(aiUsageLogs),
      db
        .select({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          role: users.role,
          isActive: users.isActive,
          careerStage: users.careerStage,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt))
        .limit(50),
      db
        .select({
          id: auditLogs.id,
          action: auditLogs.action,
          target: auditLogs.target,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt))
        .limit(25),
      db
        .select({
          feature: aiUsageLogs.feature,
          count: sql<number>`count(*)::int`,
        })
        .from(aiUsageLogs)
        .groupBy(aiUsageLogs.feature),
    ]);

    return {
      stats: {
        totalUsers: userCount[0]?.c ?? 0,
        activeUsers: activeCount[0]?.c ?? 0,
        totalResumes: resumeCount[0]?.c ?? 0,
        totalAnalyses: analysisCount[0]?.c ?? 0,
        totalApplications: appCount[0]?.c ?? 0,
        totalAiCalls: aiCount[0]?.c ?? 0,
        totalTemplates,
      },
      users: userRows,
      recentLogs: recentLogRows,
      aiUsageByFeature: featureRows,
    };
  } catch (error) {
    wrapDbError('getAdminOverview', error);
  }
}

export async function toggleUserActive(adminUserId: number, targetUserId: number, isActive: boolean) {
  try {
    const [updated] = await db
      .update(users)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(users.id, targetUserId))
      .returning({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        isActive: users.isActive,
        careerStage: users.careerStage,
        createdAt: users.createdAt,
      });
    if (updated) {
      await db.insert(auditLogs).values({
        userId: adminUserId,
        action: isActive ? 'admin.user_activated' : 'admin.user_deactivated',
        target: updated.email,
      });
    }
    return updated ?? null;
  } catch (error) {
    wrapDbError('toggleUserActive', error);
  }
}
