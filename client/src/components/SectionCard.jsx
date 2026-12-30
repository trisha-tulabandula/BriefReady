// Editorial document section container using layered Soft Lavender + Purple surfaces.
export default function SectionCard({
  id,
  title,
  subtitle,
  count,
  countTone = 'lavender',
  accent = false,
  children,
}) {
  const toneClasses = {
    confirmed: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    unclear: 'bg-amber-50 text-amber-800 ring-amber-200',
    missing: 'bg-rose-50/80 text-rose-800 ring-rose-200',
    review: 'bg-rose-50 text-rose-800 ring-rose-300',
    lavender: 'bg-white text-plum-900 ring-ws-border',
    blue: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
    slate: 'bg-rose-50/80 text-rose-800 ring-rose-200',
    navy: 'bg-white text-plum-900 ring-ws-border',
  };

  return (
    <section
      id={id}
      className={`scroll-mt-24 overflow-hidden rounded-3xl border border-ws-border bg-ws-surface shadow-soft ${
        accent ? 'border-t-[3px] border-t-plum-600' : ''
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ws-border bg-ws-section/65 px-6 py-4 sm:px-7">
        <div>
          <h2 className="font-display text-lg font-semibold text-plum-900 sm:text-xl">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs leading-relaxed text-ws-muted">
              {subtitle}
            </p>
          )}
        </div>

        {typeof count === 'number' && (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
              toneClasses[countTone] || toneClasses.lavender
            }`}
          >
            {count}
          </span>
        )}
      </div>

      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}
