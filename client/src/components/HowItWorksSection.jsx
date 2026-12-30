import { HOW_IT_WORKS_STEPS } from '../data/homeContent.js';

// Editorial three-step workflow using delicate dashed connectors and warm lavender medallions.
export default function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 bg-ivory-50 py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-[1.5px] w-6 rounded-full bg-gold-500" aria-hidden="true" />
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-plum-700">
              How It Works
            </p>
            <span className="h-[1.5px] w-6 rounded-full bg-gold-500" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-plum-950 sm:text-[2.45rem] sm:leading-[1.16]">
            From messy message to clear brief in three calm steps
          </h2>
          <p className="mt-4 text-base leading-relaxed text-plum-900/70">
            No complex setup, templates, or guesswork—just one original client request at
            a time.
          </p>
        </div>

        <div className="relative mt-16 grid gap-10 md:grid-cols-3 md:gap-8 lg:gap-12">
          {/* Connecting subtle hairline behind step badges on desktop */}
          <div
            className="pointer-events-none absolute left-[16%] right-[16%] top-7 hidden border-t border-dashed border-plum-600/25 md:block"
            aria-hidden="true"
          />

          {HOW_IT_WORKS_STEPS.map((item) => (
            <div key={item.step} className="relative flex flex-col items-start md:items-center md:text-center">
              <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full border border-gold-200 bg-white font-display text-lg font-semibold text-plum-700 shadow-soft">
                {item.step}
              </div>

              <h3 className="mt-6 font-display text-xl font-semibold leading-snug text-plum-950">
                {item.title}
              </h3>

              <p className="mt-3 max-w-sm text-sm leading-relaxed text-plum-900/70">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
