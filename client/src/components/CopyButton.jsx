import { useState } from 'react';

function legacyCopyFallback(text) {
  const helper = document.createElement('textarea');
  helper.value = text;
  helper.setAttribute('readonly', '');
  helper.style.position = 'absolute';
  helper.style.left = '-9999px';
  document.body.appendChild(helper);
  helper.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(helper);
  return ok;
}

// Reusable copy-to-clipboard button with instant visual confirmation.
// Falls back to execCommand('copy') even if Clipboard API throws (e.g. denied permission).
export default function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied!',
  variant = 'secondary',
  size = 'sm',
  ariaLabel,
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!text) return;

    let succeeded = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        succeeded = true;
      } else {
        succeeded = legacyCopyFallback(text);
      }
    } catch {
      try {
        succeeded = legacyCopyFallback(text);
      } catch {
        succeeded = false;
      }
    }

    if (succeeded) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  }

  const sizeClasses =
    size === 'xs'
      ? 'px-2 py-1 text-[11px] gap-1'
      : 'px-3 py-1.5 text-xs gap-1.5';

  const variantClasses = copied
    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
    : variant === 'primary'
      ? 'border-plum-600 bg-plum-600 text-white hover:bg-plum-700'
      : variant === 'navy'
        ? 'border-plum-900 bg-plum-900 text-ivory-50 hover:bg-plum-800'
        : 'border-plum-950/15 bg-white text-plum-900 hover:bg-lavender-50 hover:text-plum-950';

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={ariaLabel || label}
      className={`inline-flex items-center justify-center rounded-full border font-semibold transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-600 ${sizeClasses} ${variantClasses}`}
    >
      {copied ? (
        <svg
          className="h-3.5 w-3.5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg
          className="h-3.5 w-3.5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <rect x="9" y="9" width="13" height="13" rx="2" strokeLinecap="round" strokeLinejoin="round" />
          <path
            d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
