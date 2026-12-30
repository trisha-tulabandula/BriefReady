// Highlighted document excerpt beneath each finding.
// Missing items keep a soft rose/lavender absence notice (never invent quotes).
export default function EvidenceSnippet({
  evidence,
  status,
  needsReview = false,
  evidenceVerified,
  reviewReason,
}) {
  if (!evidence) {
    return (
      <div className="mt-2.5 rounded-xl border border-dashed border-rose-200 bg-rose-50/40 px-3 py-2 text-xs text-ws-muted">
        <span className="font-semibold text-rose-800/85">Source: </span>
        <span className="italic">
          Not mentioned in original client request — To be confirmed.
        </span>
      </div>
    );
  }

  const isUnverified = needsReview || evidenceVerified === false;

  const accent = isUnverified
    ? 'border-l-rose-500 bg-rose-50/65 text-rose-950'
    : status === 'Confirmed'
      ? 'border-l-emerald-500 bg-emerald-50/50 text-emerald-950'
      : 'border-l-amber-500 bg-amber-50/60 text-amber-950';

  return (
    <div className={`mt-2.5 rounded-r-lg border-l-[3px] px-3 py-2 text-xs leading-relaxed ${accent}`}>
      <span className="font-semibold">Excerpt: </span>
      <span className="italic">&ldquo;{evidence}&rdquo;</span>
      {isUnverified && (
        <p className="mt-1 font-medium text-rose-700">
          Needs review: {reviewReason || 'Quote could not be verified verbatim in the original message.'}
        </p>
      )}
    </div>
  );
}
