import { Router } from 'express';
import { requireAuth } from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { cartController } from '../controllers/cart.controller.js';

const router = Router();
router.post('/checkout', requireAuth, asyncHandler(cartController.checkout));
export default router;
