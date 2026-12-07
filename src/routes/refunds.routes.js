import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { requireAuth, requireAdmin } from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError, badRequest, notFound } from '../utils/ApiError.js';
import {
  toId,
  cleanMessage,
  requestTicketRefund,
  decideRefund,
  listAnnouncementRecipients
} from '../services/refunds.service.js';
import {
  makeMailer,
  sendMail,
  smtpAvailable,
  announcementEmail,
  refundEmail
} from '../services/mail.service.js';
const router = Router();
const codeParam = s => {
  const code = String(s || '').toUpperCase();
  if (!/^LD-[A-F0-9]{30}$/.test(code)) {
    throw badRequest('Некорректный код билета');
  }
  return code;
};
router.get('/me/refunds',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = await prisma.ticketRefund.findMany({
      where: { requesterId: req.user.id },
      include: {
        ticket: {
          select: {
            code: true,
            booking: { select: { event: { select: { title: true, eventDate: true, status: true } } } }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(rows);
  }));
router.get('/me/cancellation-refunds',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = await prisma.eventCancellationRefund.findMany({
      where: {
        OR: [{ ticket: { ownerUserId: req.user.id } }, { booking: { userId: req.user.id } }]
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        status: true,
        amount: true,
        createdAt: true,
        event: { select: { title: true } },
        ticket: { select: { code: true } }
      }
    });
    res.json(rows);
  }));
router.post('/tickets/:code/refund',
  requireAuth,
  asyncHandler(async (req, res) => {
    const refund = await requestTicketRefund(codeParam(req.params.code), req.user.id, req.body?.reason);
    res.status(201).json(refund);
  }));
router.get('/admin/refunds',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const rows = await prisma.ticketRefund.findMany({
      orderBy: { createdAt: 'desc' },
      take: 120,
      include: {
        requester: { select: { name: true, email: true } },
        ticket: {
          select: {
            code: true,
            booking: {
              select: {
                id: true,
                zoneName: true,
                seatLabel: true,
                event: { select: { title: true, eventDate: true, status: true } },
                customerEmail: true
              }
            }
          }
        }
      }
    });
    res.json(rows);
  }));
router.post('/admin/refunds/:id/decision',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const decision = String(req.body?.decision || '').toUpperCase();
    const result = await decideRefund(req.params.id, req.user.id, decision, req.body?.note || '');
    let email = { sent: false };
    const ticket = await prisma.ticket.findUnique({
      where: { id: result.ticketId },
      include: {
        owner: { select: { email: true } },
        booking: { include: { user: { select: { email: true } }, event: { include: { venue: true } } } }
      }
    });
    const recipient = ticket.owner?.email || ticket.booking.user?.email || ticket.booking.customerEmail;
    if (smtpAvailable() && recipient) {
      try {
        email = await sendMail({
          to: recipient,
          ...refundEmail({ event: ticket.booking.event, refund: result, decision })
        });
      }
      catch (e) {
        console.error('Не удалось отправить решение о возврате:', e.message);
        email = { sent: false };
      }
    }
    res.json({ refund: result, emailSent: email.sent });
  }));
router.get('/events/:id/announcements',
  asyncHandler(async (req, res) => {
    const eventId = toId(req.params.id);
    const rows = await prisma.eventAnnouncement.findMany({
      where: { eventId },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: {
        id: true,
        title: true,
        message: true,
        type: true,
        createdAt: true
      }
    });
    res.json(rows);
  }));
router.get('/admin/announcements',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const rows = await prisma.eventAnnouncement.findMany({
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: { event: { select: { title: true } } }
    });
    res.json(rows);
  }));
router.post('/admin/events/:id/announcements',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const eventId = toId(req.params.id);
    const title = String(req.body?.title || '').trim();
    const message = cleanMessage(req.body?.message, 1500);
    const type = String(req.body?.type || 'INFO');
    if (title.length < 5 || title.length > 150) {
      throw badRequest('Заголовок: от 5 до 150 символов');
    }
    if (!['INFO', 'TIME_CHANGE', 'ENTRY', 'OTHER'].includes(type)) {
      throw badRequest('Неизвестный тип объявления');
    }
    const event = await prisma.event.findUnique({ where: { id: eventId }, include: { venue: true } });
    if (!event) {
      throw notFound('Концерт не найден');
    }
    const announcement = await prisma.eventAnnouncement.create({ data: { eventId, title, message, type } });
    const tickets = await prisma.ticket.findMany({
      where: { booking: { eventId, status: 'CONFIRMED' }, status: 'VALID' },
      select: {
        ownerUserId: true,
        owner: { select: { email: true } },
        booking: {
          select: {
            userId: true,
            user: { select: { email: true } },
            customerEmail: true
          }
        }
      }
    });
    const { emails, userIds } = listAnnouncementRecipients(tickets);
    let sent = 0;
    let failed = 0;
    let reason = null;
    if (smtpAvailable()) {
      const transport = await makeMailer();
      const payload = announcementEmail({ event, announcement });
      for (const address of emails) {
        try {
          await sendMail({ to: address, ...payload }, transport);
          sent++;
        }
        catch (e) {
          failed++;
          console.error('Ошибка SMTP для объявления:', e.message);
        }
      }
      transport.close?.();
    }
    else {
      reason = 'SMTP_NOT_CONFIGURED';
    }
    await prisma.eventAnnouncement.update({ where: { id: announcement.id }, data: { emailsSent: sent, emailsFailed: failed } });
    res.status(201).json({
      id: announcement.id,
      recipients: emails.length,
      emailsSent: sent,
      emailsFailed: failed,
      mailStatus: reason || 'COMPLETE'
    });
  }));
router.get('/admin/check-ins',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const rows = await prisma.ticket.findMany({
      where: { usedAt: { not: null } },
      take: 80,
      orderBy: { usedAt: 'desc' },
      select: {
        code: true,
        usedAt: true,
        ownerName: true,
        booking: {
          select: {
            customerName: true,
            zoneName: true,
            seatLabel: true,
            event: { select: { title: true } }
          }
        }
      }
    });
    res.json(rows);
  }));
export default router;
