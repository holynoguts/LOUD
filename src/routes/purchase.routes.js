import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../services/auth.service.js';
import { purchaseController } from '../controllers/purchase.controller.js';
const router = Router();
router.post('/', requireAuth, asyncHandler(purchaseController.checkout));
export default router;
