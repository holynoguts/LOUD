import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { ticketService } from '../services/ticket.service.js';
import { requireAdmin } from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notFound, conflict, badRequest } from '../utils/ApiError.js';
import { deliverEventOutbox } from '../services/event-notification.service.js';
import { admissionWindow } from '../utils/day-selection.js';
import { eventDayDate } from '../../public/event-days.js';
const router = Router();
router.use(requireAdmin);
router.get('/dashboard',
  asyncHandler(async (req, res) => {
    const [events, users, bookings, tickets, totals] = await Promise.all([
      prisma.event.count(),
      prisma.user.count(),
      prisma.booking.count({ where: { status: 'CONFIRMED' } }),
      prisma.ticket.count({ where: { status: 'VALID' } }),
      prisma.booking.aggregate({
        where: { status: 'CONFIRMED', kind: 'PURCHASE' },
        _sum: { totalPrice: true, quantity: true }
      })
    ]);
    res.json({
      events,
      users,
      bookings,
      tickets,
      issuedValue: Number(totals._sum.totalPrice || 0),
      soldCount: Number(totals._sum.quantity || 0)
    });
  }));
router.get('/orders',
  asyncHandler(async (req, res) => {
    const bookings = await prisma.booking.findMany({
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: {
        event: { select: { id: true, title: true } },
        tickets: { select: { code: true, status: true, usedAt: true } },
        user: { select: { id: true, email: true, name: true } }
      }
    });
    res.json(bookings);
  }));
router.get('/check-in/:code',
  asyncHandler(async (req, res) => {
    const code = req.params.code.toUpperCase();
    const t = await ticketService.getByCode(code);
    const dayIndex = t.booking.dayIndex ?? 0;
    const gate = admissionWindow(t.booking.event, dayIndex);
    const valid = t.status === 'VALID' && t.booking.status === 'CONFIRMED' && !t.usedAt;
    res.json({
      code: t.code,
      status: t.status,
      bookingStatus: t.booking.status,
      usedAt: t.usedAt,
      valid,
      canCheckIn: valid && gate.canEnter,
      admissionDate: eventDayDate(t.booking.event, dayIndex),
      dayIndex,
      customerName: t.ownerName || t.booking.customerName,
      event: t.booking.event.title,
      venue: t.booking.event.venue.name,
      zone: t.booking.zoneName,
      seat: t.booking.seatLabel
    });
  }));
router.post('/check-in/:code',
  asyncHandler(async (req, res) => {
    const code = req.params.code.toUpperCase();
    const result = await prisma.$transaction(async (tx) => {
      const ticket = await tx.ticket.findUnique({ where: { code }, include: { booking: { include: { event: true } } } });
      if (!ticket) {
        throw notFound('Билет не найден');
      }
      if (ticket.status !== 'VALID' || ticket.booking.status !== 'CONFIRMED') {
        throw conflict('TICKET_VOID', 'Билет недействителен');
      }
      if (ticket.usedAt) {
        throw conflict('ALREADY_USED', 'Этот билет уже был использован');
      }
      if (!admissionWindow(ticket.booking.event, ticket.booking.dayIndex ?? 0).canEnter) {
        throw conflict('WRONG_EVENT_DAY', 'Этот билет действителен только на выбранный день мероприятия');
      }
      const changed = await tx.ticket.updateMany({
        where: { id: ticket.id, usedAt: null, status: 'VALID' },
        data: { usedAt: new Date() }
      });
      if (changed.count !== 1) {
        throw conflict('ALREADY_USED', 'Этот билет уже был использован');
      }
      return tx.ticket.findUnique({ where: { id: ticket.id }, select: { code: true, usedAt: true } });
    });
    res.json({ ok: true, ...result });
  }));
router.get('/cancellation-refunds',
  asyncHandler(async (req, res) => {
    const rows = await prisma.eventCancellationRefund.findMany({
      take: 300,
      orderBy: { createdAt: 'desc' },
      include: { event: { select: { title: true } }, ticket: { select: { code: true } } }
    });
    res.json(rows);
  }));
router.post('/cancellation-refunds/:id/processed',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const reference = String(req.body?.reference || '').trim();
    if (!Number.isSafeInteger(id) || id < 1) {
      throw badRequest('Некорректный номер возврата');
    }
    if (reference.length < 5 || reference.length > 150) {
      throw badRequest('Укажите подтверждённый идентификатор операции возврата (от 5 до 150 символов)');
    }
    const changed = await prisma.eventCancellationRefund.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'PROCESSED', reference, processedAt: new Date() }
    });
    if (!changed.count) {
      throw conflict('REFUND_ALREADY_PROCESSED', 'Возврат отсутствует или уже обработан');
    }
    res.json(await prisma.eventCancellationRefund.findUnique({ where: { id } }));
  }));
router.get('/mail',
  asyncHandler(async (req, res) => {
    const rows = await prisma.eventMailOutbox.findMany({
      take: 150,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        eventId: true,
        email: true,
        type: true,
        status: true,
        attempts: true,
        sentAt: true,
        lastError: true,
        createdAt: true,
        event: { select: { title: true } }
      }
    });
    res.json(rows);
  }));
router.post('/mail/retry',
  asyncHandler(async (req, res) => {
    const eventId = req.body?.eventId === undefined ? null : Number(req.body.eventId);
    if (eventId !== null && (!Number.isSafeInteger(eventId) || eventId < 1)) {
      throw badRequest('Некорректный номер концерта');
    }
    const rows = await prisma.eventMailOutbox.findMany({
      where: { status: { in: ['PENDING', 'FAILED'] }, ...(eventId ? { eventId } : {}) },
      take: 100,
      orderBy: { createdAt: 'asc' },
      select: { id: true }
    });
    res.json(await deliverEventOutbox(rows.map(row => row.id)));
  }));
export default router;
