export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`sv-skeleton rounded-lg ${className}`} />;
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading dashboard">
      {/* Hero banner skeleton */}
      <div className="rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 p-7 sm:p-10 min-h-[250px] flex flex-col justify-center gap-5">
        <SkeletonBlock className="h-6 w-28 rounded-full" />
        <div className="space-y-3 max-w-xl">
          <SkeletonBlock className="h-9 w-3/4 rounded-xl" />
          <SkeletonBlock className="h-4 w-full" />
          <SkeletonBlock className="h-4 w-5/6" />
        </div>
        <div className="flex gap-3 pt-1">
          <SkeletonBlock className="h-11 w-48 rounded-full" />
          <SkeletonBlock className="h-11 w-40 rounded-full" />
        </div>
      </div>

      {/* 5 KPI cards skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="p-4 rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 space-y-4 min-h-[124px]"
          >
            <div className="flex items-start gap-3">
              <SkeletonBlock className="w-10 h-10 rounded-xl shrink-0" />
              <div className="flex-1 space-y-2 pt-0.5">
                <SkeletonBlock className="h-3 w-20" />
                <SkeletonBlock className="h-6 w-12" />
              </div>
            </div>
            <div className="flex items-end justify-between gap-2">
              <SkeletonBlock className="h-3 w-16" />
              <SkeletonBlock className="h-8 w-20 rounded-md" />
            </div>
          </div>
        ))}
      </div>

      {/* Analytics cards skeleton */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <SkeletonBlock className="w-9 h-9 rounded-xl" />
              <div className="space-y-1.5">
                <SkeletonBlock className="h-4 w-36" />
                <SkeletonBlock className="h-3 w-48" />
              </div>
            </div>
            <SkeletonBlock className="h-3.5 w-20" />
          </div>
          <SkeletonBlock className="h-56 w-full rounded-xl" />
        </div>

        <div className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <SkeletonBlock className="w-9 h-9 rounded-xl" />
              <div className="space-y-1.5">
                <SkeletonBlock className="h-4 w-32" />
                <SkeletonBlock className="h-3 w-40" />
              </div>
            </div>
            <SkeletonBlock className="h-3.5 w-12" />
          </div>
          <div className="flex flex-col items-center justify-center py-4 space-y-4">
            <SkeletonBlock className="w-32 h-32 rounded-full" />
            <SkeletonBlock className="h-3 w-44" />
            <SkeletonBlock className="h-9 w-40 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function WorkspaceSkeleton({ label = 'Loading Skillvex…' }: { label?: string }) {
  return (
    <div
      className="min-h-screen flex bg-[#F4F6FB] dark:bg-[#050714] text-slate-900 dark:text-slate-100"
      role="status"
      aria-label={label}
    >
      {/* Sidebar skeleton */}
      <aside className="hidden lg:block w-64 shrink-0 p-3 sticky top-0 h-screen">
        <div className="h-full rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 p-4 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center gap-3 px-2 pt-1">
              <SkeletonBlock className="w-10 h-10 rounded-xl shrink-0" />
              <div className="space-y-1.5 flex-1">
                <SkeletonBlock className="h-4 w-24" />
                <SkeletonBlock className="h-2.5 w-16" />
              </div>
            </div>
            <div className="space-y-2">
              {Array.from({ length: 9 }).map((_, i) => (
                <SkeletonBlock key={i} className="h-9 w-full rounded-xl" />
              ))}
            </div>
          </div>
          <div className="p-3 rounded-2xl border border-slate-200 dark:border-indigo-400/15 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <SkeletonBlock className="w-9 h-9 rounded-full shrink-0" />
              <div className="space-y-1.5 flex-1">
                <SkeletonBlock className="h-3 w-20" />
                <SkeletonBlock className="h-2.5 w-28" />
              </div>
            </div>
            <SkeletonBlock className="h-8 w-full rounded-lg" />
          </div>
        </div>
      </aside>

      {/* Main area skeleton */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200/80 dark:border-indigo-400/15 bg-white/80 dark:bg-[#070A1A]/75 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <SkeletonBlock className="w-5 h-5 rounded-md" />
            <SkeletonBlock className="h-3.5 w-36" />
          </div>
          <div className="flex items-center gap-2.5">
            <SkeletonBlock className="h-9 w-16 rounded-full" />
            <SkeletonBlock className="h-9 w-9 rounded-full" />
            <SkeletonBlock className="h-9 w-28 rounded-full" />
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <DashboardSkeleton />
        </main>
      </div>
    </div>
  );
}

export function TemplatesGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5" role="status" aria-label="Loading templates">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 overflow-hidden"
        >
          <SkeletonBlock className="h-56 w-full rounded-none" />
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <SkeletonBlock className="h-4 w-2/3" />
              <SkeletonBlock className="h-5 w-12 rounded-full" />
            </div>
            <SkeletonBlock className="h-3 w-1/2" />
            <div className="flex items-center justify-between pt-1">
              <SkeletonBlock className="h-3 w-16" />
              <SkeletonBlock className="h-8 w-24 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AtsResultSkeleton() {
  return (
    <div className="grid lg:grid-cols-12 gap-6" role="status" aria-label="Analyzing resume">
      <div className="lg:col-span-8 space-y-6">
        <div className="p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 space-y-5">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <SkeletonBlock className="h-3.5 w-32" />
              <SkeletonBlock className="h-10 w-24 rounded-xl" />
            </div>
            <SkeletonBlock className="h-9 w-36 rounded-full" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-white/[0.06]">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <div className="flex justify-between">
                  <SkeletonBlock className="h-3 w-28" />
                  <SkeletonBlock className="h-3 w-12" />
                </div>
                <SkeletonBlock className="h-2 w-full rounded-full" />
                <SkeletonBlock className="h-2.5 w-5/6" />
              </div>
            ))}
          </div>
        </div>
        <div className="p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 space-y-3">
          <SkeletonBlock className="h-4 w-52" />
          <SkeletonBlock className="h-12 w-full rounded-xl" />
          <SkeletonBlock className="h-12 w-full rounded-xl" />
        </div>
      </div>
      <div className="lg:col-span-4 space-y-6">
        <div className="p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 space-y-3">
          <SkeletonBlock className="h-4 w-32" />
          <SkeletonBlock className="h-3 w-full" />
          <SkeletonBlock className="h-3 w-4/5" />
        </div>
        <div className="p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 space-y-2.5">
          <SkeletonBlock className="h-4 w-40" />
          <SkeletonBlock className="h-3 w-full" />
          <SkeletonBlock className="h-3 w-11/12" />
          <SkeletonBlock className="h-3 w-5/6" />
        </div>
      </div>
    </div>
  );
}

