import { useState } from 'react';
import SectionCard from './SectionCard.jsx';
import StatusBadge from './StatusBadge.jsx';
import EvidenceSnippet from './EvidenceSnippet.jsx';
import { isVerifiedConfirmedItem } from '../utils/normalizeAnalysis.js';

// Separates VERIFIED CONFIRMED deliverables (checkable) from UNCONFIRMED, MISSING,
// or NEEDS REVIEW deliverables using layered Soft Lavender + Purple styling.
export default function DeliverablesChecklistSection({
  items,
  selectedId,
  onSelect,
}) {
  const confirmedItems = items.filter(isVerifiedConfirmedItem);
  const unconfirmedItems = items.filter((item) => !isVerifiedConfirmedItem(item));

  const [checkedIds, setCheckedIds] = useState(() =>
    confirmedItems.map((item) => item.id)
  );

  function toggleChecked(event, id) {
    event.stopPropagation();
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id]
    );
  }

  return (
    <SectionCard
      id="section-deliverables"
      title="Deliverables"
      subtitle="Only quote-verified, explicitly requested deliverables can be ticked as confirmed."
      count={items.length}
      countTone="confirmed"
      accent
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
            Confirmed Deliverables ({confirmedItems.length})
          </h3>
          {confirmedItems.length > 0 && (
            <span className="text-[11px] font-medium text-ws-muted">
              {checkedIds.length} of {confirmedItems.length} ticked
            </span>
          )}
        </div>

        {confirmedItems.length === 0 ? (
          <p className="mt-2.5 rounded-2xl border border-dashed border-ws-border bg-white px-4 py-3 text-xs italic text-ws-muted">
            No verified confirmed deliverables yet — To be confirmed.
          </p>
        ) : (
          <div className="mt-2.5 space-y-2.5">
            {confirmedItems.map((item) => {
              const isSelected = selectedId === item.id;
              const isChecked = checkedIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  onClick={() =>
                    onSelect({ ...item, label: 'Deliverable', title: item.title })
                  }
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect({ ...item, label: 'Deliverable', title: item.title });
                    }
                  }}
                  aria-pressed={isSelected}
                  className={`cursor-pointer rounded-r-2xl rounded-l-md border border-l-[3px] border-l-emerald-500 p-4 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-600 ${
                    isSelected
                      ? 'border-emerald-300 bg-emerald-50/40 ring-1 ring-emerald-200'
                      : 'border-ws-border bg-white hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(event) => toggleChecked(event, item.id)}
                      onClick={(event) => event.stopPropagation()}
                      aria-label={`Mark "${item.title}" checked`}
                      className="mt-1 h-4 w-4 rounded border-ws-border text-plum-600 focus:ring-plum-600"
                    />
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-sm font-semibold ${
                            isChecked ? 'text-ws-ink' : 'text-ws-muted'
                          }`}
                        >
                          {item.title}
                        </span>
                        <StatusBadge status="Confirmed" showDot />
                      </div>
                      <p className="mt-1 text-xs text-ws-muted">{item.note}</p>
                      <EvidenceSnippet evidence={item.evidence} status="Confirmed" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {unconfirmedItems.length > 0 && (
        <div className="mt-6 border-t border-ws-border pt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-ws-muted">
            Pending Confirmation / Needs Review ({unconfirmedItems.length})
          </h3>
          <div className="mt-2.5 space-y-2.5">
            {unconfirmedItems.map((item) => {
              const isSelected = selectedId === item.id;
              const isFlagged = Boolean(
                item.needsReview || item.evidenceVerified === false
              );
              const badgeStatus = isFlagged ? 'Needs Review' : item.status;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onSelect({
                      ...item,
                      label: isFlagged ? 'Needs Review' : 'Pending Deliverable',
                      title: item.title,
                    })
                  }
                  aria-pressed={isSelected}
                  className={`w-full rounded-2xl border border-dashed p-4 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-600 ${
                    isSelected
                      ? isFlagged
                        ? 'border-rose-400 bg-rose-50/45'
                        : 'border-amber-400 bg-amber-50/45'
                      : isFlagged
                        ? 'border-rose-300 bg-rose-50/30 hover:border-rose-400'
                        : 'border-ws-border bg-ws-bg/55 hover:border-plum-600/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ws-ink">
                      {item.title}
                    </span>
                    <StatusBadge status={badgeStatus} showDot />
                  </div>
                  <p className="mt-1 text-xs text-ws-muted">{item.note}</p>
                  <EvidenceSnippet
                    evidence={item.evidence}
                    status={item.status}
                    needsReview={item.needsReview}
                    evidenceVerified={item.evidenceVerified}
                    reviewReason={item.reviewReason}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </SectionCard>
  );
}
