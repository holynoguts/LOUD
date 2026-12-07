import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { requireAdmin, requireAuth } from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest, notFound, ApiError } from '../utils/ApiError.js';
import { promoService } from '../services/fans.service.js';
import { ticketEmail, sendMail } from '../services/mail.service.js';
const router = Router();
function parseIdParam(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw badRequest('Некорректный ID');
  }
  return id;
}
router.post('/promo/quote',
  asyncHandler(async (req, res) => {
    const eventId = parseIdParam(req.body?.eventId);
    const subtotal = Number(req.body?.subtotal);
    if (!Number.isFinite(subtotal) || subtotal < 0 || subtotal > 10000000) {
      throw badRequest('Некорректная сумма');
    }
    const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true } });
    if (!event) {
      throw notFound('Концерт не найден');
    }
    res.json(await promoService.quote(eventId, req.body?.code, subtotal));
  }));
router.get('/mail/status',
  requireAuth,
  (req, res) => res.json({
    configured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.SMTP_FROM)
  }));
router.get('/me/tickets',
  requireAuth,
  asyncHandler(async (req, res) => {
    const tickets = await prisma.ticket.findMany({
      where: {
        OR: [{ ownerUserId: req.user.id }, { ownerUserId: null, booking: { userId: req.user.id } }]
      },
      include: {
        booking: {
          include: {
            event: {
              include: {
                venue: true,
                artist: true,
                performers: { include: { artist: true } }
              }
            }
          }
        }
      },
      orderBy: { issuedAt: 'desc' }
    });
    res.set('Cache-Control', 'no-store');
    res.json(tickets.map(ticket => ({
      ...ticket,
      booking: {
        ...ticket.booking,
        customerName: ticket.ownerName || req.user.name,
        customerEmail: req.user.email,
        userId: req.user.id
      }
    })));
  }));
router.get('/me/follows',
  requireAuth,
  asyncHandler(async (req, res) => res.json(await prisma.artistFollow.findMany({
    where: { userId: req.user.id },
    include: { artist: { select: { id: true, name: true, genre: true } } },
    orderBy: { createdAt: 'desc' }
  }))));
router.post('/artists/:id/follow',
  requireAuth,
  asyncHandler(async (req, res) => {
    const artistId = parseIdParam(req.params.id);
    const artist = await prisma.artist.findUnique({ where: { id: artistId } });
    if (!artist) {
      throw notFound('Артист не найден');
    }
    await prisma.artistFollow.upsert({
      where: { userId_artistId: { userId: req.user.id, artistId } },
      update: {},
      create: { userId: req.user.id, artistId }
    });
    res.status(201).json({ ok: true });
  }));
router.delete('/artists/:id/follow',
  requireAuth,
  asyncHandler(async (req, res) => {
    await prisma.artistFollow.deleteMany({ where: { userId: req.user.id, artistId: parseIdParam(req.params.id) } });
    res.json({ ok: true });
  }));
function festivalDaySummary(bookings) {
  const days = new Map();

  for (const booking of bookings) {
    const key = `${booking.eventId}:${booking.dayIndex}`;
    const day = days.get(key) || {
      eventId: booking.eventId,
      dayIndex: booking.dayIndex,
      tickets: 0,
      orders: 0,
      purchases: 0,
      revenue: 0,
      passes: 0
    };

    day.tickets += booking.quantity;
    day.orders++;

    if (booking.kind === 'PURCHASE') {
      day.purchases += booking.quantity;
      day.revenue += Number(booking.totalPrice);
    }
    if (booking.passType === 'FESTIVAL') {
      day.passes += booking.quantity;
    }
    days.set(key, day);
  }

  return [...days.values()].sort((first, second) => (
    first.eventId - second.eventId || first.dayIndex - second.dayIndex
  ));
}

function dailySalesSummary(bookings) {
  const days = new Map();
  const uniqueOrders = new Set();

  for (const booking of bookings) {
    const date = booking.createdAt.toISOString().slice(0, 10);
    const day = days.get(date) || { date, orders: 0, tickets: 0, value: 0 };
    const orderId = booking.passGroup || `booking-${booking.id}`;

    if (!uniqueOrders.has(orderId)) {
      day.orders++;
      uniqueOrders.add(orderId);
    }

    day.tickets += booking.quantity;
    if (booking.kind === 'PURCHASE') {
      day.value += Number(booking.totalPrice);
    }
    days.set(date, day);
  }

  return [...days.values()]
    .sort((first, second) => first.date.localeCompare(second.date))
    .slice(-45);
}

