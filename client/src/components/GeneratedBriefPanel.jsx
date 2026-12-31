import StatusBadge from './StatusBadge.jsx';
import CopyButton from './CopyButton.jsx';
import { formatFinalBriefForCopy } from '../utils/buildFinalBrief.js';

// Clear, organized Final Project Brief generated when clicking "Build My Brief".
// Displays Confirmed, Unclear, and Missing fields with original verification status,
// source evidence, carried-over Draft Answers (pending client confirmation),
// Deliverables, and unanswered questions — inside the existing lavender + purple theme.
export default function GeneratedBriefPanel({
  finalBrief,
  onClose,
}) {
  if (!finalBrief) return null;

  const copyText = formatFinalBriefForCopy(finalBrief);
  const { counts } = finalBrief;

  return (
    <section
      id="generated-final-brief"
      aria-label="Generated Final Project Brief"
      className="scroll-mt-24 overflow-hidden rounded-3xl border border-plum-600/35 border-t-[3px] border-t-plum-900 bg-ws-surface shadow-soft"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-ws-border bg-ws-section/85 px-6 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-7">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-plum-600">
            Generated Project Brief
          </p>
          <h2 className="mt-0.5 font-display text-xl font-semibold text-plum-900">
            Your Organized Brief
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ws-muted">
            Combines your verified findings, unclear details, missing items, and{' '}
            <strong className="text-plum-900">
              {counts.answered} draft answer{counts.answered === 1 ? '' : 's'}
            </strong>
            . Original verification statuses and evidence are preserved.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyButton
            text={copyText}
            label="Copy Final Brief"
            copiedLabel="Final Brief Copied!"
            variant="primary"
            size="sm"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-ws-border bg-white px-3.5 py-1.5 text-xs font-semibold text-ws-muted hover:bg-ws-bg hover:text-plum-900"
          >
            Hide Brief
          </button>
        </div>
      </div>

      {/* Compact status strip */}
      <div className="flex flex-wrap items-center gap-2 border-b border-ws-border bg-white/80 px-6 py-3 text-[11px] font-semibold">
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-800 ring-1 ring-inset ring-emerald-200">
          {counts.confirmed} Confirmed
        </span>
        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800 ring-1 ring-inset ring-amber-200">
          {counts.unclear} Unclear
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700 ring-1 ring-inset ring-slate-300">
          {counts.missing} To be confirmed
        </span>
        {counts.contradictions > 0 && (
          <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-800 ring-1 ring-inset ring-rose-300">
            {counts.contradictions} Conflict{counts.contradictions === 1 ? '' : 's'} · Needs Review
          </span>
        )}
        <span className="rounded-full bg-ws-section px-2.5 py-0.5 text-plum-900 ring-1 ring-inset ring-ws-border">
          {counts.answered} Draft Answer{counts.answered === 1 ? '' : 's'} (Unverified)
        </span>
        <span className="rounded-full bg-ivory-100 px-2.5 py-0.5 text-ws-muted ring-1 ring-inset ring-ws-border">
          {counts.unanswered} Unanswered
        </span>
      </div>

      <div className="space-y-6 p-5 sm:p-6">
        {/* Unresolved Contradictions (NEVER auto-confirmed even with valid quotes!) */}
        {Array.isArray(finalBrief.contradictions) &&
          finalBrief.contradictions.length > 0 && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/45 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-rose-800">
                  Conflicts Requiring Clarification ({finalBrief.contradictions.length})
                </h3>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-semibold text-rose-800">
                  Needs Review
                </span>
              </div>
              <p className="mt-1 text-xs text-rose-900/80">
                Both sides are preserved verbatim below. Conflicting requirements are
                held out of Confirmed until the client clarifies.
              </p>
              <div className="mt-3 space-y-3">
                {finalBrief.contradictions.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-rose-200 bg-white p-3.5 text-xs"
                  >
                    <p className="font-semibold text-plum-900">{c.topic}</p>
                    <p className="mt-0.5 text-ws-muted">{c.description}</p>
                    <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                      <div className="rounded-lg border border-rose-200/80 bg-rose-50/35 px-3 py-2">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-700">
                          Statement A
                        </span>
                        <span className="mt-0.5 block italic text-ws-ink">
                          &ldquo;{c.sourceQuoteA || c.evidenceA || 'Missing'}&rdquo;
                        </span>
                      </div>
                      <div className="rounded-lg border border-rose-200/80 bg-rose-50/35 px-3 py-2">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-700">
                          Statement B
                        </span>
                        <span className="mt-0.5 block italic text-ws-ink">
                          &ldquo;{c.sourceQuoteB || c.evidenceB || 'Missing'}&rdquo;
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        {/* Structured Sections */}
        <div className="grid gap-3.5 md:grid-cols-2">
          {finalBrief.sections.map((sec) => {
            const isTbc = sec.status !== 'Confirmed';
            return (
              <div
                key={sec.id}
                className={`rounded-2xl border p-4 ${
                  sec.status === 'Confirmed'
                    ? 'border-emerald-200/85 bg-white'
                    : sec.status === 'Unclear'
                      ? 'border-amber-200/90 bg-amber-50/25'
                      : 'border-dashed border-rose-200/90 bg-[#FAF4F7]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-plum-900">
                    {sec.label}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={sec.status} showDot />
                    {isTbc && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                        To be confirmed
                      </span>
                    )}
                  </div>
                </div>

                {Array.isArray(sec.items) && sec.items.length > 0 ? (
                  <ul className="mt-2.5 space-y-2">
                    {sec.items.map((it, idx) => (
                      <li
                        key={idx}
                        className="rounded-xl border border-ws-border/80 bg-ws-bg/55 px-3 py-2 text-xs"
                      >
                        <p className="font-medium text-ws-ink">{it.text}</p>
                        {it.evidence && (
                          <p className="mt-1 text-[11px] italic text-ws-muted">
                            Source: &ldquo;{it.evidence}&rdquo;
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <>
                    <p
                      className={`mt-2 text-sm leading-relaxed ${
                        sec.value.trim().toLowerCase() === 'to be confirmed'
                          ? 'italic font-medium text-amber-800'
                          : 'text-ws-ink'
                      }`}
                    >
                      {sec.value}
                    </p>

                    {sec.evidence && (
                      <p className="mt-2 rounded-lg border-l-2 border-l-emerald-500/70 bg-ws-bg/70 px-2.5 py-1.5 text-[11px] italic text-ws-muted">
                        Source: &ldquo;{sec.evidence}&rdquo;
                      </p>
                    )}
                  </>
                )}

                {sec.draftNotes.length > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    {sec.draftNotes.map((note) => (
                      <div
                        key={note.questionId}
                        className="rounded-xl border border-plum-600/25 bg-ws-section/70 px-3 py-2 text-xs"
                      >
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-plum-600">
                          Draft Answer · Pending client confirmation
                        </span>
                        <p className="mt-0.5 font-semibold text-plum-900">
                          {note.summary}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Unmatched Draft Answers (guarantees zero lost answers!) */}
        {finalBrief.unmatchedDraftAnswers.length > 0 && (
          <div className="rounded-2xl border border-plum-600/25 bg-white p-4">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-plum-900">
              Additional Draft Clarifications (Pending Client Confirmation)
            </h3>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {finalBrief.unmatchedDraftAnswers.map((entry) => (
                <div
                  key={entry.questionId}
                  className="rounded-xl border border-ws-border bg-ws-section/50 p-3 text-xs"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-plum-600">
                    {entry.topic}
                  </span>
                  <p className="mt-0.5 text-ws-muted">{entry.question}</p>
                  <p className="mt-1 font-semibold text-plum-900">{entry.summary}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Deliverables */}
        <div className="rounded-2xl border border-ws-border bg-white p-4">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-plum-900">
            Deliverables ({counts.confirmedDeliverables} Confirmed
            {counts.pendingDeliverables > 0
              ? ` · ${counts.pendingDeliverables} Pending`
              : ''}
            )
          </h3>

          {finalBrief.confirmedDeliverables.length === 0 &&
          finalBrief.pendingDeliverables.length === 0 ? (
            <p className="mt-2 text-xs italic text-ws-muted">
              No deliverables identified yet — To be confirmed.
            </p>
          ) : (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {finalBrief.confirmedDeliverables.map((d) => (
                <span
                  key={d.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900 ring-1 ring-inset ring-emerald-200"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                  {d.title}
                </span>
              ))}
              {finalBrief.pendingDeliverables.map((d) => (
                <span
                  key={d.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 ring-1 ring-inset ring-amber-200"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                  {d.title} (To be confirmed)
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Unanswered Questions */}
        <div className="rounded-2xl border border-dashed border-ws-border bg-ws-bg/60 p-4">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-plum-900">
            Unanswered Questions ({counts.unanswered})
          </h3>
          {finalBrief.unansweredQuestions.length === 0 ? (
            <p className="mt-1.5 text-xs text-ws-muted">
              Every clarification question has a draft response. Confirm all draft items
              with your client before marking them Verified.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-xs text-ws-ink/85">
              {finalBrief.unansweredQuestions.map((q) => (
                <li key={q.id} className="flex items-start gap-2">
                  <span className="mt-0.5 rounded-full bg-ws-section px-2 py-0.5 text-[10px] font-semibold text-plum-900">
                    {q.group}
                  </span>
                  <span className="leading-relaxed">{q.question}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
