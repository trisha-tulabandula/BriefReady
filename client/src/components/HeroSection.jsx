import HeroDocumentIllustration from './HeroDocumentIllustration.jsx';

// Editorial two-column hero on warm ivory with rich violet headline accent
// and the original floating document illustration.
export default function HeroSection({ onAnalyseClick }) {
  return (
    <section className="relative overflow-hidden bg-ivory-50 pb-16 pt-12 sm:pb-24 sm:pt-16 lg:pb-28 lg:pt-20">
      {/* Subtle organic wash in top-right corner */}
      <div
        className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-lavender-100/70 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -left-32 bottom-8 h-[340px] w-[340px] rounded-full bg-gold-50/90 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-8">
          {/* LEFT: Editorial headline & CTAs */}
          <div className="animate-fade-up lg:col-span-6 lg:pr-4">
            <div className="inline-flex items-center gap-2.5">
              <span className="h-[1.5px] w-7 rounded-full bg-gold-500" aria-hidden="true" />
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-plum-700">
                Brief Analysis, Reimagined
              </span>
            </div>

            <h1 className="mt-6 font-display text-[2.6rem] font-semibold leading-[1.09] tracking-[-0.025em] text-plum-950 sm:text-5xl lg:text-[3.55rem]">
              Convert client requests into{' '}
              <span className="relative inline-block text-plum-600">
                clear, actionable
                <svg
                  className="pointer-events-none absolute -bottom-1.5 left-0 h-2.5 w-full text-gold-500/70"
                  viewBox="0 0 220 12"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M2 9C56 2.5 148 1.5 218 8"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                </svg>
              </span>{' '}
              briefs.
            </h1>

            <p className="mt-6 max-w-xl text-base leading-[1.7] text-plum-900/75 sm:text-[1.06rem]">
              BriefReady analyses raw project messages and separates what is{' '}
              <span className="font-semibold text-plum-950">Confirmed</span>,{' '}
              <span className="font-semibold text-plum-950">Unclear</span>, and{' '}
              <span className="font-semibold text-plum-950">Missing</span> — without
              inventing requirements.
            </p>

            <div className="mt-9 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onAnalyseClick}
                className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-plum-600 px-7 py-3.5 text-sm font-semibold text-white shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:bg-plum-700 hover:shadow-badge focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-600 focus-visible:ring-offset-2 focus-visible:ring-offset-ivory-50"
              >
                <span>Analyse My Request</span>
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

              <a
                href="#features"
                className="inline-flex items-center justify-center rounded-full border border-plum-950/15 bg-white/80 px-7 py-3.5 text-sm font-semibold text-plum-900 transition-all duration-200 hover:border-plum-600/40 hover:bg-lavender-50 hover:text-plum-700"
              >
                Explore Features
              </a>
            </div>
          </div>

          {/* RIGHT: Original layered document illustration */}
          <div className="animate-fade-up-delayed lg:col-span-6">
            <HeroDocumentIllustration />
          </div>
        </div>
      </div>
    </section>
  );
}
