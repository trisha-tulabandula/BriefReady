import express from 'express';
import cors from 'cors';
import { env, REQUEST_LIMITS } from './config/env.js';
import analyzeRoutes from './routes/analyzeRoutes.js';
import {
  AppError,
  errorHandler,
  notFoundHandler,
} from './middleware/errorHandler.js';

const app = express();

// Configure CORS for local development.
// Allows configured frontend origins and non-browser tools (curl / Postman with no Origin header).
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new AppError(
          403,
          'CORS_ORIGIN_DENIED',
          `Origin "${origin}" is not allowed by server CORS configuration.`
        )
      );
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  })
);

// Reject overly large request payloads before they hit route handlers.
app.use(express.json({ limit: REQUEST_LIMITS.JSON_BODY_LIMIT }));

// Health check endpoint (never returns API keys or secret values).
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    message: 'BriefReady backend server is running.',
    mode: env.aiMode,
    timestamp: new Date().toISOString(),
  });
});

// Analysis API endpoint.
app.use('/api/analyze', analyzeRoutes);

// Structured 404 and central error handlers.
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(env.port, () => {
  console.log(`BriefReady server listening on http://localhost:${env.port}`);
  console.log(`Allowed CORS origins: ${env.allowedOrigins.join(', ')}`);
  console.log(`AI mode: ${env.aiMode} (no secrets logged)`);
});
