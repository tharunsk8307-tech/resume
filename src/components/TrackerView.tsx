import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { apiDelete, apiPost, apiPut } from '../lib/api.ts';
import type { ApplicationStatus, JobApplicationRecord } from '../shared/types.ts';

const STATUSES: ApplicationStatus[] = [
  'Interested',
  'Applied',
  'Screening',
  'Interview',
  'Offer',
  'Rejected',
  'Accepted',
];

export function TrackerView({
  applications,
  onRefresh,
  onNotify,
}: {
  applications: JobApplicationRecord[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [view, setView] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);

  const [company, setCompany] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [status, setStatus] = useState<ApplicationStatus>('Applied');
  const [appliedDate, setAppliedDate] = useState(new Date().toISOString().slice(0, 10));
  const [interviewDate, setInterviewDate] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [salaryRange, setSalaryRange] = useState('');
  const [notes, setNotes] = useState('');

  const filtered = applications.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return a.company.toLowerCase().includes(q) || a.jobTitle.toLowerCase().includes(q);
  });

  const addApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !jobTitle.trim()) return;
    try {
      await apiPost('/api/applications', {
        company,
        jobTitle,
        status,
        appliedDate,
        interviewDate,
        reminderDate,
        salaryRange,
        notes,
        jobDescription: '',
      });
      setCompany('');
      setJobTitle('');
      setNotes('');
      setInterviewDate('');
      setReminderDate('');
      setSalaryRange('');
      setShowForm(false);
      await onRefresh();
      onNotify('Application added.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save application.');
    }
  };

  const changeStatus = async (id: string, nextStatus: ApplicationStatus) => {
    await apiPut(`/api/applications/${id}`, { status: nextStatus });
    await onRefresh();
  };

  const remove = async (id: string) => {
    await apiDelete(`/api/applications/${id}`);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Job Application Tracker</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track opportunities across every hiring stage with notes and follow-up dates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex p-1 rounded-lg bg-slate-100 dark:bg-white/[0.06] text-xs">
            <button
              type="button"
              onClick={() => setView('kanban')}
              className={`px-3 py-1 rounded-md cursor-pointer ${
                view === 'kanban' ? 'bg-white dark:bg-[#0B0F24]/85 shadow-sm font-medium' : 'text-slate-500'
              }`}
            >
              Board
            </button>
            <button
              type="button"
              onClick={() => setView('table')}
              className={`px-3 py-1 rounded-md cursor-pointer ${
                view === 'table' ? 'bg-white dark:bg-[#0B0F24]/85 shadow-sm font-medium' : 'text-slate-500'
              }`}
            >
              Table
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="h-9 px-4 rounded-lg sv-neon-btn text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Application</span>
          </button>
        </div>
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filter by company or job title…"
        className="w-full max-w-sm h-9 px-3 rounded-lg bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] text-xs"
      />

      {view === 'kanban' ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STATUSES.map((col) => {
            const colItems = filtered.filter((a) => a.status === col);
            return (
              <div
                key={col}
                className="min-w-[240px] w-[240px] shrink-0 rounded-xl bg-slate-100/70 dark:bg-[#0B0F24]/85/70 border border-slate-200 dark:border-indigo-400/18 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-semibold">{col}</h3>
                  <span className="text-xs text-slate-500 tabular-nums">{colItems.length}</span>
                </div>
                <div className="space-y-2">
                  {colItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-lg bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-indigo-400/18 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{item.jobTitle}</p>
                          <p className="text-[11px] text-slate-500 truncate">{item.company}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => remove(item.id)}
                          aria-label="Delete application"
                          className="text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {item.appliedDate}
                        {item.interviewDate ? ` · Int: ${item.interviewDate}` : ''}
                      </p>
                      <select
                        value={item.status}
                        onChange={(e) => changeStatus(item.id, e.target.value as ApplicationStatus)}
                        className="w-full h-7 px-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-[11px]"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-indigo-400/18 text-left text-slate-500">
                <th className="py-3 px-4 font-medium">Company</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Applied</th>
                <th className="py-3 px-4 font-medium">Interview</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id} className="border-b last:border-b-0 border-slate-100 dark:border-indigo-400/18">
                  <td className="py-2.5 px-4 font-medium">{a.company}</td>
                  <td className="py-2.5 px-4">{a.jobTitle}</td>
                  <td className="py-2.5 px-4">
                    <select
                      value={a.status}
                      onChange={(e) => changeStatus(a.id, e.target.value as ApplicationStatus)}
                      className="h-7 px-2 rounded bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-4 tabular-nums text-slate-500">{a.appliedDate}</td>
                  <td className="py-2.5 px-4 tabular-nums text-slate-500">{a.interviewDate || '—'}</td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => remove(a.id)}
                      className="text-rose-500 cursor-pointer"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={addApplication}
            className="w-full max-w-md rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] p-6 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold">Track new application</h3>
              <button type="button" onClick={() => setShowForm(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company name"
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
            />
            <input
              required
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Job title"
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
                className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={appliedDate}
                onChange={(e) => setAppliedDate(e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
              />
              <input
                type="date"
                value={interviewDate}
                onChange={(e) => setInterviewDate(e.target.value)}
                placeholder="Interview date"
                className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
              />
              <input
                value={salaryRange}
                onChange={(e) => setSalaryRange(e.target.value)}
                placeholder="Compensation range"
                className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
              />
            </div>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes, contacts, or follow-up details…"
              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
            />
            <button
              type="submit"
              className="w-full h-9 rounded-lg sv-neon-btn text-white text-xs font-medium cursor-pointer"
            >
              Save Application
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
