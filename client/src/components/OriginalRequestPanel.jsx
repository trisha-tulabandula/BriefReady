import StatusBadge from './StatusBadge.jsx';
import { splitTextByHighlight } from '../utils/highlightText.js';

// Sticky reading sheet displaying the original client request verbatim with exact,
// case-sensitive inline source highlighting inside the Soft Lavender + Purple theme.
export default function OriginalRequestPanel({
  originalRequest,
  selectedFinding,
  onClearSelection,
  onLoadSamplePreview,
}) {
  const activeEvidence = selectedFinding?.evidence || null;
  const highlightTarget = selectedFinding?.sourceQuote || activeEvidence;
  const isVerifiedFallback = Boolean(
    selectedFinding?.evidenceVerified === true &&
      selectedFinding?.needsReview !== true &&
      selectedFinding?.matchType &&
      selectedFinding.matchType !== 'exact'
  );
  const { segments, matchCount, caseInsensitiveOnly } = splitTextByHighlight(
    originalRequest,
    highlightTarget,
    { caseSensitive: true }
  );

  const isFlagged = Boolean(
    selectedFinding?.needsReview || selectedFinding?.evidenceVerified === false
  );

  const highlightClass = isFlagged
    ? 'rounded bg-rose-200/90 px-0.5 text-rose-950 ring-1 ring-rose-400/70'
    : selectedFinding?.status === 'Confirmed'
      ? 'rounded bg-emerald-200/90 px-0.5 text-emerald-950 ring-1 ring-emerald-400/70'
      : 'rounded bg-amber-200/95 px-0.5 text-amber-950 ring-1 ring-amber-400/80';

  return (
    <section
      id="section-original"
      className="scroll-mt-24 overflow-hidden rounded-3xl border border-ws-border bg-ws-surface shadow-soft lg:sticky lg:top-24"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 bg-plum-900 px-5 py-4 text-white">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Original Client Request
          </h2>
          <p className="text-[11px] text-ws-section/90">
            Verbatim source · {originalRequest.length.toLocaleString()} characters
          </p>
        </div>

        {selectedFinding && (
          <button
            type="button"
            onClick={onClearSelection}
            className="rounded-full border border-white/25 px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-white/10"
          >
            Clear highlight
          </button>
        )}
      </div>

      {/* Active selection bar */}
      <div className="border-b border-ws-border bg-ws-section/75 px-5 py-3 text-xs">
        {!selectedFinding ? (
          <p className="text-ws-ink/75">
            Select any requirement, vague phrase, contradiction, or deliverable on the left
            to highlight its exact supporting text here.
          </p>
        ) : !activeEvidence ? (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status="Missing" showDot />
              <span className="font-semibold text-plum-900">
                {selectedFinding.title || selectedFinding.statement}
              </span>
            </div>
            <p className="leading-relaxed text-ws-muted">
              No supporting quote exists in the original message. Marked{' '}
              <strong className="text-ws-ink">To be confirmed</strong>.
            </p>
          </div>
        ) : matchCount > 0 ? (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                status={isFlagged ? 'Needs Review' : selectedFinding.status}
                showDot
              />
              <span className="font-semibold text-plum-900">
                {isVerifiedFallback
                  ? selectedFinding.matchType === 'case-insensitive'
                    ? `Matched (casing diff, ${matchCount})`
                    : `Matched (whitespace normalized, ${matchCount})`
                  : `Exact match (${matchCount})`}
              </span>
            </div>
            <p className="text-ws-ink/80">
              <span className="italic">&ldquo;{activeEvidence}&rdquo;</span>
            </p>
            {isVerifiedFallback && selectedFinding.sourceQuote && (
              <p className="text-[11px] text-ws-muted">
                Highlighted verbatim source:{' '}
                <span className="italic">&ldquo;{selectedFinding.sourceQuote}&rdquo;</span>
              </p>
            )}
          </div>
        ) : caseInsensitiveOnly ? (
          <div className="space-y-1">
            <p className="font-semibold text-rose-700">
              Case mismatch — flagged Needs Review
            </p>
            <p className="leading-relaxed text-rose-800">
              &ldquo;{activeEvidence}&rdquo; differs in letter casing from the original text
              and is excluded from verified highlights.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="font-semibold text-rose-800">
              Quote not found verbatim — flagged Needs Review
            </p>
            <p className="leading-relaxed text-ws-ink/80">
              &ldquo;{activeEvidence}&rdquo; does not appear exactly in the message above.
            </p>
            {onLoadSamplePreview && (
              <button
                type="button"
                onClick={onLoadSamplePreview}
                className="rounded-full bg-plum-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-plum-700"
              >
                Load sample request
              </button>
            )}
          </div>
        )}
      </div>

      {/* Crisp reading paper nested inside lavender surface */}
      <div className="max-h-[420px] overflow-y-auto p-5 lg:max-h-[calc(100vh-17rem)]">
        <div className="rounded-2xl border border-ws-border bg-white p-5">
          <p className="whitespace-pre-wrap text-[14.5px] leading-[1.82] text-ws-ink">
            {segments.map((segment, index) =>
              segment.isMatch ? (
                <mark key={index} className={highlightClass}>
                  {segment.text}
                </mark>
              ) : (
                <span key={index}>{segment.text}</span>
              )
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-ws-border bg-ws-section/45 px-5 py-3 text-[11px] font-medium text-ws-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-200 ring-1 ring-emerald-400/70" />
          Confirmed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-200 ring-1 ring-amber-400/80" />
          Unclear / Vague
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-200 ring-1 ring-rose-400/70" />
          Needs Review
        </span>
      </div>
    </section>
  );
}
