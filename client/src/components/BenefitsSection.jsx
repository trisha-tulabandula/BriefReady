import { BENEFITS } from '../data/homeContent.js';

// Calm editorial benefits section for freelancers and small teams,
// concluding with a deep-violet CTA banner wired to onAnalyseClick.
export default function BenefitsSection({ onAnalyseClick }) {
  return (
    <section id="benefits" className="scroll-mt-20 bg-ivory-50 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-[1.5px] w-6 rounded-full bg-gold-500" aria-hidden="true" />
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-plum-700">
              Benefits
            </p>
          </div>
          <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-plum-950 sm:text-[2.45rem] sm:leading-[1.16]">
            Thoughtful clarity for freelancers and small delivery teams
          </h2>
          <p className="mt-4 text-base leading-relaxed text-plum-900/70">
            Designed to keep client conversations grounded, honest, and easy to act on
            before you commit time or budget.
          </p>
        </div>

        <div className="mt-14 grid gap-x-12 gap-y-10 border-t border-plum-950/10 pt-12 md:grid-cols-2">
          {BENEFITS.map((benefit, index) => (
            <div key={benefit.title} className="flex gap-5">
              <span className="font-display text-2xl font-semibold text-gold-500/85 tabular-nums leading-none">
                0{index + 1}
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-plum-600">
                  {benefit.eyebrow}
                </p>
                <h3 className="mt-1.5 font-display text-xl font-semibold leading-snug text-plum-950">
                  {benefit.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-plum-900/70">
                  {benefit.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Closing deep-violet editorial CTA panel */}
        <div className="relative mt-20 overflow-hidden rounded-[2rem] bg-plum-950 px-7 py-14 text-center text-ivory-50 shadow-paper sm:px-14 sm:py-16">
          <div
            className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-plum-600/35 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-gold-500/15 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative mx-auto max-w-xl">
            <div className="mx-auto mb-5 h-[1.5px] w-10 rounded-full bg-gold-500/80" aria-hidden="true" />
            <h3 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-[2.3rem] sm:leading-[1.16]">
              Start your next project with nothing left to guess
            </h3>
            <p className="mt-4 text-sm leading-relaxed text-lavender-200/85 sm:text-base">
              Paste one client message to separate Confirmed, Unclear, and Missing details
              and copy prioritised follow-up questions in minutes.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
              <button
                type="button"
                onClick={onAnalyseClick}
                className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-ivory-50 px-7 py-3.5 text-sm font-semibold text-plum-950 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-lavender-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-lavender-200 focus-visible:ring-offset-2 focus-visible:ring-offset-plum-950"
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
                href="#examples"
                className="inline-flex items-center justify-center rounded-full border border-white/20 px-7 py-3.5 text-sm font-semibold text-ivory-50 transition-colors hover:border-white/40 hover:bg-white/5"
              >
                See Example Output
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
