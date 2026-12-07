import { Router } from 'express';
import { ticketController } from '../controllers/ticket.controller.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../services/auth.service.js';
const router = Router();
router.get('/:code/qr.svg', requireAuth, asyncHandler(ticketController.qr));
router.get('/:code/svg', requireAuth, asyncHandler(ticketController.svg));
router.get('/:code', requireAuth, asyncHandler(ticketController.get));
export default router;
