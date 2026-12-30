import { useEffect, useState } from 'react';
import { isQuestionAnswered } from '../utils/suggestedAnswerOptions.js';

// Reusable selectable option chips for single-select or multi-select clarification answers,
// plus optional "Other" custom text input. Visually distinguishes draft answers from confirmed facts.
export default function QuestionAnswerInput({
  questionId,
  selectionType = 'single',
  suggestedOptions = [],
  allowOther = true,
  answer,
  onChangeAnswer,
  onClearAnswer,
}) {
  const selectedOptions = answer?.selectedOptions || [];
  const customText = answer?.customText || '';
  const hasCustomText = customText.trim().length > 0;

  const [showOther, setShowOther] = useState(hasCustomText);
  const [otherDraft, setOtherDraft] = useState(customText);

  useEffect(() => {
    setOtherDraft(customText);
    if (customText.trim().length > 0) {
      setShowOther(true);
    }
  }, [questionId, customText]);

  const answered = isQuestionAnswered(answer);
  const isMulti = selectionType === 'multiple';

  function handleOptionClick(option) {
    if (isMulti) {
      const exists = selectedOptions.includes(option);
      const nextSelected = exists
        ? selectedOptions.filter((item) => item !== option)
        : [...selectedOptions, option];
      onChangeAnswer(questionId, {
        selectedOptions: nextSelected,
        customText: showOther ? otherDraft.trim() : customText,
      });
    } else {
      const isAlreadySelected =
        selectedOptions.length === 1 && selectedOptions[0] === option;
      onChangeAnswer(questionId, {
        selectedOptions: isAlreadySelected ? [] : [option],
        customText: isAlreadySelected ? customText : showOther ? otherDraft.trim() : '',
      });
      if (!isAlreadySelected && showOther && !otherDraft.trim()) {
        setShowOther(false);
      }
    }
  }

  function handleToggleOther() {
    if (showOther) {
      setShowOther(false);
      setOtherDraft('');
      onChangeAnswer(questionId, {
        selectedOptions,
        customText: '',
      });
    } else {
      setShowOther(true);
    }
  }

  function handleOtherChange(event) {
    const nextText = event.target.value;
    setOtherDraft(nextText);
    onChangeAnswer(questionId, {
      // Single-select switches cleanly to the custom answer when typing in "Other".
      selectedOptions: isMulti ? selectedOptions : nextText.trim() ? [] : selectedOptions,
      customText: nextText,
    });
  }

  function handleClear() {
    setShowOther(false);
    setOtherDraft('');
    onClearAnswer(questionId);
  }

  return (
    <div className="mt-3 border-t border-ws-border/70 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ws-muted">
          Suggested answers ({isMulti ? 'select one or more' : 'choose one'})
        </span>

        {answered && (
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-ws-section px-2 py-0.5 text-[10px] font-semibold text-plum-900 ring-1 ring-inset ring-ws-border">
              Draft Answer
            </span>
            <button
              type="button"
              onClick={handleClear}
              className="text-[11px] font-medium text-ws-muted underline-offset-2 hover:text-plum-900 hover:underline"
            >
              Clear answer
            </button>
          </div>
        )}
      </div>

      {/* Selectable option chips */}
      <div
        className="mt-2.5 flex flex-wrap gap-2"
        role={isMulti ? 'group' : 'radiogroup'}
        aria-label="Suggested answer options"
      >
        {suggestedOptions.map((option) => {
          const isSelected = selectedOptions.includes(option);
          return (
            <button
              key={option}
              type="button"
              onClick={() => handleOptionClick(option)}
              aria-pressed={isSelected}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-left text-xs font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-600 ${
                isSelected
                  ? 'border-plum-600 bg-plum-600 text-white shadow-sm'
                  : 'border-ws-border bg-ws-surface text-ws-ink hover:border-plum-600/50 hover:bg-ws-section hover:text-plum-900'
              }`}
            >
              {isSelected && (
                <svg
                  className="h-3 w-3 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              )}
              <span>{option}</span>
            </button>
          );
        })}

        {allowOther && (
          <button
            type="button"
            onClick={handleToggleOther}
            aria-pressed={showOther}
            className={`inline-flex items-center gap-1.5 rounded-full border border-dashed px-3 py-1.5 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-600 ${
              showOther
                ? 'border-plum-900 bg-ws-section text-plum-900'
                : 'border-plum-600/40 bg-white text-plum-600 hover:bg-ws-section'
            }`}
          >
            <span>Other</span>
          </button>
        )}
      </div>

      {/* Custom text input when "Other" is active */}
      {allowOther && showOther && (
        <div className="mt-2.5">
          <input
            type="text"
            value={otherDraft}
            onChange={handleOtherChange}
            placeholder="Type a custom draft answer..."
            aria-label="Custom answer"
            className="w-full rounded-xl border border-plum-600/45 bg-ws-surface px-3.5 py-2 text-xs text-ws-ink placeholder:text-ws-muted/65 focus:bg-white focus:outline-none focus:ring-2 focus:ring-lavender-200"
          />
        </div>
      )}

      {answered && (
        <p className="mt-2 text-[11px] italic text-ws-muted">
          Saved as a draft only — not marked Confirmed until verified with your client.
        </p>
      )}
    </div>
  );
}
