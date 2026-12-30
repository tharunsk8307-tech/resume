import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { apiGet, apiPatch, apiPost, apiPut } from '../lib/api.ts';
import { changeAccountPassword, resendVerificationEmail } from '../lib/firebase.ts';
import { AdminSkeleton } from './Skeletons.tsx';
import type { AdminOverview, NotificationRecord, UserProfile } from '../shared/types.ts';

export function NotificationsView({
  notifications,
  onRefresh,
}: {
  notifications: NotificationRecord[];
  onRefresh: () => Promise<void>;
}) {
  const markAllRead = async () => {
    await apiPost('/api/notifications/read', {});
    await onRefresh();
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Notifications
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Activity updates for saves, AI drafts, ATS audits, and applications.
          </p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          className="h-9 px-4 rounded-full border border-slate-200 dark:border-indigo-400/25 bg-white/70 dark:bg-white/[0.05] hover:dark:bg-white/[0.1] text-xs font-medium cursor-pointer"
        >
          Mark all read
        </button>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-20px_rgba(124,58,237,0.35)] divide-y divide-slate-100 dark:divide-white/[0.06]">
        {notifications.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">No notifications yet.</p>
        ) : (
          notifications.map((n, idx) => (
            <motion.div
              key={n.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.28) }}
              className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4 hover:bg-slate-50/60 dark:hover:bg-white/[0.02] transition-colors"
            >
              <div className="space-y-0.5">
                <p className={`text-sm ${n.isRead ? 'text-slate-600 dark:text-slate-300' : 'font-semibold text-slate-900 dark:text-white'}`}>
                  {n.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{n.message}</p>
              </div>
              <span className="text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                {new Date(n.createdAt).toLocaleDateString()}
              </span>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}

export function SettingsView({
  user,
  onSave,
  darkMode,
  onToggleTheme,
  onNotify,
}: {
  user: UserProfile;
  onSave: (u: UserProfile) => void;
  darkMode: boolean;
  onToggleTheme: () => void;
  onNotify: (msg: string) => void;
}) {
  const [fullName, setFullName] = useState(user.fullName);
  const [careerStage, setCareerStage] = useState(user.careerStage);
  const [targetJobTitle, setTargetJobTitle] = useState(user.targetJobTitle);
  const [industry, setIndustry] = useState(user.industry);
  const [education, setEducation] = useState(user.education);
  const [skillsText, setSkillsText] = useState((user.skills ?? []).join(', '));
  const [prefs, setPrefs] = useState(user.notificationPrefs);
  const [saving, setSaving] = useState(false);

  const [resending, setResending] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const res = await apiPut<{ user: UserProfile }>('/api/me', {
        fullName,
        careerStage,
        targetJobTitle,
        industry,
        education,
        skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        notificationPrefs: prefs,
      });
      onSave(res.user);
      onNotify('Settings updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleResendVerification = async () => {
    setResending(true);
    setVerifyMessage('');
    try {
      const res = await resendVerificationEmail();
      setVerifyMessage(res.message);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setResending(false);
    }
  };

  const handlePasswordChange = async () => {
    if (!currentPassword || newPassword.length < 8) {
      onNotify('Enter your current password and a new password (8+ characters).');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      onNotify('New passwords do not match.');
      return;
    }
    setChangingPw(true);
    try {
      const res = await changeAccountPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setChangingPw(false);
    }
  };

  const inputCls =
    'w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500/50';

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Account & Preferences
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Update your career profile, appearance, security, and notification preferences.
        </p>
      </div>

      {/* Email Verification & Security Card */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-500 dark:text-violet-300">
              {user.emailVerified ? <ShieldCheck className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Email verification</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
            </div>
          </div>
          {user.emailVerified ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-500">
              <CheckCircle2 className="w-4 h-4" /> Verified
            </span>
          ) : (
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={resending}
              className="h-8 px-4 rounded-full border border-violet-400/40 bg-violet-500/10 hover:bg-violet-500/20 text-violet-700 dark:text-violet-200 text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              {resending ? 'Sending…' : 'Send verification link'}
            </button>
          )}
        </div>
        {verifyMessage && (
          <p className="text-xs text-violet-600 dark:text-violet-300 leading-relaxed">{verifyMessage}</p>
        )}

        {user.hasPassword && (
          <div className="pt-4 border-t border-slate-100 dark:border-white/[0.06] space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <KeyRound className="w-4 h-4 text-violet-400" />
              <span>Change password</span>
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className={inputCls}
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (8+)"
                className={inputCls}
              />
              <input
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Confirm new"
                className={inputCls}
              />
            </div>
            <button
              type="button"
              onClick={handlePasswordChange}
              disabled={changingPw}
              className="h-9 px-4 rounded-full border border-violet-400/35 bg-violet-500/10 hover:bg-violet-500/20 text-xs font-semibold text-violet-700 dark:text-violet-200 cursor-pointer disabled:opacity-60"
            >
              {changingPw ? 'Updating…' : 'Update password'}
            </button>
          </div>
        )}
      </div>

      {/* Career Profile Card */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-20px_rgba(124,58,237,0.35)] space-y-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-slate-500 dark:text-slate-400">Full name</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-500 dark:text-slate-400">Career stage</label>
            <input value={careerStage} onChange={(e) => setCareerStage(e.target.value)} className={inputCls} />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-500 dark:text-slate-400">Target job title</label>
            <input value={targetJobTitle} onChange={(e) => setTargetJobTitle(e.target.value)} className={inputCls} />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-500 dark:text-slate-400">Industry</label>
            <input value={industry} onChange={(e) => setIndustry(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-slate-500 dark:text-slate-400">Education</label>
          <input value={education} onChange={(e) => setEducation(e.target.value)} className={inputCls} />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-slate-500 dark:text-slate-400">Skills (comma-separated)</label>
          <input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} className={inputCls} />
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06] space-y-2.5 text-xs">
          <label className="flex items-center justify-between cursor-pointer">
            <span>Dark theme (Skillvex Cosmic)</span>
            <input type="checkbox" checked={darkMode} onChange={onToggleTheme} />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Resume save alerts</span>
            <input
              type="checkbox"
              checked={prefs.saves}
              onChange={(e) => setPrefs((p) => ({ ...p, saves: e.target.checked }))}
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>AI generation alerts</span>
            <input
              type="checkbox"
              checked={prefs.ai}
              onChange={(e) => setPrefs((p) => ({ ...p, ai: e.target.checked }))}
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>ATS & match alerts</span>
            <input
              type="checkbox"
              checked={prefs.ats}
              onChange={(e) => setPrefs((p) => ({ ...p, ats: e.target.checked }))}
            />
          </label>
        </div>

        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="h-10 px-6 rounded-full sv-neon-btn text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </div>
  );
}

export function AdminView({
  currentUserId,
  onNotify,
}: {
  currentUserId: number;
  onNotify: (msg: string) => void;
}) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await apiGet<{ overview: AdminOverview }>('/api/admin/overview');
      setOverview(res.overview);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleUser = async (id: number, nextActive: boolean) => {
    try {
      await apiPatch(`/api/admin/users/${id}`, { isActive: nextActive });
      await load();
      onNotify(nextActive ? 'Account activated.' : 'Account deactivated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  if (error) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 text-sm text-rose-400">
        {error}
      </div>
    );
  }
  if (!overview) {
    return <AdminSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Admin Console
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Platform usage, account controls, AI feature metrics, and audit logs.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total users', value: overview.stats.totalUsers },
          { label: 'Resumes created', value: overview.stats.totalResumes },
          { label: 'ATS audits', value: overview.stats.totalAnalyses },
          { label: 'AI generations', value: overview.stats.totalAiCalls },
        ].map((item) => (
          <div
            key={item.label}
            className="p-5 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
            <p className="font-display text-2xl font-bold tabular-nums mt-1 text-slate-900 dark:text-white">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/[0.06] font-display text-sm font-semibold">
            Users ({overview.users.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-white/[0.06] text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5 font-medium">User</th>
                  <th className="py-2.5 px-3 font-medium">Role</th>
                  <th className="py-2.5 px-3 font-medium">State</th>
                  <th className="py-2.5 px-5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {overview.users.map((u) => (
                  <tr key={u.id} className="border-b last:border-b-0 border-slate-100 dark:border-white/[0.06]">
                    <td className="py-2.5 px-5">
                      <p className="font-medium text-slate-900 dark:text-white">{u.fullName || 'User'}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{u.email}</p>
                    </td>
                    <td className="py-2.5 px-3 capitalize">{u.role}</td>
                    <td className="py-2.5 px-3">
                      <span className={u.isActive ? 'text-emerald-400' : 'text-rose-400'}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-2.5 px-5 text-right">
                      {u.id === currentUserId ? (
                        <span className="text-slate-400">Current admin</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleUser(u.id, !u.isActive)}
                          className="text-violet-600 dark:text-violet-300 font-medium cursor-pointer"
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 space-y-3">
            <h2 className="font-display text-sm font-semibold">AI usage by feature</h2>
            <div className="space-y-2 text-xs">
              {overview.aiUsageByFeature.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">No AI activity logged yet.</p>
              ) : (
                overview.aiUsageByFeature.map((row) => (
                  <div key={row.feature} className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-300">{row.feature}</span>
                    <span className="tabular-nums font-semibold text-violet-400">{row.count}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 space-y-3">
            <h2 className="font-display text-sm font-semibold">Recent audit log</h2>
            <div className="space-y-2 text-xs max-h-60 overflow-y-auto">
              {overview.recentLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-slate-600 dark:text-slate-300">
                    {log.action} · {log.target}
                  </span>
                  <span className="text-slate-400 shrink-0 tabular-nums">
                    {new Date(log.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
