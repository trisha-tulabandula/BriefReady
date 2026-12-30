import { useRef, useState } from 'react';
import { INPUT_LIMITS, SAMPLE_REQUESTS } from '../data/mockAnalysis.js';
import { validateClientRequest } from '../utils/validateClientRequest.js';

// Document-preparation request editor styled in the Soft Lavender + Purple internal theme.
export default function RequestInputForm({
  value,
  onChange,
  onValidSubmit,
  isSubmitting = false,
  apiError = '',
  onClearApiError,
  onRetry,
  onUseOfflineFallback,
}) {
  const [error, setError] = useState('');
  const textareaRef = useRef(null);

  const charCount = value.length;
  const trimmedLength = value.trim().length;
  const isEmpty = charCount === 0;
  const isOverLimit = charCount > INPUT_LIMITS.MAX_CHARS;
  const isUnderMinimum = trimmedLength > 0 && trimmedLength < INPUT_LIMITS.MIN_CHARS;

  function handleChange(event) {
    const nextValue = event.target.value;
    onChange(nextValue);

    if (apiError && onClearApiError) {
      onClearApiError();
    }

    if (error) {
      const check = validateClientRequest(nextValue);
      if (check.isValid) {
        setError('');
      }
    }
  }

  function handleClear() {
    onChange('');
    setError('');
    if (onClearApiError) onClearApiError();
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  }

  function handleInsertSample(sampleText) {
    onChange(sampleText);
    setError('');
    if (onClearApiError) onClearApiError();
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  }

  function handleSubmit(event) {
    event.preventDefault();

    const validation = validateClientRequest(value);
    if (!validation.isValid) {
      setError(validation.error);
      if (textareaRef.current) {
        textareaRef.current.focus();
      }
      return;
    }

    setError('');
    onValidSubmit(validation.trimmedValue);
  }

  const counterColorClass = isOverLimit
    ? 'text-rose-700 font-semibold'
    : isUnderMinimum
      ? 'text-amber-800'
      : 'text-ws-muted';

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="overflow-hidden rounded-3xl border border-ws-border bg-ws-surface shadow-soft"
    >
      {/* Subtle lavender document header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ws-border bg-ws-section/70 px-6 py-4 sm:px-8">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-plum-600" aria-hidden="true" />
          <label
            htmlFor="client-request-input"
            className="text-xs font-bold uppercase tracking-[0.16em] text-plum-900"
          >
            Original Client Message
          </label>
        </div>

        <button
          type="button"
          onClick={() => handleInsertSample(SAMPLE_REQUESTS[0].text)}
          disabled={isSubmitting}
          className="text-xs font-semibold text-plum-600 transition-colors hover:text-plum-900 hover:underline disabled:opacity-50"
        >
          Try a sample request
        </button>
      </div>

      <div className="p-6 sm:p-8">
        {/* Quick realistic sample chips */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-ws-muted">Samples:</span>
          {SAMPLE_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isSubmitting}
              onClick={() => handleInsertSample(sample.text)}
              className="rounded-full border border-ws-border bg-white px-3 py-1 text-[11px] font-semibold text-plum-600 transition-colors hover:border-plum-600/50 hover:bg-ws-section hover:text-plum-900 disabled:opacity-50"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {/* Prominent light document editor */}
        <div className="mt-4">
          <textarea
            ref={textareaRef}
            id="client-request-input"
            name="clientRequest"
            rows={11}
            value={value}
            onChange={handleChange}
            disabled={isSubmitting}
            placeholder="Paste the client's email, chat message, or project description exactly as received..."
            aria-invalid={Boolean(error)}
            aria-describedby="client-request-hint client-request-status"
            className={`w-full resize-y rounded-2xl border bg-white p-5 text-[15px] leading-[1.72] text-ws-ink placeholder:text-ws-muted/65 transition-colors focus:outline-none focus:ring-2 disabled:opacity-60 sm:min-h-[280px] sm:p-6 ${
              error || isOverLimit
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                : 'border-ws-border focus:border-plum-600 focus:ring-lavender-200'
            }`}
          />
        </div>

        <p id="client-request-hint" className="mt-2.5 text-xs text-ws-muted">
          Keep the original wording intact so BriefReady can match supporting quotes verbatim.
        </p>

        {/* Validation & counter bar */}
        <div
          id="client-request-status"
          className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-h-[1.25rem] text-xs" role="status" aria-live="polite">
            {error ? (
              <p className="inline-flex items-start gap-1.5 font-medium text-rose-700">
                <svg className="mt-0.5 h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86l-7.1 12.27A1 1 0 004.06 17.6h15.88a1 1 0 00.87-1.47l-7.1-12.27a1 1 0 00-1.74 0z" />
                </svg>
                <span>{error}</span>
              </p>
            ) : isEmpty ? (
              <p className="text-ws-muted">
                Ready when you are — enter at least {INPUT_LIMITS.MIN_CHARS} characters.
              </p>
            ) : isUnderMinimum ? (
              <p className="text-amber-800">
                Add {INPUT_LIMITS.MIN_CHARS - trimmedLength} more character
                {INPUT_LIMITS.MIN_CHARS - trimmedLength === 1 ? '' : 's'} to analyse.
              </p>
            ) : isOverLimit ? (
              <p className="font-medium text-rose-700">
                Over limit by {(charCount - INPUT_LIMITS.MAX_CHARS).toLocaleString()} characters.
              </p>
            ) : (
              <p className="font-semibold text-emerald-700">Ready to analyse.</p>
            )}
          </div>

          <p className={`text-xs tabular-nums ${counterColorClass}`}>
            {charCount.toLocaleString()} / {INPUT_LIMITS.MAX_CHARS.toLocaleString()} characters
          </p>
        </div>

        {/* Inline API error fallback */}
        {apiError && (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-xs text-rose-900"
          >
            <p className="font-semibold">Analysis request failed</p>
            <p className="mt-1 leading-relaxed text-rose-800">{apiError}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="rounded-full bg-plum-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-plum-800"
                >
                  Retry Analysis
                </button>
              )}
              {onUseOfflineFallback && (
                <button
                  type="button"
                  onClick={onUseOfflineFallback}
                  className="rounded-full border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                >
                  Use offline request-aware mode
                </button>
              )}
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-ws-border pt-5 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={handleClear}
            disabled={(isEmpty && !error && !apiError) || isSubmitting}
            className="inline-flex items-center justify-center rounded-full border border-ws-border bg-white px-5 py-2.5 text-sm font-semibold text-ws-ink transition-colors hover:bg-ws-section disabled:cursor-not-allowed disabled:opacity-40"
          >
            Clear text
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="group inline-flex items-center justify-center gap-2 rounded-full bg-plum-600 px-7 py-3 text-sm font-semibold text-white shadow-soft transition-all hover:-translate-y-0.5 hover:bg-plum-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-600 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            <span>Analyse Request</span>
            <svg
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6l6 6-6 6" />
            </svg>
          </button>
        </div>

        <p className="mt-4 flex items-center gap-1.5 text-[11px] text-ws-muted">
          <svg className="h-3.5 w-3.5 shrink-0 text-plum-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <span>
            No account or database required. Requests are processed server-side and API
            keys never leave the backend.
          </span>
        </p>
      </div>
    </form>
  );
}
