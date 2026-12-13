import { Router } from 'express';
import { requireAdmin } from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { productController } from '../controllers/product.controller.js';

const router = Router();
router.get('/', asyncHandler(productController.list));
router.get('/:id', asyncHandler(productController.get));
router.post('/', requireAdmin, asyncHandler(productController.create));
router.patch('/:id', requireAdmin, asyncHandler(productController.update));
router.delete('/:id', requireAdmin, asyncHandler(productController.remove));
export default router;
