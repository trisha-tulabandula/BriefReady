// Original layered paper document illustration communicating BriefReady's core concept:
// separating raw client requests into Confirmed (green checkmark), Unclear (amber warning),
// and Missing (red cross) over soft organic lavender shapes.
export default function HeroDocumentIllustration() {
  return (
    <div
      className="relative mx-auto flex min-h-[390px] w-full max-w-[490px] items-center justify-center px-4 py-6 sm:min-h-[450px] sm:px-6"
      aria-label="Illustration of a project brief document with Confirmed, Unclear, and Missing status labels"
    >
      {/* Organic soft lavender background shapes */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 500 460"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M92 98C136 32 246 18 326 52C406 86 462 152 454 244C446 336 376 418 268 424C160 430 72 374 48 286C24 198 48 164 92 98Z"
          fill="#ECE5F9"
          fillOpacity="0.9"
        />
        <path
          d="M148 118C188 76 286 74 348 116C410 158 424 238 386 306C348 374 252 396 176 364C100 332 108 160 148 118Z"
          fill="#DDD1F3"
          fillOpacity="0.45"
        />
        {/* Delicate curved editorial connector lines */}
        <path
          d="M66 132C92 146 116 146 140 138"
          stroke="#6438BA"
          strokeOpacity="0.28"
          strokeWidth="1.4"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        <path
          d="M362 214C392 210 412 200 426 184"
          stroke="#B88735"
          strokeOpacity="0.4"
          strokeWidth="1.4"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        <path
          d="M84 328C114 316 132 308 152 306"
          stroke="#BE123C"
          strokeOpacity="0.28"
          strokeWidth="1.4"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        {/* Subtle decorative rings & gold sparks */}
        <circle cx="408" cy="96" r="18" stroke="#6438BA" strokeOpacity="0.14" strokeWidth="1.3" />
        <circle cx="418" cy="108" r="3" fill="#B88735" fillOpacity="0.7" />
        <circle cx="76" cy="242" r="2.5" fill="#6438BA" fillOpacity="0.35" />
        <circle cx="386" cy="378" r="4" fill="#B88735" fillOpacity="0.55" />
        <path
          d="M116 66L119 73L126 76L119 79L116 86L113 79L106 76L113 73L116 66Z"
          fill="#B88735"
          fillOpacity="0.55"
        />
      </svg>

      {/* Stacked tilted paper layers */}
      <div className="relative z-10 w-[258px] sm:w-[296px]">
        {/* Back sheet */}
        <div
          className="absolute inset-0 rounded-[22px] border border-lavender-200/80 bg-ivory-100 shadow-soft"
          style={{ transform: 'rotate(-6deg) translate(-12px, 10px)' }}
          aria-hidden="true"
        />
        {/* Middle sheet */}
        <div
          className="absolute inset-0 rounded-[22px] border border-lavender-200/90 bg-lavender-50 shadow-soft"
          style={{ transform: 'rotate(5.5deg) translate(11px, 6px)' }}
          aria-hidden="true"
        />

        {/* Primary front document */}
        <div
          className="relative rounded-[22px] border border-plum-950/[0.08] bg-white p-5 shadow-paper sm:p-6"
          style={{ transform: 'rotate(2.2deg)' }}
        >
          {/* Paper header */}
          <div className="flex items-center justify-between border-b border-ivory-200 pb-3.5">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-gold-500" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-plum-900/60">
                Project Brief
              </span>
            </div>
            <span className="rounded-full bg-lavender-100 px-2 py-0.5 text-[9px] font-semibold text-plum-700">
              Evidence-backed
            </span>
          </div>

          {/* Document title */}
          <div className="mt-4">
            <p className="font-display text-[17px] font-semibold leading-snug text-plum-950">
              Product Launch Landing Page
            </p>
            <div className="mt-2 h-1.5 w-24 rounded-full bg-lavender-100" />
          </div>

          {/* Item row 1: Confirmed */}
          <div className="mt-4 rounded-xl border border-emerald-200/70 bg-emerald-50/45 p-3">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              <span className="text-[10px] font-semibold text-emerald-900">
                Mobile-ready page &amp; form
              </span>
            </div>
            <p className="mt-1 text-[9.5px] italic leading-relaxed text-emerald-900/70">
              &ldquo;work well on phones... contact form&rdquo;
            </p>
          </div>

          {/* Item row 2: Unclear */}
          <div className="mt-2.5 rounded-xl border border-amber-200/80 bg-amber-50/55 p-3">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              <span className="text-[10px] font-semibold text-amber-900">
                Launch window &amp; pricing section
              </span>
            </div>
            <p className="mt-1 text-[9.5px] italic leading-relaxed text-amber-900/75">
              &ldquo;maybe a pricing section... soon&rdquo;
            </p>
          </div>

          {/* Item row 3: Missing */}
          <div className="mt-2.5 rounded-xl border border-dashed border-rose-300/80 bg-rose-50/45 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold text-rose-900">
                Budget &amp; asset owner
              </span>
              <span className="rounded bg-white px-1.5 py-0.5 text-[8.5px] font-semibold text-rose-700 ring-1 ring-rose-200">
                To be confirmed
              </span>
            </div>
          </div>

          {/* Paper footer lines */}
          <div className="mt-4 flex items-center justify-between border-t border-ivory-200 pt-3">
            <div className="flex gap-1.5">
              <span className="h-1.5 w-12 rounded-full bg-ivory-200" />
              <span className="h-1.5 w-6 rounded-full bg-lavender-200" />
            </div>
            <span className="text-[9px] font-medium text-plum-900/45">
              3 quotes checked
            </span>
          </div>
        </div>
      </div>

      {/* Floating Status Badge 1: Confirmed (green checkmark) */}
      <div className="animate-float-slow absolute left-0 top-10 z-20 flex items-center gap-2.5 rounded-2xl border border-emerald-200/80 bg-white px-3.5 py-2.5 shadow-badge sm:-left-1 sm:top-12">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </span>
        <div className="leading-tight">
          <p className="text-xs font-bold text-plum-950">Confirmed</p>
          <p className="text-[10px] text-emerald-700 font-medium">Exact quote</p>
        </div>
      </div>

      {/* Floating Status Badge 2: Unclear (amber warning symbol) */}
      <div className="animate-float-delayed absolute -right-1 top-[44%] z-20 flex items-center gap-2.5 rounded-2xl border border-amber-200/90 bg-white px-3.5 py-2.5 shadow-badge sm:-right-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-50 text-amber-600 ring-1 ring-amber-200">
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m0 3.75h.008M10.29 3.86l-7.1 12.27A1 1 0 004.06 17.6h15.88a1 1 0 00.87-1.47l-7.1-12.27a1 1 0 00-1.74 0z"
            />
          </svg>
        </span>
        <div className="leading-tight">
          <p className="text-xs font-bold text-plum-950">Unclear</p>
          <p className="text-[10px] text-amber-700 font-medium">Vague wording</p>
        </div>
      </div>

      {/* Floating Status Badge 3: Missing (red cross symbol) */}
      <div className="animate-float-reverse absolute bottom-8 left-2 z-20 flex items-center gap-2.5 rounded-2xl border border-rose-200/90 bg-white px-3.5 py-2.5 shadow-badge sm:bottom-9 sm:left-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-1 ring-rose-200">
          <svg
            className="h-3.5 w-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </span>
        <div className="leading-tight">
          <p className="text-xs font-bold text-plum-950">Missing</p>
          <p className="text-[10px] text-rose-700 font-medium">To be confirmed</p>
        </div>
      </div>
    </div>
  );
}
