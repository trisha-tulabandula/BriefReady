// Consistent status & category pill badges used across every BriefReady screen.
// Confirmed = calm green | Unclear = warm amber | Missing = muted grey | Needs Review = warning rose
const BADGE_STYLES = {
  Confirmed: 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200',
  Unclear: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200',
  Missing: 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-300',
  'Needs Review': 'bg-rose-50 text-rose-800 ring-1 ring-inset ring-rose-300',
  Vague: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200',
  Constraint: 'bg-lavender-100 text-plum-900 ring-1 ring-inset ring-lavender-200',
  Responsibility: 'bg-ivory-100 text-plum-950 ring-1 ring-inset ring-ivory-200',
  High: 'bg-plum-900 text-ivory-50',
  Critical: 'bg-plum-900 text-ivory-50',
  Medium: 'bg-lavender-100 text-plum-800',
  Important: 'bg-lavender-100 text-plum-800',
  Low: 'bg-ivory-100 text-plum-900',
  Optional: 'bg-ivory-100 text-plum-900',
};

const DOT_STYLES = {
  Confirmed: 'bg-emerald-600',
  Unclear: 'bg-amber-500',
  Missing: 'bg-slate-500',
  'Needs Review': 'bg-rose-600',
  Vague: 'bg-amber-500',
};

export default function StatusBadge({ status, showDot = false }) {
  const styleClass =
    BADGE_STYLES[status] ||
    'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200';
  const dotClass = DOT_STYLES[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${styleClass}`}
    >
      {showDot && dotClass && (
        <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
      )}
      {status}
    </span>
  );
}
