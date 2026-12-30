import { Router } from 'express';
import { validateAnalyzeRequest } from '../validators/requestValidator.js';
import { analyzeClientRequest } from '../controllers/analyzeController.js';

const router = Router();

// POST /api/analyze
// Runs input validation first, then hands off to the controller.
router.post('/', validateAnalyzeRequest, analyzeClientRequest);

export default router;
