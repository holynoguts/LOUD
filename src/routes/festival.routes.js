import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { requireAuth, requireAdmin } from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest, notFound, conflict } from '../utils/ApiError.js';
import { eventDayCount, eventDayDate } from '../../public/event-days.js';
const router = Router();
function id(x) {
  const n = Number(x);
  if (!Number.isSafeInteger(n) || n < 1 || n > 2147483647) {
    throw badRequest('Неверный ID');
  }
  return n;
}
function slotInput(value, event) {
  const dayIndex = value?.dayIndex;
  const artistId = value?.artistId;
  if (!Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex >= eventDayCount(event)) {
    throw badRequest('Укажите день фестиваля');
  }
  if (!Number.isSafeInteger(artistId) || artistId < 1) {
    throw badRequest('Выберите артиста');
  }
  const stage = String(value?.stage || '').trim();
  if (!stage || stage.length > 80) {
    throw badRequest('Название сцены: 1–80 символов');
  }
  const startsAt = new Date(value?.startsAt);
  const endsAt = new Date(value?.endsAt);
  if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt) {
    throw badRequest('Неверное время выступления');
  }
  const start = eventDayDate(event, dayIndex).getTime();
  const min = start - 8 * 3600000;
  const max = start + 30 * 3600000;
  if (startsAt.getTime() < min || endsAt.getTime() > max) {
    throw badRequest('Время выступления не совпадает с выбранным днём фестиваля');
  }
  return { dayIndex, artistId, stage, startsAt, endsAt };
}
router.get('/events/:id/lineup',
  asyncHandler(async (req, res) => {
    const eventId = id(req.params.id);
    if (!await prisma.event.findUnique({ where: { id: eventId }, select: { id: true } })) {
      throw notFound('Событие не найдено');
    }
    res.json(await prisma.festivalSlot.findMany({
      where: { eventId },
      include: { artist: { select: { id: true, name: true, genre: true } } },
      orderBy: [{ dayIndex: 'asc' }, { startsAt: 'asc' }, { stage: 'asc' }]
    }));
  }));
router.post('/admin/events/:id/lineup',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const eventId = id(req.params.id);
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw notFound('Событие не найдено');
    }
    const data = slotInput(req.body, event);
    if (!await prisma.artist.findUnique({ where: { id: data.artistId } })) {
      throw notFound('Артист не найден');
    }
    const slot = await prisma.festivalSlot.create({ data: { eventId, ...data }, include: { artist: true } });
    res.status(201).json(slot);
  }));
router.delete('/admin/lineup/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const result = await prisma.festivalSlot.deleteMany({ where: { id: id(req.params.id) } });
    if (!result.count) {
      throw notFound('Выступление не найдено');
    }
    res.json({ ok: true });
  }));
router.get('/me/favorites',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json((await prisma.eventFavorite.findMany({
      where: { userId: req.user.id },
      select: { eventId: true },
      orderBy: { createdAt: 'desc' }
    })).map(x => x.eventId));
  }));
router.post('/me/favorites/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const eventId = id(req.params.id);
    if (!await prisma.event.findUnique({ where: { id: eventId }, select: { id: true } })) {
      throw notFound('Событие не найдено');
    }
    await prisma.eventFavorite.upsert({
      where: { userId_eventId: { userId: req.user.id, eventId } },
      create: { userId: req.user.id, eventId },
      update: {}
    });
    res.status(201).json({ ok: true });
  }));
router.delete('/me/favorites/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    await prisma.eventFavorite.deleteMany({ where: { userId: req.user.id, eventId: id(req.params.id) } });
    res.json({ ok: true });
  }));
export default router;
