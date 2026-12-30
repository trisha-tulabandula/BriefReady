import { useEffect } from 'react';

// Clean modal shown when clicking "Analyse My Request" while the AI analyser stage is not yet wired up.
export default function AnalyserPreviewModal({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="analyser-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-200">
              Next Development Stage
            </span>
            <h2
              id="analyser-modal-title"
              className="mt-3 text-xl font-bold text-navy-900"
            >
              Request Analyser Coming Next
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          This stage focuses strictly on the <strong>BriefReady homepage UI</strong>. The AI
          analysis endpoint and interactive request workspace are not connected yet.
        </p>

        <div className="mt-5 rounded-xl border border-slate-200 bg-navy-50/70 p-4 text-xs leading-relaxed text-navy-800">
          <p className="font-semibold text-navy-900">What the analyser will do once connected:</p>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-700">
            <li>Accept one pasted client message and classify Confirmed, Unclear, and Missing items.</li>
            <li>Attach exact wording evidence and mark unresolved fields as &ldquo;To be confirmed&rdquo;.</li>
            <li>Let you edit and copy the structured brief and clarification questions.</li>
          </ul>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
          <a
            href="#example"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            View Before &amp; After Example
          </a>
        </div>
      </div>
    </div>
  );
}
