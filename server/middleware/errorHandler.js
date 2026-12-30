// Custom application error class so validators, middleware, and controllers
// can all return consistent, structured JSON error responses.
export class AppError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

// Catch-all for unknown API routes.
export function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route not found: ${req.method} ${req.originalUrl}`,
      details: null,
    },
  });
}

// Central Express error handler (must have 4 parameters: err, req, res, next).
// Never returns stack traces or secret environment values to clients.
export function errorHandler(err, req, res, _next) {
  // Handle malformed JSON bodies rejected by express.json().
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Request body must be valid JSON.',
        details: null,
      },
    });
  }

  // Handle oversized request bodies rejected by express.json({ limit }).
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload is too large. Please send a shorter client message.',
        details: null,
      },
    });
  }

  // Handle known structured application errors (validation, CORS, etc.).
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    });
  }

  // Log unexpected internal errors on the server only (no secrets exposed).
  console.error('Unhandled server error:', err.message);

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred on the server.',
      details: null,
    },
  });
}
