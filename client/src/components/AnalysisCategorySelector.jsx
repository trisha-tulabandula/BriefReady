// Interactive top category selector for the Analysis Results Workspace.
// Displays live counts for Confirmed, Unclear, Missing, Vague, and Needs Review
// with distinct selected states and horizontal scroll on narrow mobile viewports.

const CATEGORY_THEMES = {
  confirmed: {
    dot: 'bg-emerald-600',
    accentBar: 'border-t-emerald-500',
    selected: 'border-emerald-400 bg-emerald-50/75 ring-2 ring-emerald-200/80 shadow-sm',
    idle: 'border-ws-border bg-ws-surface hover:border-emerald-300 hover:bg-emerald-50/35',
    countSelected: 'text-emerald-900',
    labelSelected: 'text-emerald-800',
  },
  unclear: {
    dot: 'bg-amber-500',
    accentBar: 'border-t-amber-500',
    selected: 'border-amber-400 bg-amber-50/80 ring-2 ring-amber-200/80 shadow-sm',
    idle: 'border-ws-border bg-ws-surface hover:border-amber-300 hover:bg-amber-50/35',
    countSelected: 'text-amber-900',
    labelSelected: 'text-amber-800',
  },
  missing: {
    dot: 'bg-rose-400',
    accentBar: 'border-t-rose-400',
    selected: 'border-rose-300 bg-[#FBF2F6] ring-2 ring-rose-200/70 shadow-sm',
    idle: 'border-ws-border bg-ws-surface hover:border-rose-300 hover:bg-[#FAF4F7]',
    countSelected: 'text-rose-900',
    labelSelected: 'text-rose-800',
  },
  vague: {
    dot: 'bg-plum-600',
    accentBar: 'border-t-plum-600',
    selected: 'border-plum-600/60 bg-ws-section ring-2 ring-lavender-300/75 shadow-sm',
    idle: 'border-ws-border bg-ws-surface hover:border-plum-600/40 hover:bg-ws-section/60',
    countSelected: 'text-plum-900',
    labelSelected: 'text-plum-700',
  },
  needsReview: {
    dot: 'bg-rose-600',
    accentBar: 'border-t-rose-600',
    selected: 'border-rose-400 bg-rose-50/90 ring-2 ring-rose-200 shadow-sm',
    idle: 'border-ws-border bg-ws-surface hover:border-rose-300 hover:bg-rose-50/40',
    countSelected: 'text-rose-900',
    labelSelected: 'text-rose-700',
  },
};

export default function AnalysisCategorySelector({
  categories,
  selectedCategory,
  onSelectCategory,
}) {
  return (
    <div
      role="tablist"
      aria-label="Analysis categories"
      className="flex gap-2.5 overflow-x-auto pb-1.5 lg:grid lg:grid-cols-5 lg:gap-3 lg:overflow-visible lg:pb-0"
    >
      {categories.map((category) => {
        const isSelected = selectedCategory === category.id;
        const theme = CATEGORY_THEMES[category.id] || CATEGORY_THEMES.vague;

        return (
          <button
            key={category.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onSelectCategory(category.id)}
            className={`group flex min-w-[140px] shrink-0 flex-col justify-between rounded-2xl border border-t-[3px] px-4 py-3.5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-600 lg:min-w-0 ${
              theme.accentBar
            } ${isSelected ? theme.selected : theme.idle}`}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${theme.dot}`}
                  aria-hidden="true"
                />
                <span
                  className={`text-xs font-bold tracking-tight whitespace-nowrap ${
                    isSelected ? theme.labelSelected : 'text-plum-900'
                  }`}
                >
                  {category.label}
                </span>
              </span>

              <svg
                className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                  isSelected
                    ? 'translate-x-0.5 text-plum-900'
                    : 'text-ws-muted/60 group-hover:translate-x-0.5 group-hover:text-plum-600'
                }`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </div>

            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span
                className={`font-display text-2xl font-semibold tabular-nums leading-none ${
                  isSelected ? theme.countSelected : 'text-plum-900'
                }`}
              >
                {category.count}
              </span>
              <span className="truncate text-[10.5px] font-medium text-ws-muted">
                {isSelected ? 'Viewing' : category.hint}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
