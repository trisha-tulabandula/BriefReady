import { FEATURES } from '../data/homeContent.js';

const FEATURE_ICONS = {
  confirmed: (
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  ),
  unclear: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 9v3.75m0 3.75h.008M10.29 3.86l-7.1 12.27A1 1 0 004.06 17.6h15.88a1 1 0 00.87-1.47l-7.1-12.27a1 1 0 00-1.74 0z"
    />
  ),
  missing: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 9v6m3-3H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"
    />
  ),
  wording: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M7 8h10M7 12h6m-2 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
    />
  ),
  evidence: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 100-15 7.5 7.5 0 000 15z"
    />
  ),
  questions: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01"
    />
  ),
};

// Asymmetric split editorial feature index — avoids repetitive boxed card grids.
export default function FeaturesSection() {
  return (
    <section
      id="features"
      className="scroll-mt-20 border-y border-plum-950/[0.08] bg-ivory-100/55 py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left sticky editorial intro */}
          <div className="lg:col-span-4 lg:sticky lg:top-28 lg:self-start">
            <div className="inline-flex items-center gap-2.5">
              <span className="h-[1.5px] w-6 rounded-full bg-gold-500" aria-hidden="true" />
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-plum-700">
                Features
              </p>
            </div>

            <h2 className="mt-4 font-display text-3xl font-semibold leading-[1.15] tracking-tight text-plum-950 sm:text-[2.25rem]">
              Built to protect clarity—not to guess
            </h2>

            <p className="mt-4 text-sm leading-relaxed text-plum-900/70 sm:text-[15px]">
              Every capability in BriefReady reinforces one principle: keep facts,
              uncertainty, and missing information unmistakably distinct.
            </p>

            <div className="mt-7 rounded-2xl border border-lavender-200 bg-lavender-50/70 p-4 text-xs leading-relaxed text-plum-900/80">
              <span className="font-semibold text-plum-950">Verification guardrail: </span>
              Quotes that do not appear verbatim in the source message are flagged for
              review instead of silently entering your brief.
            </div>
          </div>

          {/* Right hairline-divided typographic feature index */}
          <div className="grid gap-x-10 gap-y-0 border-t border-plum-950/10 sm:grid-cols-2 lg:col-span-8">
            {FEATURES.map((feature, index) => (
              <article
                key={feature.id}
                className="group border-b border-plum-950/10 py-8 transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lavender-100 text-plum-700 transition-colors duration-200 group-hover:bg-plum-600 group-hover:text-white">
                    <svg
                      className="h-5 w-5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      aria-hidden="true"
                    >
                      {FEATURE_ICONS[feature.id]}
                    </svg>
                  </span>
                  <span className="font-display text-xs font-medium text-gold-600">
                    0{index + 1}
                  </span>
                </div>

                <h3 className="mt-5 font-display text-lg font-semibold leading-snug text-plum-950">
                  {feature.title}
                </h3>

                <p className="mt-2.5 text-sm leading-relaxed text-plum-900/70">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
