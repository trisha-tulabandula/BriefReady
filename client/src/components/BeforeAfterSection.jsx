import { useState } from 'react';
import { AFTER_EXAMPLE, BEFORE_EXAMPLE } from '../data/homeContent.js';

const STATUS_CHIP = {
  Confirmed: 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200',
  Unclear: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200',
  Missing: 'bg-rose-50 text-rose-800 ring-1 ring-inset ring-rose-200',
};

const PRIORITY_CHIP = {
  Critical: 'bg-plum-950 text-ivory-50',
  Important: 'bg-lavender-100 text-plum-800',
  Optional: 'bg-ivory-200 text-plum-900',
};

// Editorial before-and-after spread illustrating a raw client email transformed
// into a structured, evidence-backed BriefReady output.
export default function BeforeAfterSection() {
  const [mobileTab, setMobileTab] = useState('after');

  return (
    <section
      id="examples"
      className="scroll-mt-20 relative overflow-hidden bg-lavender-50 py-20 sm:py-28"
    >
      <div
        className="pointer-events-none absolute -left-24 top-12 h-80 w-80 rounded-full bg-lavender-200/45 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-24 bottom-8 h-80 w-80 rounded-full bg-gold-50/80 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-[1.5px] w-6 rounded-full bg-gold-500" aria-hidden="true" />
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-plum-700">
              Before &amp; After
            </p>
            <span className="h-[1.5px] w-6 rounded-full bg-gold-500" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-plum-950 sm:text-[2.45rem] sm:leading-[1.16]">
            See an unstructured request become an organised brief
          </h2>
          <p className="mt-4 text-base leading-relaxed text-plum-900/70">
            An illustrative example showing how BriefReady preserves exact wording and
            flags every unresolved decision honestly.
          </p>
        </div>

        {/* Mobile tab toggle */}
        <div className="mt-10 flex justify-center lg:hidden">
          <div className="inline-flex rounded-full border border-plum-950/10 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setMobileTab('before')}
              className={`rounded-full px-5 py-2 text-xs font-semibold transition-colors ${
                mobileTab === 'before'
                  ? 'bg-plum-950 text-ivory-50'
                  : 'text-plum-900/70 hover:text-plum-950'
              }`}
            >
              Raw Request
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('after')}
              className={`rounded-full px-5 py-2 text-xs font-semibold transition-colors ${
                mobileTab === 'after'
                  ? 'bg-plum-600 text-white'
                  : 'text-plum-900/70 hover:text-plum-950'
              }`}
            >
              Structured Brief
            </button>
          </div>
        </div>

        <div className="mt-10 grid items-center gap-6 lg:mt-14 lg:grid-cols-12 lg:gap-6">
          {/* BEFORE: Raw cream paper email */}
          <div
            className={`lg:col-span-5 lg:block ${
              mobileTab === 'before' ? 'block' : 'hidden'
            }`}
          >
            <div className="rounded-3xl border border-ivory-200 bg-ivory-50 p-6 shadow-soft sm:p-7 lg:-rotate-[1deg] transition-transform duration-300 hover:rotate-0">
              <div className="flex items-center justify-between border-b border-ivory-200 pb-3.5">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-plum-900/55">
                  Before · Raw Input
                </span>
                <span className="rounded-full bg-ivory-200 px-2.5 py-0.5 text-[10px] font-semibold text-plum-900/70">
                  {BEFORE_EXAMPLE.channel}
                </span>
              </div>

              <div className="mt-4">
                <p className="text-[11px] font-medium uppercase tracking-wider text-plum-900/45">
                  Subject
                </p>
                <p className="mt-0.5 font-display text-lg font-semibold text-plum-950">
                  {BEFORE_EXAMPLE.subject}
                </p>
              </div>

              <div className="mt-4 rounded-2xl border border-dashed border-plum-900/15 bg-white p-5">
                <p className="text-sm leading-[1.75] text-plum-900/80">
                  {BEFORE_EXAMPLE.body}
                </p>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-plum-900/60">
                Missing clarity: ambiguous timeline (&ldquo;soon&rdquo;), undecided pricing
                section (&ldquo;maybe&rdquo;), and no mention of budget, assets, or sign-off.
              </p>
            </div>
          </div>

          {/* Center arrow indicator on desktop */}
          <div className="hidden lg:col-span-1 lg:flex lg:justify-center" aria-hidden="true">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-plum-600 text-white shadow-soft">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6l6 6-6 6" />
              </svg>
            </span>
          </div>

          {/* AFTER: Structured BriefReady sheet */}
          <div
            className={`lg:col-span-6 lg:block ${
              mobileTab === 'after' ? 'block' : 'hidden'
            }`}
          >
            <div className="overflow-hidden rounded-3xl border border-plum-950/[0.08] bg-white shadow-paper">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-plum-950 px-6 py-4 text-ivory-50">
                <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-lavender-200">
                  <span className="h-2 w-2 rounded-full bg-gold-500" aria-hidden="true" />
                  After · BriefReady Brief
                </span>
                <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-emerald-200">
                    Confirmed
                  </span>
                  <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-amber-200">
                    Unclear
                  </span>
                  <span className="rounded-full bg-rose-500/25 px-2 py-0.5 text-rose-200">
                    Missing
                  </span>
                </div>
              </div>

              <div className="space-y-5 p-6">
                {/* Brief snapshot */}
                <dl className="grid gap-2.5 sm:grid-cols-2">
                  {AFTER_EXAMPLE.briefFields.map((field) => (
                    <div
                      key={field.label}
                      className="rounded-xl border border-ivory-200 bg-ivory-50/70 px-3.5 py-2.5"
                    >
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-plum-900/50">
                        {field.label}
                      </dt>
                      <dd
                        className={`mt-0.5 text-xs font-semibold leading-relaxed ${
                          field.tone === 'confirmed'
                            ? 'text-plum-950'
                            : field.tone === 'unclear'
                              ? 'text-amber-800'
                              : 'text-rose-800'
                        }`}
                      >
                        {field.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                {/* Classified items with evidence */}
                <div className="space-y-2.5">
                  {AFTER_EXAMPLE.items.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-xl border border-plum-950/[0.08] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-plum-950 sm:text-[13px]">
                          {item.title}
                        </span>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${STATUS_CHIP[item.status]}`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-plum-900/65">
                        <span className="font-semibold text-plum-900/80">Evidence: </span>
                        <span className={item.status === 'Missing' ? 'italic' : ''}>
                          {item.evidence}
                        </span>
                      </p>
                    </div>
                  ))}
                </div>

                {/* Deliverables + Clarification questions */}
                <div className="grid gap-4 border-t border-ivory-200 pt-4 sm:grid-cols-2">
                  <div>
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-plum-700">
                      Confirmed Deliverables
                    </h3>
                    <ul className="mt-2 space-y-1.5">
                      {AFTER_EXAMPLE.deliverables.map((del) => (
                        <li key={del} className="flex items-start gap-2 text-xs text-plum-900/85">
                          <svg
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            aria-hidden="true"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                          <span>{del}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-plum-700">
                      Next Questions
                    </h3>
                    <ul className="mt-2 space-y-2">
                      {AFTER_EXAMPLE.questions.map((q) => (
                        <li key={q.text} className="text-[11.5px] leading-relaxed text-plum-900/80">
                          <span
                            className={`mr-1.5 inline-block rounded-full px-2 py-0.5 text-[9.5px] font-semibold align-middle ${PRIORITY_CHIP[q.priority]}`}
                          >
                            {q.priority}
                          </span>
                          <span className="align-middle">{q.text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
