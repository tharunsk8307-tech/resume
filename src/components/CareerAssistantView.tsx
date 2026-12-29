import { useState } from 'react';
import { motion } from 'framer-motion';
import { apiPost } from '../lib/api.ts';
import { InlineCardSkeleton } from './Skeletons.tsx';
import type { CareerPlanRecord, UserProfile } from '../shared/types.ts';

export function CareerAssistantView({
  user,
  plans,
  onNewPlan,
  onNotify,
}: {
  user: UserProfile;
  plans: CareerPlanRecord[];
  onNewPlan: (p: CareerPlanRecord) => void;
  onNotify: (msg: string) => void;
}) {
  const [targetRole, setTargetRole] = useState(user.targetJobTitle || '');
  const [currentSkills, setCurrentSkills] = useState((user.skills ?? []).join(', '));
  const [goals, setGoals] = useState(user.careerGoals || '');
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState<CareerPlanRecord | null>(plans[0] ?? null);

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState('');
  const [coaching, setCoaching] = useState(false);

  const generateRoadmap = async () => {
    if (!targetRole.trim()) {
      onNotify('Enter a target role first.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiPost<{ plan: CareerPlanRecord }>('/api/career/roadmap', {
        targetRole,
        currentSkills,
        goals,
      });
      setActive(res.plan);
      onNewPlan(res.plan);
      onNotify('Career roadmap created.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to generate roadmap.');
    } finally {
      setLoading(false);
    }
  };

  const evaluateAnswer = async () => {
    if (!question.trim() || !answer.trim()) {
      onNotify('Pick or enter a question and write your answer.');
      return;
    }
    setCoaching(true);
    try {
      const res = await apiPost<{ feedback: string }>('/api/career/mock-interview', {
        role: targetRole || user.targetJobTitle,
        question,
        answer,
      });
      setFeedback(res.feedback);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Feedback failed.');
    } finally {
      setCoaching(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">AI Career Assistant</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Generate a structured skill-gap roadmap, project ideas, certifications, and practice mock interviews.
        </p>
      </div>

      <div className="p-6 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] grid sm:grid-cols-4 gap-3 items-end">
        <div className="space-y-1">
          <label className="text-xs text-slate-500">Target role</label>
          <input
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="e.g. ML Engineer"
            className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-slate-500">Current skills</label>
          <input
            value={currentSkills}
            onChange={(e) => setCurrentSkills(e.target.value)}
            placeholder="Python, SQL, React"
            className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-slate-500">Goal / timeline</label>
          <input
            value={goals}
            onChange={(e) => setGoals(e.target.value)}
            placeholder="Transition within 6 months"
            className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
          />
        </div>
        <button
          type="button"
          onClick={generateRoadmap}
          disabled={loading}
          className="h-10 px-5 rounded-lg sv-neon-btn text-white text-sm font-medium cursor-pointer disabled:opacity-60"
        >
          {loading ? 'Building…' : 'Build Roadmap'}
        </button>
      </div>

      {loading && <InlineCardSkeleton rows={7} label="Building personalized career roadmap…" />}

      {!loading && active && (
        <motion.div
          key={active.id}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="grid lg:grid-cols-12 gap-6"
        >
          <div className="lg:col-span-7 space-y-6">
            <div className="sv-card-hover p-6 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] space-y-4">
              <h2 className="font-display text-base font-semibold">Roadmap: {active.targetRole}</h2>
              <div className="space-y-4">
                {active.plan.roadmap.map((phase, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: 0.3,
                      delay: 0.06 + i * 0.07,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="pb-4 last:pb-0 border-b last:border-b-0 border-slate-100 dark:border-indigo-400/18 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-sm font-medium">
                      <span>{phase.phase}</span>
                      <span className="text-xs text-slate-500">{phase.timeframe}</span>
                    </div>
                    <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      {phase.goals.map((g, gi) => (
                        <li key={gi}>– {g}</li>
                      ))}
                    </ul>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="p-6 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] space-y-4">
              <h2 className="font-display text-base font-semibold">Skill gaps & recommended projects</h2>
              <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {active.plan.skillGaps.map((sg, i) => (
                  <div key={i} className="py-2.5 text-xs flex justify-between gap-4">
                    <div>
                      <p className="font-medium text-sm">{sg.skill}</p>
                      <p className="text-slate-500">{sg.reason}</p>
                    </div>
                    <span className="text-slate-500 whitespace-nowrap">{sg.priority}</span>
                  </div>
                ))}
              </div>
              <div className="pt-2 space-y-1">
                <p className="text-xs font-semibold text-slate-500">Project ideas</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{active.plan.projectIdeas.join(' · ')}</p>
              </div>
              <div className="pt-1 space-y-1">
                <p className="text-xs font-semibold text-slate-500">Certifications</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{active.plan.certifications.join(' · ')}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 rounded-xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] space-y-3">
              <h2 className="font-display text-base font-semibold">Mock interview coach</h2>
              <div className="space-y-2">
                <p className="text-xs text-slate-500">Quick-pick a generated question:</p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {[...active.plan.hrQuestions, ...active.plan.technicalQuestions].slice(0, 6).map((q, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setQuestion(q)}
                      className="w-full text-left p-2 rounded-lg text-xs border border-slate-200 dark:border-indigo-400/18 hover:bg-slate-50 dark:hover:bg-white/[0.06]/60 cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Interview question"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
              />
              <textarea
                rows={4}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Type your response here…"
                className="w-full p-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-xs"
              />
              <button
                type="button"
                onClick={evaluateAnswer}
                disabled={coaching}
                className="w-full h-9 rounded-lg sv-neon-btn text-white text-xs font-medium cursor-pointer disabled:opacity-60"
              >
                {coaching ? 'Reviewing…' : 'Get Coaching Feedback'}
              </button>
              {feedback && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-indigo-400/18 text-xs whitespace-pre-line leading-relaxed"
                >
                  {feedback}
                </motion.div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
