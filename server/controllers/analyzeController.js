import { analyzeWithAI } from '../services/aiService.js';

// Controller: receives validated input, invokes the AI service, and sends a structured JSON response.
export async function analyzeClientRequest(req, res, next) {
  try {
    const clientRequest = req.validatedClientRequest;
    const analysis = await analyzeWithAI(clientRequest);

    return res.status(200).json({
      success: true,
      data: analysis,
    });
  } catch (error) {
    return next(error);
  }
}
