import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { callGeminiStructuredAnalysis } from './geminiClient.js';
import { generateDeterministicMockAnalysis } from './mockAnalyzer.js';
import { validateAndNormalizeAnalysis } from '../validators/resultValidator.js';

// Separate AI service module.
// Routes between deterministic, input-aware mock analysis and the configured live LLM provider (Gemini).
// Always runs deterministic quote verification and confirmed-only brief generation.
export async function analyzeWithAI(clientRequest) {
  if (env.aiMode === 'mock') {
    const rawMockResult = generateDeterministicMockAnalysis(clientRequest);
    return validateAndNormalizeAnalysis(rawMockResult, clientRequest, {
      isMock: true,
      provider: 'mock',
      model: null,
    });
  }

  if (env.llmProvider === 'gemini') {
    const rawResult = await callGeminiStructuredAnalysis(clientRequest);
    return validateAndNormalizeAnalysis(rawResult, clientRequest, {
      isMock: false,
      provider: 'gemini',
      model: env.llmModel,
    });
  }

  throw new AppError(
    501,
    'UNSUPPORTED_LLM_PROVIDER',
    `Configured LLM provider "${env.llmProvider}" is not supported yet. Use "gemini" or AI_MODE=mock.`
  );
}
