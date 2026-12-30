import { REQUEST_LIMITS } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

// Express middleware validating POST /api/analyze requests before calling the controller.
export function validateAnalyzeRequest(req, _res, next) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return next(
      new AppError(
        400,
        'INVALID_BODY',
        'Request body must be a JSON object containing a "clientRequest" string.'
      )
    );
  }

  const { clientRequest } = req.body;

  if (typeof clientRequest !== 'string') {
    return next(
      new AppError(
        400,
        'INVALID_REQUEST_TYPE',
        'The "clientRequest" field is required and must be a text string.'
      )
    );
  }

  const trimmedRequest = clientRequest.trim();

  if (trimmedRequest.length === 0) {
    return next(
      new AppError(
        400,
        'EMPTY_REQUEST',
        'Please provide a non-empty client project request.'
      )
    );
  }

  if (trimmedRequest.length < REQUEST_LIMITS.MIN_CHARS) {
    return next(
      new AppError(
        400,
        'REQUEST_TOO_SHORT',
        `Please provide at least ${REQUEST_LIMITS.MIN_CHARS} characters so there is enough context to analyse.`,
        {
          minLength: REQUEST_LIMITS.MIN_CHARS,
          actualLength: trimmedRequest.length,
        }
      )
    );
  }

  if (clientRequest.length > REQUEST_LIMITS.MAX_CHARS) {
    return next(
      new AppError(
        400,
        'REQUEST_TOO_LONG',
        `Client request exceeds the maximum limit of ${REQUEST_LIMITS.MAX_CHARS.toLocaleString()} characters.`,
        {
          maxLength: REQUEST_LIMITS.MAX_CHARS,
          actualLength: clientRequest.length,
        }
      )
    );
  }

  // Attach clean trimmed text for downstream controller and AI service.
  req.validatedClientRequest = trimmedRequest;
  return next();
}
