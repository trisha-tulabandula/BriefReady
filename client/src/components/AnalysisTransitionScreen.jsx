// Honest processing transition screen styled in the Soft Lavender + Purple internal theme.
const ANALYSIS_STAGES = [
  {
    id: 'read',
    label: 'Reading your client request',
    detail: 'Validating message length and preserving original wording.',
  },
  {
    id: 'extract',
    label: 'Extracting requirements',
    detail: 'Identifying deliverables, pages, deadlines, and responsibilities.',
  },
  {
    id: 'unclear',
    label: 'Identifying unclear statements',
    detail: 'Spotting vague phrasing, open decisions, and potential contradictions.',
  },
  {
    id: 'verify',
    label: 'Checking supporting evidence',
    detail: 'Verifying every quote character-for-character against the source.',
  },
  {
    id: 'brief',
    label: 'Preparing your project brief',
    detail: 'Building your document from verified confirmed findings only.',
  },
];

export default function AnalysisTransitionScreen({
  isCompleting = false,
  apiError = '',
  onRetry,
  onUseOfflineFallback,
  onBackToEditor,
}) {
  const activeStageIndex = isCompleting ? ANALYSIS_STAGES.length : 1;

  return (
    <div className="min-h-screen flex items-center justify-center bg-ws-bg px-5 py-14 text-ws-ink">
      <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-ws-border bg-ws-surface shadow-soft">
        <div className="flex items-center gap-3.5 border-b border-ws-border bg-ws-section/75 px-7 py-6 sm:px-9">
          {!apiError ? (
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-full ${
                isCompleting
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-white text-plum-600 ring-1 ring-ws-border'
              }`}
            >
              {isCompleting ? (
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-ws-border border-t-plum-600" />
              )}
            </span>
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-50 text-rose-700 ring-1 ring-rose-200">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86l-7.1 12.27A1 1 0 004.06 17.6h15.88a1 1 0 00.87-1.47l-7.1-12.27a1 1 0 00-1.74 0z" />
              </svg>
            </span>
          )}

          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-plum-600">
              BriefReady Analysis
            </p>
            <h1 className="font-display text-2xl font-semibold text-plum-900">
              {apiError
                ? 'Analysis could not complete'
                : isCompleting
                  ? 'Your brief is ready'
                  : 'Analysing your request'}
            </h1>
          </div>
        </div>

        <div className="p-7 sm:p-9">
          <ol className="space-y-3">
            {ANALYSIS_STAGES.map((stage, index) => {
              const isDone = isCompleting || index === 0;
              const isInFlight = !apiError && !isCompleting && index >= 1;
              const isErrorStopped = Boolean(apiError) && index >= 1;

              return (
                <li
                  key={stage.id}
                  className="flex items-start gap-3.5 rounded-xl px-2 py-1.5"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                    {isDone ? (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </span>
                    ) : isErrorStopped ? (
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
                    ) : (
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          isInFlight && index === activeStageIndex
                            ? 'animate-pulse bg-plum-600'
                            : 'bg-ws-border'
                        }`}
                      />
                    )}
                  </span>
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        isDone
                          ? 'text-plum-900'
                          : isErrorStopped
                            ? 'text-ws-muted/70'
                            : 'text-ws-ink/85'
                      }`}
                    >
                      {stage.label}
                    </p>
                    <p className="text-xs text-ws-muted">{stage.detail}</p>
                  </div>
                </li>
              );
            })}
          </ol>

          {apiError ? (
            <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-xs text-rose-900">
              <p className="font-semibold">Error from analysis service</p>
              <p className="mt-1 leading-relaxed text-rose-800">{apiError}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onRetry}
                  className="rounded-full bg-plum-600 px-4 py-2 text-xs font-semibold text-white hover:bg-plum-700"
                >
                  Retry Analysis
                </button>
                <button
                  type="button"
                  onClick={onUseOfflineFallback}
                  className="rounded-full border border-ws-border bg-white px-4 py-2 text-xs font-semibold text-plum-900 hover:bg-ws-section"
                >
                  Use offline request-aware mode
                </button>
                <button
                  type="button"
                  onClick={onBackToEditor}
                  className="rounded-full px-3 py-2 text-xs font-semibold text-plum-600 hover:underline"
                >
                  Back to Editor
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-6 text-center text-xs text-ws-muted">
              {isCompleting
                ? 'Opening your project analysis...'
                : 'Waiting for server response and deterministic quote verification...'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
