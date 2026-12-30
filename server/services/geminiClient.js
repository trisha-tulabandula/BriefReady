import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  BRIEFREADY_RESPONSE_SCHEMA,
  BRIEFREADY_REVIEW_INSTRUCTION,
  BRIEFREADY_SYSTEM_INSTRUCTION,
  buildReviewPrompt,
  buildUserPrompt,
} from '../prompts/analyzePrompt.js';

const REQUEST_TIMEOUT_MS = 30000;

async function invokeGeminiJson(systemText, userText) {
  if (!env.llmApiKey) {
    throw new AppError(
      503,
      'AI_NOT_CONFIGURED',
      'Gemini API key is missing on the server. Set LLM_API_KEY in server/.env or keep AI_MODE=mock.'
    );
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.llmModel
  )}:generateContent`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.llmApiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemText }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userText }],
          },
        ],
        generationConfig: {
          temperature: 0.05,
          responseMimeType: 'application/json',
          responseSchema: BRIEFREADY_RESPONSE_SCHEMA,
        },
      }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new AppError(
        504,
        'AI_TIMEOUT',
        'The AI analysis request timed out. Please try again.'
      );
    }

    throw new AppError(
      502,
      'AI_NETWORK_ERROR',
      'Could not reach the configured AI provider from the server.'
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new AppError(
        502,
        'AI_AUTH_ERROR',
        'AI provider rejected the server API credentials. Check LLM_API_KEY in server/.env.'
      );
    }

    if (response.status === 429) {
      throw new AppError(
        429,
        'AI_RATE_LIMITED',
        'AI provider rate limit reached. Please wait a moment and try again.'
      );
    }

    throw new AppError(
      502,
      'AI_PROVIDER_ERROR',
      `AI provider returned status ${response.status}.`
    );
  }

  const payload = await response.json();
  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    throw new AppError(
      502,
      'AI_EMPTY_RESPONSE',
      'The AI provider returned an empty analysis response.'
    );
  }

  try {
    return JSON.parse(rawText);
  } catch {
    throw new AppError(
      502,
      'AI_INVALID_RESPONSE',
      'The AI provider did not return valid JSON.'
    );
  }
}

// Structured Gemini analysis pipeline.
// Pass 1: 9-step extraction & classification with strict responseSchema.
// Pass 2 (optional, AI_MULTI_PASS=true): quality-assurance audit against original text.
// Deterministic quote & rule validation always runs afterward in resultValidator.js.
export async function callGeminiStructuredAnalysis(clientRequest) {
  const firstPass = await invokeGeminiJson(
    BRIEFREADY_SYSTEM_INSTRUCTION,
    buildUserPrompt(clientRequest)
  );

  if (!env.aiMultiPass) {
    return firstPass;
  }

  try {
    return await invokeGeminiJson(
      BRIEFREADY_REVIEW_INSTRUCTION,
      buildReviewPrompt(clientRequest, firstPass)
    );
  } catch {
    // If optional review pass fails (e.g. rate limit), keep Pass 1 for deterministic validation.
    return firstPass;
  }
}
