import AppHeader from '../components/AppHeader.jsx';
import RequestInputForm from '../components/RequestInputForm.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

// Request Input Page styled in BriefReady's Soft Lavender + Purple internal theme.
export default function RequestInputPage({
  draftRequest,
  onDraftChange,
  onSubmitRequest,
  isSubmitting,
  apiError,
  onClearApiError,
  onRetry,
  onUseOfflineFallback,
  onGoHome,
}) {
  return (
    <div className="min-h-screen flex flex-col bg-ws-bg text-ws-ink">
      <AppHeader onGoHome={onGoHome} />

      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2.5">
              <span className="h-[1.5px] w-6 rounded-full bg-plum-600" aria-hidden="true" />
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-plum-600">
                Prepare Brief
              </p>
            </div>
            <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-plum-900 sm:text-[2.7rem] sm:leading-[1.12]">
              Let&rsquo;s understand your project.
            </h1>
            <p className="mt-3 text-base leading-relaxed text-ws-muted">
              BriefReady reads one raw client message and organises every requirement into
              Confirmed, Unclear, and Missing—preserving exact quotes and flagging gaps
              honestly.
            </p>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-8">
              <RequestInputForm
                value={draftRequest}
                onChange={onDraftChange}
                onValidSubmit={onSubmitRequest}
                isSubmitting={isSubmitting}
                apiError={apiError}
                onClearApiError={onClearApiError}
                onRetry={onRetry}
                onUseOfflineFallback={onUseOfflineFallback}
              />
            </div>

            <aside className="space-y-5 lg:col-span-4">
              <div className="rounded-3xl border border-ws-border bg-ws-section/75 p-6">
                <h2 className="font-display text-base font-semibold text-plum-900">
                  Supported inputs
                </h2>
                <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-ws-ink/85">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-plum-600" />
                    <span>Client emails and inquiry messages</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-plum-600" />
                    <span>Slack, WhatsApp, or chat project briefs</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-plum-600" />
                    <span>Rough project descriptions or notes</span>
                  </li>
                </ul>
              </div>

              <div className="rounded-3xl border border-ws-border bg-ws-surface p-6 shadow-soft">
                <h2 className="font-display text-base font-semibold text-plum-900">
                  How details are classified
                </h2>
                <ul className="mt-4 space-y-3.5 text-xs leading-relaxed text-ws-muted">
                  <li>
                    <StatusBadge status="Confirmed" showDot />
                    <p className="mt-1.5">
                      Explicitly stated facts verified with exact quotes from your message.
                    </p>
                  </li>
                  <li>
                    <StatusBadge status="Unclear" showDot />
                    <p className="mt-1.5">
                      Vague phrasing, optional scope, or approximate timelines needing
                      clarity.
                    </p>
                  </li>
                  <li>
                    <StatusBadge status="Missing" showDot />
                    <p className="mt-1.5">
                      Absent details marked <strong className="text-ws-ink">To be confirmed</strong>—never invented.
                    </p>
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}
