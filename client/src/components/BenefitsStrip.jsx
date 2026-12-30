import { HERO_BENEFITS_STRIP } from '../data/homeContent.js';

const STRIP_ICONS = {
  evidence: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M7 8h10M7 12h6m-2 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
    />
  ),
  hallucinations: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
    />
  ),
  actionable: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
    />
  ),
};

// Wide, lightly elevated horizontal benefits strip sitting cleanly below the hero.
export default function BenefitsStrip() {
  return (
    <section
      aria-label="Key guarantees"
      className="relative z-20 bg-ivory-50 pb-10 sm:pb-14"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-plum-950/[0.08] bg-white shadow-soft">
          <div className="grid divide-y divide-plum-950/[0.08] md:grid-cols-3 md:divide-x md:divide-y-0">
            {HERO_BENEFITS_STRIP.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-4 px-6 py-6 transition-colors duration-200 hover:bg-lavender-50/50 sm:px-7 sm:py-7"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lavender-100 text-plum-700 ring-1 ring-inset ring-lavender-200/80">
                  <svg
                    className="h-5 w-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    aria-hidden="true"
                  >
                    {STRIP_ICONS[item.id]}
                  </svg>
                </span>
                <div>
                  <h2 className="font-display text-base font-semibold text-plum-950">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-plum-900/65 sm:text-[13px]">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
