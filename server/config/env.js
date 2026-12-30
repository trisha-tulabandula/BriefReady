import dotenv from 'dotenv';

// Load variables from server/.env into process.env once at startup.
dotenv.config();

const DEFAULT_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

function parseAllowedOrigins(rawValue) {
  if (!rawValue || rawValue.trim().length === 0) {
    return DEFAULT_ORIGINS;
  }

  return rawValue
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

// Centralised server configuration.
// NEVER send this object or any secret key inside it to the frontend.
export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  allowedOrigins: parseAllowedOrigins(process.env.CLIENT_ORIGIN),

  // AI settings (used only on the server; mock mode until real API integration).
  aiMode: process.env.AI_MODE || 'mock',
  aiMultiPass: process.env.AI_MULTI_PASS === 'true',
  llmProvider: process.env.LLM_PROVIDER || 'gemini',
  llmModel: process.env.LLM_MODEL || 'gemini-2.5-flash',
  llmApiKey: process.env.LLM_API_KEY || '',
};

export const REQUEST_LIMITS = {
  MIN_CHARS: 10,
  MAX_CHARS: 8000,
  JSON_BODY_LIMIT: '100kb',
};
