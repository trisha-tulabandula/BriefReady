import { useState } from 'react';
import StatusBadge from './StatusBadge.jsx';
import CopyButton from './CopyButton.jsx';
import {
  formatBriefFieldForCopy,
  formatEntireBriefForCopy,
} from '../utils/formatForCopy.js';

function isPlaceholderValue(value) {
  const normalized = (value || '').trim().toLowerCase();
  return normalized.length === 0 || normalized === 'to be confirmed';
}

// Formatted document-style editable project brief + deliverables checklist.
// Styled in Soft Lavender (#F0EBF8/#E7DDF4/#FBF9FE) + Purple (#6844B5/#39236D).
// CRITICAL RULE: Editing a Missing or Unclear field NEVER auto-marks it Confirmed.
export default function EditableBriefSection({
  briefFields,
  originalBriefFields,
  deliverables,
  originalDeliverables,
  showComparison,
  onUpdateField,
  onVerifyField,
  onResetField,
  onToggleDeliverableChecked,
  onVerifyDeliverable,
  onResetDeliverable,
}) {
  const [editingFieldId, setEditingFieldId] = useState(null);
  const [draftValue, setDraftValue] = useState('');

  function startEditing(field) {
    setEditingFieldId(field.id);
    setDraftValue(field.value);
  }

  function cancelEditing() {
    setEditingFieldId(null);
    setDraftValue('');
  }

  function saveEditing(fieldId) {
    const cleaned = draftValue.trim();
    const nextValue = cleaned.length === 0 ? 'To be confirmed' : cleaned;
    onUpdateField(fieldId, nextValue);
    setEditingFieldId(null);
    setDraftValue('');
  }

  const confirmedDeliverables = deliverables.filter(
    (d) => d.status === 'Confirmed' && d.evidenceVerified !== false && !d.needsReview
  );
  const pendingDeliverables = deliverables.filter(
    (d) => !(d.status === 'Confirmed' && d.evidenceVerified !== false && !d.needsReview)
  );

  const entireBriefText = formatEntireBriefForCopy(briefFields, deliverables);

  return (
    <div className="space-y-6">
      {/* Structured Editable Brief Document */}
      <section className="overflow-hidden rounded-3xl border border-ws-border border-t-[3px] border-t-plum-600 bg-ws-surface shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ws-border bg-ws-section/70 px-6 py-4 sm:px-7">
          <div>
            <h2 className="font-display text-lg font-semibold text-plum-900 sm:text-xl">
              Structured Project Brief
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-ws-muted">
              Edit any field below. Editing a missing or unclear field keeps its current
              status until you explicitly verify it as confirmed.
            </p>
          </div>
          <CopyButton
            text={entireBriefText}
            label="Copy Entire Brief"
            copiedLabel="Brief Copied!"
            variant="primary"
          />
        </div>

        <div className="space-y-3.5 p-5 sm:p-6">
          {briefFields.map((field) => {
            const originalField = originalBriefFields.find((o) => o.id === field.id);
            const isEditing = editingFieldId === field.id;
            const isTbc = isPlaceholderValue(field.value);
            const canVerify =
              field.status !== 'Confirmed' && !isTbc && !isEditing;

            return (
              <div
                key={field.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  field.status === 'Confirmed'
                    ? 'border-emerald-200/90 bg-white'
                    : isTbc
                      ? 'border-dashed border-rose-200/90 bg-[#FAF4F7]'
                      : 'border-lavender-300/70 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-plum-900">
                      {field.label}
                    </h3>
                    <StatusBadge status={field.status} showDot />
                    {(isTbc || field.status === 'Unclear') && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                        To be confirmed
                      </span>
                    )}
                    {field.isEdited && (
                      <span className="rounded-full bg-ws-section px-2 py-0.5 text-[11px] font-semibold text-plum-900 ring-1 ring-inset ring-ws-border">
                        {field.status === 'Confirmed'
                          ? 'Edited & Verified'
                          : 'Edited (Unverified)'}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEditing(field)}
                        className="rounded-full border border-ws-border bg-white px-2.5 py-1 text-[11px] font-semibold text-plum-600 transition-colors hover:border-plum-600/40 hover:bg-ws-section hover:text-plum-900"
                      >
                        Edit
                      </button>
                    )}

                    {canVerify && (
                      <button
                        type="button"
                        onClick={() => onVerifyField(field.id)}
                        title="Only mark confirmed after verifying this detail with the client"
                        className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                      >
                        Mark Verified
                      </button>
                    )}

                    {field.isEdited && !isEditing && (
                      <button
                        type="button"
                        onClick={() => onResetField(field.id)}
                        className="rounded-full px-2 py-1 text-[11px] font-medium text-ws-muted hover:bg-ws-section hover:text-plum-900"
                      >
                        Reset
                      </button>
                    )}

                    <CopyButton
                      text={formatBriefFieldForCopy(field)}
                      label="Copy"
                      size="xs"
                      ariaLabel={`Copy ${field.label}`}
                    />
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-3 space-y-2.5">
                    <textarea
                      rows={3}
                      value={draftValue}
                      onChange={(e) => setDraftValue(e.target.value)}
                      placeholder='Enter details or leave as "To be confirmed"'
                      className="w-full resize-y rounded-xl border border-plum-600/60 bg-white p-3 text-sm text-ws-ink focus:outline-none focus:ring-2 focus:ring-lavender-200"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] text-ws-muted">
                        Saving changes will <strong>not</strong> automatically mark this
                        field as Confirmed.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={cancelEditing}
                          className="rounded-full border border-ws-border bg-white px-3.5 py-1.5 text-xs font-semibold text-ws-ink hover:bg-ws-bg"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEditing(field.id)}
                          className="rounded-full bg-plum-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-plum-800"
                        >
                          Save Draft
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p
                    className={`mt-2.5 text-sm leading-relaxed ${
                      isTbc ? 'italic font-medium text-amber-800' : 'text-ws-ink'
                    }`}
                  >
                    {field.value}
                  </p>
                )}

                {showComparison && originalField && (
                  <div className="mt-3 rounded-xl border border-ws-border bg-ws-section/65 px-3.5 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-plum-900">
                        Original Analysis:
                      </span>
                      <StatusBadge status={originalField.status} />
                    </div>
                    <p className="mt-1 text-ws-ink/80">
                      {originalField.value}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Deliverables Checklist Document */}
      <section className="overflow-hidden rounded-3xl border border-ws-border bg-ws-surface shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ws-border bg-ws-section/70 px-6 py-4 sm:px-7">
          <div>
            <h2 className="font-display text-lg font-semibold text-plum-900 sm:text-xl">
              Deliverables Checklist
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-ws-muted">
              Only explicitly verified deliverables can be checked off. Pending items
              stay separated until confirmed with the client.
            </p>
          </div>
          <CopyButton
            text={
              confirmedDeliverables
                .map((d) => `[${d.checked ? 'x' : ' '}] ${d.title}`)
                .join('\n') || 'To be confirmed'
            }
            label="Copy Confirmed"
            size="sm"
          />
        </div>

        <div className="p-5 sm:p-6">
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-800">
              Confirmed ({confirmedDeliverables.length})
            </p>
            {confirmedDeliverables.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-ws-border bg-white px-4 py-3 text-xs italic text-ws-muted">
                No deliverables confirmed yet — To be confirmed.
              </p>
            ) : (
              confirmedDeliverables.map((item) => {
                const orig = originalDeliverables.find((o) => o.id === item.id);
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-white p-3.5"
                  >
                    <label className="flex flex-1 cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={Boolean(item.checked)}
                        onChange={() => onToggleDeliverableChecked(item.id)}
                        className="mt-0.5 h-4 w-4 rounded border-ws-border text-plum-600 focus:ring-plum-600"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-ws-ink">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block text-xs text-ws-muted">
                          {item.note}
                        </span>
                        {showComparison && orig && orig.status !== item.status && (
                          <span className="mt-1 inline-block text-[11px] text-ws-muted">
                            Original status: <strong className="text-plum-900">{orig.status}</strong>
                          </span>
                        )}
                      </span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status="Confirmed" showDot />
                      {item.isManuallyVerified && (
                        <button
                          type="button"
                          onClick={() => onResetDeliverable(item.id)}
                          className="rounded-full px-2 py-0.5 text-[11px] font-medium text-ws-muted hover:bg-ws-section hover:text-plum-900"
                        >
                          Revert
                        </button>
                      )}
                      <CopyButton text={item.title} label="Copy" size="xs" />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {pendingDeliverables.length > 0 && (
            <div className="mt-5 space-y-2.5 border-t border-ws-border pt-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ws-muted">
                Pending / Needs Review ({pendingDeliverables.length})
              </p>
              {pendingDeliverables.map((item) => {
                const isFlagged = Boolean(item.needsReview || item.evidenceVerified === false);
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-dashed p-3.5 ${
                      isFlagged
                        ? 'border-rose-300 bg-rose-50/35'
                        : 'border-ws-border bg-ws-bg/55'
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-ws-ink">
                          {item.title}
                        </span>
                        <StatusBadge
                          status={isFlagged ? 'Needs Review' : item.status}
                          showDot
                        />
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                          To be confirmed
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ws-muted">{item.note}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onVerifyDeliverable(item.id)}
                        className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        Mark Verified
                      </button>
                      <CopyButton
                        text={`${item.title} [To be confirmed]`}
                        label="Copy"
                        size="xs"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