export function AdminSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading administration metrics">
      <div className="space-y-2">
        <SkeletonBlock className="h-7 w-44" />
        <SkeletonBlock className="h-4 w-72" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="p-5 rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 space-y-2"
          >
            <SkeletonBlock className="h-3 w-24" />
            <SkeletonBlock className="h-7 w-14" />
          </div>
        ))}
      </div>
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-5 rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 space-y-3">
          <SkeletonBlock className="h-4 w-28" />
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-11 w-full rounded-xl" />
          ))}
        </div>
        <div className="lg:col-span-5 space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 space-y-3">
            <SkeletonBlock className="h-4 w-36" />
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-4 w-full" />
            ))}
          </div>
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 space-y-3">
            <SkeletonBlock className="h-4 w-32" />
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-4 w-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function InlineCardSkeleton({ rows = 4, label = 'Generating…' }: { rows?: number; label?: string }) {
  return (
    <div
      className="p-6 rounded-2xl bg-white dark:bg-[#0B0F24]/80 border border-slate-200 dark:border-indigo-400/20 space-y-4"
      role="status"
      aria-label={label}
    >
      <div className="flex items-center justify-between gap-4">
        <SkeletonBlock className="h-5 w-48" />
        <SkeletonBlock className="h-8 w-16 rounded-xl" />
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <SkeletonBlock
            key={i}
            className={`h-3.5 ${i % 2 === 0 ? 'w-full' : 'w-4/5'}`}
          />
        ))}
      </div>
    </div>
  );
}

export function PublicResumeSkeleton() {
  return (
    <div className="min-h-screen bg-slate-100 py-10 px-4" role="status" aria-label="Loading shared resume">
      <div className="max-w-[820px] mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <SkeletonBlock className="h-4 w-40" />
          <SkeletonBlock className="h-9 w-36 rounded-lg" />
        </div>
        <div className="bg-white rounded-xl p-10 shadow-sm space-y-6">
          <div className="space-y-2.5 border-b border-slate-100 pb-6">
            <SkeletonBlock className="h-8 w-64" />
            <SkeletonBlock className="h-4 w-48" />
            <SkeletonBlock className="h-3 w-80" />
          </div>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <SkeletonBlock className="h-4 w-32" />
              <SkeletonBlock className="h-3 w-full" />
              <SkeletonBlock className="h-3 w-11/12" />
              <SkeletonBlock className="h-3 w-3/4" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PublicPortfolioSkeleton() {
  return (
    <div className="min-h-screen bg-[#050714] text-slate-100" role="status" aria-label="Loading portfolio">
      <main className="max-w-4xl mx-auto px-6 py-16 space-y-12">
        <div className="space-y-4">
          <SkeletonBlock className="h-12 w-72 rounded-xl" />
          <SkeletonBlock className="h-5 w-56" />
          <SkeletonBlock className="h-4 w-full max-w-xl" />
          <SkeletonBlock className="h-4 w-2/3 max-w-lg" />
        </div>
        <div className="grid sm:grid-cols-2 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="p-6 rounded-2xl bg-[#0B0F24]/80 border border-indigo-400/20 space-y-3"
            >
              <SkeletonBlock className="h-5 w-40" />
              <SkeletonBlock className="h-3 w-full" />
              <SkeletonBlock className="h-3 w-4/5" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
