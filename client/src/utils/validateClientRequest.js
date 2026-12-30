import { INPUT_LIMITS } from '../data/mockAnalysis.js';

// Pure helper function that validates a client request before submission.
// Returns { isValid: boolean, error: string, trimmedValue: string }.
export function validateClientRequest(rawValue) {
  const trimmedValue = (rawValue || '').trim();

  if (trimmedValue.length === 0) {
    return {
      isValid: false,
      error: 'Please paste a client project request before analysing.',
      trimmedValue,
    };
  }

  if (trimmedValue.length < INPUT_LIMITS.MIN_CHARS) {
    return {
      isValid: false,
      error: `Please enter at least ${INPUT_LIMITS.MIN_CHARS} characters so there is enough context to review.`,
      trimmedValue,
    };
  }

  if (rawValue.length > INPUT_LIMITS.MAX_CHARS) {
    return {
      isValid: false,
      error: `Please shorten the message to ${INPUT_LIMITS.MAX_CHARS.toLocaleString()} characters or fewer.`,
      trimmedValue,
    };
  }

  return {
    isValid: true,
    error: '',
    trimmedValue,
  };
}
