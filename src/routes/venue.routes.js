import { requireAdmin } from '../services/auth.service.js';
import { Router } from 'express';
import { venueController } from '../controllers/venue.controller.js';
import { asyncHandler } from '../utils/asyncHandler.js';
const router = Router();
router.get('/', asyncHandler(venueController.list));
router.get('/:id', asyncHandler(venueController.get));
router.post('/', requireAdmin, asyncHandler(venueController.create));
export default router;
