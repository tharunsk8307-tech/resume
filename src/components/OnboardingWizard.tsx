import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, ArrowRight, ArrowLeft } from 'lucide-react';
import type { CareerStage, UserProfile } from '../shared/types.ts';

const CAREER_STAGES: CareerStage[] = [
  'Student',
  'Fresher',
  'Intern',
  'Experienced professional',
  'Career switcher',
  'Freelancer',
  'Executive',
];

const DESIGN_STYLES = [
  { id: 'ats', label: 'ATS-First Minimal', desc: 'Single-column clarity tuned for applicant tracking systems' },
  { id: 'modern', label: 'Modern Structured', desc: 'Clean accents, crisp grids, and balanced hierarchy' },
  { id: 'editorial', label: 'Editorial Serif', desc: 'Refined serif headings suited for leadership and design' },
  { id: 'executive', label: 'Executive Split', desc: 'Rail layouts separating contact metadata and impact' },
];

export function OnboardingWizard({
  user,
  onComplete,
}: {
  user: UserProfile;
  onComplete: (patch: Partial<UserProfile>) => Promise<void>;
}) {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const [fullName, setFullName] = useState(user.fullName || '');
  const [careerStage, setCareerStage] = useState(user.careerStage || '');
  const [education, setEducation] = useState(user.education || '');
  const [experienceYears, setExperienceYears] = useState(user.experienceYears || '');
  const [targetJobTitle, setTargetJobTitle] = useState(user.targetJobTitle || '');
  const [industry, setIndustry] = useState(user.industry || '');
  const [skillsInput, setSkillsInput] = useState((user.skills ?? []).join(', '));
  const [careerGoals, setCareerGoals] = useState(user.careerGoals || '');
  const [designPreference, setDesignPreference] = useState(user.designPreference || 'modern');

  const finish = async () => {
    setSaving(true);
    try {
      const skills = skillsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await onComplete({
        fullName: fullName.trim() || user.fullName,
        careerStage,
        education,
        experienceYears,
        targetJobTitle,
        industry,
        skills,
        careerGoals,
        designPreference,
        onboardingCompleted: true,
      });
      setDone(true);
    } finally {
      setSaving(false);
    }
  };

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#090E1C] text-white p-6">
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="max-w-md w-full text-center space-y-5 p-10 rounded-xl border border-slate-800 bg-slate-900/60"
        >
          <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 mx-auto flex items-center justify-center">
            <Check className="w-6 h-6 text-emerald-400" />
          </div>
          <h2 className="font-display text-2xl font-semibold">Workspace configured</h2>
          <p className="text-sm text-slate-400">
            Your profile is saved. You can update these details anytime inside Settings.
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#050714] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6 relative overflow-hidden">
      <div className="hidden dark:block sv-ambient-orb pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-violet-600/20 blur-[120px]" />
      <div className="hidden dark:block sv-ambient-orb-slow pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-blue-600/18 blur-[120px]" />
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-2xl bg-white dark:bg-[#0B0F24]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-indigo-400/20 shadow-sm dark:shadow-[0_12px_40px_-22px_rgba(124,58,237,0.35)] rounded-xl p-8 sm:p-10 space-y-8"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Setup step {step + 1} of 3
            </p>
            <h1 className="font-display text-2xl font-semibold tracking-tight">
              {step === 0 && 'Tell us about your career stage'}
              {step === 1 && 'Define your target role & skills'}
              {step === 2 && 'Choose your resume aesthetic'}
            </h1>
          </div>
          <button
            type="button"
            onClick={finish}
            disabled={saving}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Skip for now
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <motion.div
                initial={false}
                animate={{ scaleX: i <= step ? 1 : 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformOrigin: 'left' }}
                className="h-full w-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400"
              />
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.18 }}
            className="space-y-5 min-h-[260px]"
          >
            {step === 0 && (
              <>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Full name
                    </label>
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Experience level
                    </label>
                    <input
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      placeholder="e.g. 0–1 years, 4 years, 10+ years"
                      className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-sm"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Career stage
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {CAREER_STAGES.map((stage) => (
                      <motion.button
                        type="button"
                        key={stage}
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setCareerStage(stage)}
                        className={`px-3 py-2.5 text-left text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          careerStage === stage
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:border-indigo-400 dark:text-indigo-200'
                            : 'border-slate-200 dark:border-indigo-400/18 hover:bg-slate-50 dark:hover:bg-white/[0.06]/60'
                        }`}
                      >
                        {stage}
                      </motion.button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Highest education
                  </label>
                  <input
                    value={education}
                    onChange={(e) => setEducation(e.target.value)}
                    placeholder="e.g. B.Tech in Computer Science, MBA"
                    className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-sm"
                  />
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Target job title
                    </label>
                    <input
                      value={targetJobTitle}
                      onChange={(e) => setTargetJobTitle(e.target.value)}
                      placeholder="e.g. Senior Frontend Engineer"
                      className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Industry
                    </label>
                    <input
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      placeholder="e.g. FinTech, AI, Healthcare"
                      className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-sm"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Technical skills (comma-separated)
                  </label>
                  <input
                    value={skillsInput}
                    onChange={(e) => setSkillsInput(e.target.value)}
                    placeholder="TypeScript, React, Python, PostgreSQL, Docker"
                    className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Career goals
                  </label>
                  <textarea
                    rows={4}
                    value={careerGoals}
                    onChange={(e) => setCareerGoals(e.target.value)}
                    placeholder="What kinds of roles, teams, or impact are you targeting next?"
                    className="w-full p-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-indigo-300/20 text-sm"
                  />
                </div>
              </>
            )}

            {step === 2 && (
              <div className="grid sm:grid-cols-2 gap-3">
                {DESIGN_STYLES.map((item) => (
                  <motion.button
                    type="button"
                    key={item.id}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setDesignPreference(item.id)}
                    className={`p-4 text-left rounded-lg border transition-colors cursor-pointer space-y-1.5 ${
                      designPreference === item.id
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-500/15 dark:border-indigo-400'
                        : 'border-slate-200 dark:border-indigo-400/18 hover:bg-slate-50 dark:hover:bg-white/[0.06]/50'
                    }`}
                  >
                    <p className="font-display text-sm font-semibold">{item.label}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {item.desc}
                    </p>
                  </motion.button>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-indigo-400/18">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
            className="h-10 px-4 rounded-lg border border-slate-200 dark:border-indigo-300/20 text-sm font-medium flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          {step < 2 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="h-10 px-5 rounded-lg sv-neon-btn text-white text-sm font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={finish}
              disabled={saving}
              className="h-10 px-5 rounded-lg sv-neon-btn text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Enter Studio'}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
