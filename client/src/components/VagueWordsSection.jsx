import SectionCard from './SectionCard.jsx';
import StatusBadge from './StatusBadge.jsx';
import EvidenceSnippet from './EvidenceSnippet.jsx';

// Displays vague words and ambiguous phrasing extracted from the submitted request.
export default function VagueWordsSection({ items, selectedId, onSelect }) {
  return (
    <SectionCard
      id="section-vague"
      title="Vague Words & Ambiguous Phrases"
      subtitle="Subjective or open-ended wording that can cause mismatched expectations."
      count={items.length}
      countTone="unclear"
    >
      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-ws-border bg-white px-4 py-3 text-xs italic text-ws-muted">
          No vague words or ambiguous phrases were detected in this request.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isSelected = selectedId === item.id;
            const isFlagged = Boolean(item.needsReview || item.evidenceVerified === false);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  onSelect({ ...item, label: 'Vague Phrase', title: `"${item.phrase}"` })
                }
                aria-pressed={isSelected}
                className={`w-full rounded-r-2xl rounded-l-md border border-l-[3px] p-4 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-600 ${
                  isFlagged ? 'border-l-rose-500' : 'border-l-amber-500'
                } ${
                  isSelected
                    ? isFlagged
                      ? 'border-rose-300 bg-rose-50/40 ring-1 ring-rose-200'
                      : 'border-amber-300 bg-amber-50/40 ring-1 ring-amber-200'
                    : 'border-ws-border bg-white hover:border-amber-300 hover:bg-ws-bg/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-lg bg-amber-100/80 px-2.5 py-0.5 text-sm font-semibold text-amber-950">
                    &ldquo;{item.phrase}&rdquo;
                  </span>
                  <StatusBadge status={isFlagged ? 'Needs Review' : 'Vague'} showDot />
                </div>

                <p className="mt-2 text-xs leading-relaxed text-ws-ink/85">
                  <span className="font-semibold text-plum-900">Why it&rsquo;s risky: </span>
                  {item.issue}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ws-muted">
                  <span className="font-semibold text-plum-600">Suggested check: </span>
                  {item.clarification}
                </p>
                {item.suggestedQuestion && (
                  <p className="mt-1 text-xs leading-relaxed text-ws-ink/80">
                    <span className="font-semibold text-plum-900">Ask client: </span>
                    {item.suggestedQuestion}
                  </p>
                )}

                <EvidenceSnippet
                  evidence={item.evidence}
                  status="Unclear"
                  needsReview={item.needsReview}
                  evidenceVerified={item.evidenceVerified}
                  reviewReason={item.reviewReason}
                />
              </button>
            );
          })}
        </div>
      )}
    </SectionCard>
  );
}