router.get('/admin/analytics',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const [orders, events, byZone] = await Promise.all([
      prisma.booking.findMany({
        where: { status: 'CONFIRMED' },
        select: {
          id: true,
          createdAt: true,
          totalPrice: true,
          quantity: true,
          kind: true,
          eventId: true,
          zoneCode: true,
          dayIndex: true,
          passType: true,
          passGroup: true
        }
      }),
      prisma.event.findMany({
        select: {
          id: true,
          title: true,
          dayCount: true,
          totalSeats: true,
          availableSeats: true
        },
        orderBy: { eventDate: 'asc' }
      }),
      prisma.booking.groupBy({
        by: ['zoneName'],
        where: { status: 'CONFIRMED' },
        _sum: { quantity: true, totalPrice: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 10
      })
    ]);
    const [refundPending, refundProcessed, personalRefundPending] = await Promise.all([
      prisma.eventCancellationRefund.count({ where: { status: 'PENDING' } }),
      prisma.eventCancellationRefund.count({ where: { status: 'PROCESSED' } }),
      prisma.ticketRefund.count({ where: { status: 'PENDING' } })
    ]);
    res.json({
      festivalDays: festivalDaySummary(orders),
      refunds: {
        pending: refundPending,
        processed: refundProcessed,
        requests: personalRefundPending
      },
      daily: dailySalesSummary(orders),
      events: events.map(event => {
        const totalCapacity = event.totalSeats * event.dayCount;
        const sold = totalCapacity - event.availableSeats;

        return {
          ...event,
          sold,
          percent: totalCapacity ? Math.round(sold * 100 / totalCapacity) : 0
        };
      }),
      zones: byZone.map(zoneSales => ({
        name: zoneSales.zoneName,
        tickets: zoneSales._sum.quantity || 0,
        value: Number(zoneSales._sum.totalPrice || 0)
      }))
    });
  }));
router.get('/admin/promos',
  requireAdmin,
  asyncHandler(async (req, res) => res.json(await prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' } }))));
router.post('/admin/promos',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const percent = Number(req.body?.percent || 0);
    const maxUses = req.body?.maxUses === null || req.body?.maxUses === undefined ? null : Number(req.body.maxUses);
    const validCode = /^[A-Z0-9_-]{3,32}$/.test(code);
    const validPercent = Number.isInteger(percent) && percent >= 1 && percent <= 90;
    const validLimit = maxUses === null || (Number.isInteger(maxUses) && maxUses >= 1);

    if (!validCode || !validPercent || !validLimit) {
      throw badRequest('Укажите код, скидку 1–90% и корректный лимит');
    }
    const promo = await prisma.promoCode.create({ data: { code, percent, maxUses } });
    res.status(201).json(promo);
  }));
router.post('/admin/events/:id/announce',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const eventId = parseIdParam(req.params.id);
    const event = await prisma.event.findUnique({ where: { id: eventId }, include: { performers: true, venue: true } });
    if (!event) {
      throw notFound('Концерт не найден');
    }
    const { queueFollowerEmail } = await import('../services/follower-mail.service.js');
    res.json(await queueFollowerEmail(event));
  }));
router.post('/tickets/:code/email',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !SMTP_FROM) {
      throw new ApiError(503, 'MAIL_NOT_CONFIGURED', 'Отправка писем пока не настроена');
    }
    const ticket = await prisma.ticket.findUnique({
      where: { code: req.params.code },
      include: { booking: { include: { event: { include: { venue: true } } } } }
    });
    if (!ticket || (ticket.ownerUserId ?? ticket.booking.userId) !== req.user.id || ticket.status !== 'VALID') {
      throw notFound('Билет не найден');
    }
    const base64 = String(req.body?.pdfBase64 || '');
    if (base64.length > 3200000 || !(/^[A-Za-z0-9+/]+={0,2}$/.test(base64))) {
      throw badRequest('Некорректный PDF');
    }
    const pdf = Buffer.from(base64, 'base64');
    if (pdf.length < 100 || pdf.length > 2400000 || pdf.subarray(0, 5).toString() !== '%PDF-') {
      throw badRequest('Прикреплённый файл должен быть PDF');
    }
    const email = ticketEmail({ event: ticket.booking.event, booking: ticket.booking });
    await sendMail({
      to: req.user.email,
      ...email,
      attachments: [{
        filename: `LOUD-${ticket.code}.pdf`,
        content: pdf,
        contentType: 'application/pdf'
      }]
    });
    res.json({ sent: true, to: req.user.email });
  }));
export default router;
