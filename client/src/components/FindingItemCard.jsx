import StatusBadge from './StatusBadge.jsx';
import EvidenceSnippet from './EvidenceSnippet.jsx';

// Individual requirement/document panel resting cleanly on the Soft Lavender section surface.
// Never shows conflicting "Confirmed" and "Needs Review" badges together.
export default function FindingItemCard({
  item,
  label,
  title,
  description,
  extraBadges = [],
  isSelected,
  onSelect,
}) {
  const isFlagged = Boolean(item.needsReview || item.evidenceVerified === false);
  const displayStatus = isFlagged ? 'Needs Review' : item.status;
  const isMissing = !isFlagged && item.status === 'Missing';

  const leftBorder = isFlagged
    ? 'border-l-rose-500'
    : item.status === 'Confirmed'
      ? 'border-l-emerald-500'
      : item.status === 'Unclear'
        ? 'border-l-amber-500'
        : 'border-l-rose-300';

  const surfaceClass = isSelected
    ? isFlagged
      ? 'border-rose-300 bg-rose-50/45 ring-1 ring-rose-200'
      : item.status === 'Confirmed'
        ? 'border-emerald-300 bg-emerald-50/35 ring-1 ring-emerald-200'
        : item.status === 'Unclear'
          ? 'border-amber-300 bg-amber-50/35 ring-1 ring-amber-200'
          : 'border-rose-300 bg-rose-50/35 ring-1 ring-rose-200'
    : isMissing
      ? 'border-rose-200/70 bg-[#FAF4F7] hover:border-rose-300'
      : 'border-ws-border bg-white hover:border-plum-600/40 hover:bg-ws-bg/40';

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      aria-pressed={isSelected}
      className={`w-full rounded-r-2xl rounded-l-md border border-l-[3px] p-4 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-600 ${leftBorder} ${surfaceClass}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {label && (
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-plum-900/75">
              {label}
            </span>
          )}
          {extraBadges.map((badge) => (
            <StatusBadge key={badge} status={badge} />
          ))}
        </div>

        <StatusBadge status={displayStatus} showDot />
      </div>

      <p className="mt-2 text-sm font-semibold leading-snug text-ws-ink">
        {title}
      </p>

      {isFlagged && item.originalStatus && (
        <p className="mt-1 text-[11px] font-medium text-rose-700">
          Originally labelled {item.originalStatus} — excluded from verified brief until reviewed.
        </p>
      )}

      {description && (
        <p className="mt-1.5 text-xs leading-relaxed text-ws-muted">
          {description}
        </p>
      )}

      <EvidenceSnippet
        evidence={item.evidence}
        status={item.status}
        needsReview={item.needsReview}
        evidenceVerified={item.evidenceVerified}
        reviewReason={item.reviewReason}
      />

      <p
        className={`mt-2.5 text-[11px] font-medium ${
          isSelected ? 'text-plum-600' : 'text-ws-muted/80'
        }`}
      >
        {item.evidence
          ? isSelected
            ? 'Showing quote in Original Request'
            : 'Click to highlight quote in original request'
          : isSelected
            ? 'Verified absent from source — To be confirmed'
            : 'Click to check original request'}
      </p>
    </button>
  );
}
