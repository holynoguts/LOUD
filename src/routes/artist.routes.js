import { requireAdmin } from '../services/auth.service.js';
import { Router } from 'express';
import { artistController } from '../controllers/artist.controller.js';
import { asyncHandler } from '../utils/asyncHandler.js';
const router = Router();
router.get('/', asyncHandler(artistController.list));
router.get('/:id', asyncHandler(artistController.get));
router.post('/', requireAdmin, asyncHandler(artistController.create));
export default router;
