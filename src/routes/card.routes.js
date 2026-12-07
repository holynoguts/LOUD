import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { requireAuth } from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest, notFound } from '../utils/ApiError.js';
import { parseId } from '../utils/validation.js';
import { validateCardMetadata } from '../utils/card-details.js';

const router = Router();
router.use(requireAuth);

router.get('/',
  asyncHandler(async (req, res) => {
    const cards = await prisma.savedCard.findMany({
      where: { userId: req.user.id },
      orderBy: { id: 'desc' },
      select: {
        id: true,
        label: true,
        bank: true,
        brand: true,
        last4: true,
        expiryMonth: true,
        expiryYear: true
      }
    });
    res.json(cards);
  }));

router.post('/',
  asyncHandler(async (req, res) => {
    let details;
    try {
      details = validateCardMetadata(req.body);
    } catch (error) {
      throw badRequest(error.message);
    }
    const count = await prisma.savedCard.count({ where: { userId: req.user.id } });
    if (count >= 5) {
      throw badRequest('Можно сохранить не более пяти карт');
    }

    const card = await prisma.savedCard.create({
      data: { ...details, userId: req.user.id },
      select: {
        id: true,
        label: true,
        bank: true,
        brand: true,
        last4: true,
        expiryMonth: true,
        expiryYear: true
      }
    });
    res.status(201).json(card);
  }));

router.delete('/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const removed = await prisma.savedCard.deleteMany({ where: { id, userId: req.user.id } });
    if (!removed.count) {
      throw notFound('Карта не найдена');
    }
    res.json({ ok: true });
  }));

export default router;
