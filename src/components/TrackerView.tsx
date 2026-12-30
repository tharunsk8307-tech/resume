import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { GripVertical, Pencil, Plus, Trash2, X } from 'lucide-react';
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

const STATUS_ACCENTS: Record<ApplicationStatus, string> = {
  Interested: 'bg-slate-400',
  Applied: 'bg-blue-400',
  Screening: 'bg-cyan-400',
  Interview: 'bg-violet-400',
  Offer: 'bg-amber-400',
  Rejected: 'bg-rose-400',
  Accepted: 'bg-emerald-400',
};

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

  // Drag-and-drop state
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ApplicationStatus | null>(null);

  // Edit drawer state
  const [editing, setEditing] = useState<JobApplicationRecord | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  // Add form state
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
    try {
      await apiPut(`/api/applications/${id}`, { status: nextStatus });
      await onRefresh();
      onNotify(`Moved to ${nextStatus}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.company.trim() || !editing.jobTitle.trim()) return;
    setEditSaving(true);
    try {
      await apiPut(`/api/applications/${editing.id}`, {
        company: editing.company.trim(),
        jobTitle: editing.jobTitle.trim(),
        status: editing.status,
        appliedDate: editing.appliedDate,
        interviewDate: editing.interviewDate,
        reminderDate: editing.reminderDate,
        salaryRange: editing.salaryRange,
        notes: editing.notes,
        jobDescription: editing.jobDescription,
      });
      setEditing(null);
      await onRefresh();
      onNotify('Application updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save changes.');
    } finally {
      setEditSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await apiDelete(`/api/applications/${id}`);
      if (editing?.id === id) setEditing(null);
      await onRefresh();
      onNotify('Application removed.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete application.');
    }
  };

  const handleDropOnColumn = async (targetStatus: ApplicationStatus) => {
    const id = draggingId;
    setDragOverCol(null);
    setDraggingId(null);
    if (!id) return;
    const item = applications.find((a) => a.id === id);
    if (!item || item.status === targetStatus) return;
    await changeStatus(id, targetStatus);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Job Application Tracker</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Drag cards across hiring stages or tap any application to open its edit drawer.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex p-1 rounded-lg bg-slate-100 dark:bg-white/[0.06] text-xs">
            <button
              type="button"
              onClick={() => setView('kanban')}
              className={`px-3 py-1 rounded-md cursor-pointer transition-all ${
                view === 'kanban'
                  ? 'bg-white dark:bg-[#0B0F24]/85 shadow-sm font-medium'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              Board
            </button>
            <button
              type="button"
              onClick={() => setView('table')}
              className={`px-3 py-1 rounded-md cursor-pointer transition-all ${
                view === 'table'
                  ? 'bg-white dark:bg-[#0B0F24]/85 shadow-sm font-medium'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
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
        className="w-full max-w-sm h-9 px-3 rounded-lg bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm text-xs"
      />

      <AnimatePresence mode="wait">
        {view === 'kanban' ? (
          <motion.div
            key="kanban"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory"
          >
            {STATUSES.map((col) => {
              const colItems = filtered.filter((a) => a.status === col);
              const isDropActive = dragOverCol === col && draggingId !== null;
              return (
                <div
                  key={col}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverCol !== col) setDragOverCol(col);
                  }}
                  onDragLeave={() => {
                    if (dragOverCol === col) setDragOverCol(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOnColumn(col);
                  }}
                  className={`min-w-[252px] w-[252px] shrink-0 snap-start rounded-xl border p-3 space-y-2.5 transition-all duration-200 ${
                    isDropActive
                      ? 'border-violet-400 ring-2 ring-violet-400/40 bg-violet-500/10'
                      : 'bg-slate-100/70 dark:bg-[#0B0F24]/70 border-slate-200 dark:border-indigo-400/18'
                  }`}
                >
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${STATUS_ACCENTS[col]}`} />
                      <h3 className="text-xs font-semibold">{col}</h3>
                    </div>
                    <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-white/70 dark:bg-white/[0.06] text-slate-500 tabular-nums">
                      {colItems.length}
                    </span>
                  </div>

                  <div className="space-y-2 min-h-[60px]">
                    {colItems.length === 0 && (
                      <div className="rounded-lg border border-dashed border-slate-300/70 dark:border-indigo-400/15 py-5 text-center text-[11px] text-slate-400">
                        Drop card here
                      </div>
                    )}
                    {colItems.map((item) => {
                      const isDragging = draggingId === item.id;
                      return (
                        <div
                          key={item.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', item.id);
                            e.dataTransfer.effectAllowed = 'move';
                            setDraggingId(item.id);
                          }}
                          onDragEnd={() => {
                            setDraggingId(null);
                            setDragOverCol(null);
                          }}
                          onClick={() => setEditing({ ...item })}
                          className={`group sv-card-hover p-3 rounded-lg bg-white dark:bg-[#0B1120] border space-y-2 cursor-pointer transition-all ${
                            isDragging
                              ? 'opacity-50 scale-[0.98] border-violet-400'
                              : 'border-slate-200 dark:border-indigo-400/18 hover:border-violet-400/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <div className="flex items-start gap-1.5 min-w-0">
                              <GripVertical className="w-3.5 h-3.5 text-slate-400/70 mt-0.5 shrink-0 hidden sm:block cursor-grab" />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold truncate">{item.jobTitle}</p>
                                <p className="text-[11px] text-slate-500 truncate">{item.company}</p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                remove(item.id);
                              }}
                              aria-label="Delete application"
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-400 tabular-nums">
                            <span>{item.appliedDate}</span>
                            {item.interviewDate && (
                              <span className="text-violet-400 font-medium">Int: {item.interviewDate}</span>
                            )}
                          </div>

                          {item.salaryRange && (
                            <p className="text-[11px] text-emerald-500/90 font-medium truncate">
                              {item.salaryRange}
                            </p>
                          )}

                          <select
                            value={item.status}
                            onClick={(e) => e.stopPropagation()}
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
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </motion.div>
        ) : (
          <motion.div
            key="table"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm overflow-x-auto"
          >
            <table className="w-full text-xs min-w-[620px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-indigo-400/18 text-left text-slate-500">
                  <th className="py-3 px-4 font-medium">Company</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Applied</th>
                  <th className="py-3 px-4 font-medium">Interview</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => setEditing({ ...a })}
                    className="border-b last:border-b-0 border-slate-100 dark:border-indigo-400/18 hover:bg-slate-50/70 dark:hover:bg-white/[0.03] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4 font-medium">{a.company}</td>
                    <td className="py-2.5 px-4">{a.jobTitle}</td>
                    <td className="py-2.5 px-4" onClick={(e) => e.stopPropagation()}>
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
                    <td className="py-2.5 px-4 text-right space-x-3" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setEditing({ ...a })}
                        className="text-violet-500 hover:text-violet-400 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(a.id)}
                        className="text-rose-500 hover:text-rose-400 cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Application Modal */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowForm(false)}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={addApplication}
              className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B0F24]/95 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-2xl p-6 space-y-3"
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                  aria-label="Interview date"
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
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide-Over Edit Drawer */}
      <AnimatePresence>
        {editing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setEditing(null)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end"
          >
            <motion.form
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={saveEdit}
              className="w-full max-w-md h-full bg-white dark:bg-[#0B0F24]/95 dark:backdrop-blur-xl border-l border-slate-200 dark:border-indigo-400/20 shadow-2xl flex flex-col"
            >
              <div className="px-6 py-4 border-b border-slate-200 dark:border-indigo-400/18 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-semibold">Edit application</h3>
                  <p className="text-[11px] text-slate-500 truncate">{editing.company}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  aria-label="Close edit drawer"
                  className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
                <div className="space-y-1">
                  <label className="text-slate-500 font-medium">Company name</label>
                  <input
                    required
                    value={editing.company}
                    onChange={(e) => setEditing({ ...editing, company: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-slate-500 font-medium">Job title</label>
                  <input
                    required
                    value={editing.jobTitle}
                    onChange={(e) => setEditing({ ...editing, jobTitle: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-slate-500 font-medium">Stage</label>
                    <select
                      value={editing.status}
                      onChange={(e) =>
                        setEditing({ ...editing, status: e.target.value as ApplicationStatus })
                      }
                      className="w-full h-10 px-2.5 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-500 font-medium">Compensation</label>
                    <input
                      value={editing.salaryRange || ''}
                      onChange={(e) => setEditing({ ...editing, salaryRange: e.target.value })}
                      placeholder="e.g. $130k–$155k"
                      className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-slate-500 font-medium">Applied</label>
                    <input
                      type="date"
                      value={editing.appliedDate || ''}
                      onChange={(e) => setEditing({ ...editing, appliedDate: e.target.value })}
                      className="w-full h-10 px-2 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-500 font-medium">Interview</label>
                    <input
                      type="date"
                      value={editing.interviewDate || ''}
                      onChange={(e) => setEditing({ ...editing, interviewDate: e.target.value })}
                      className="w-full h-10 px-2 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-500 font-medium">Follow-up</label>
                    <input
                      type="date"
                      value={editing.reminderDate || ''}
                      onChange={(e) => setEditing({ ...editing, reminderDate: e.target.value })}
                      className="w-full h-10 px-2 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-500 font-medium">Notes & contacts</label>
                  <textarea
                    rows={4}
                    value={editing.notes || ''}
                    onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                    placeholder="Recruiter name, interview feedback, next steps…"
                    className="w-full p-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-slate-500 font-medium">Job description snippet</label>
                  <textarea
                    rows={5}
                    value={editing.jobDescription || ''}
                    onChange={(e) => setEditing({ ...editing, jobDescription: e.target.value })}
                    placeholder="Paste key requirements or job link for quick reference…"
                    className="w-full p-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20"
                  />
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-200 dark:border-indigo-400/18 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => remove(editing.id)}
                  className="h-9 px-3 rounded-lg text-rose-500 hover:bg-rose-500/10 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="h-9 px-4 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-xs font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editSaving}
                    className="h-9 px-5 rounded-full sv-neon-btn text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {editSaving ? 'Saving…' : 'Save changes'}
                  </button>
                </div>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
