import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { badRequest, conflict, notFound } from '../utils/ApiError.js';
import { eventDayDate } from '../../public/event-days.js';
const idNumber = input => {
  const n = Number(input);
  if (!Number.isSafeInteger(n) || n < 1) {
    throw badRequest('Некорректный номер');
  }
  return n;
};
export const toId = idNumber;
export const cleanMessage = (input, max = 1500) => {
  if (typeof input !== 'string') {
    throw badRequest('Заполните текст');
  }
  const s = input.replace(/\r/g, '').trim();
  if (s.length < 5 || s.length > max) {
    throw badRequest(`Текст должен содержать от 5 до ${max} символов`);
  }
  return s;
};
export const refundStates = Object.freeze({
  PENDING: 'На рассмотрении',
  APPROVED: 'Одобрена',
  REJECTED: 'Отклонена'
});
export const mayRefundTicket = (ticket, userId) => Boolean(ticket &&
  (ticket.ownerUserId ?? ticket.booking.userId) === userId &&
  ticket.status === 'VALID' && !ticket.usedAt &&
  ticket.booking.status === 'CONFIRMED' && eventDayDate(ticket.booking.event, ticket.booking.dayIndex ?? 0) > new Date());
export async function requestTicketRefund(code, userId, reason) {
  const message = cleanMessage(reason, 500);
  return prisma.$transaction(async (tx) => {
    const ticket = await tx.ticket.findUnique({ where: { code }, include: { booking: { include: { event: true } }, refund: true } });
    if (!ticket || (ticket.ownerUserId ?? ticket.booking.userId) !== userId) {
      throw notFound('Билет не найден');
    }
    if (!mayRefundTicket(ticket, userId)) {
      throw conflict('REFUND_UNAVAILABLE', 'Для этого билета возврат недоступен');
    }
    if (ticket.refund?.status === 'PENDING') {
      throw conflict('REFUND_EXISTS', 'Заявка уже находится на рассмотрении');
    }
    if (ticket.refund?.status === 'APPROVED') {
      throw conflict('REFUND_COMPLETED', 'По этому билету уже принят возврат');
    }
    const data = {
      ticketId: ticket.id,
      requesterId: userId,
      seatSnapshot: ticket.booking.seatLabel,
      reason: message,
      status: 'PENDING',
      createdAt: new Date(),
      reviewedAt: null,
      reviewerId: null,
      decisionNote: null
    };
    return tx.ticketRefund.upsert({ where: { ticketId: ticket.id }, create: data, update: data });
  },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
export async function decideRefund(refundId, adminId, decision, note = '') {
  if (!['APPROVED', 'REJECTED'].includes(decision)) {
    throw badRequest('Выберите решение');
  }
  const comment = typeof note === 'string' ? note.trim() : '';
  if (comment.length > 500) {
    throw badRequest('Комментарий слишком длинный');
  }
  return prisma.$transaction(async (tx) => {
    const id = idNumber(refundId);
    const r = await tx.ticketRefund.findUnique({
      where: { id },
      include: { ticket: { include: { booking: { include: { event: true } } } } }
    });
    if (!r) {
      throw notFound('Заявка не найдена');
    }
    if (r.status !== 'PENDING') {
      throw conflict('ALREADY_REVIEWED', 'Заявка уже рассмотрена');
    }
    const updated = await tx.ticketRefund.updateMany({
      where: { id, status: 'PENDING' },
      data: {
        status: decision,
        reviewerId: adminId,
        reviewedAt: new Date(),
        decisionNote: comment || null
      }
    });
    if (updated.count !== 1) {
      throw conflict('ALREADY_REVIEWED', 'Заявка уже рассмотрена');
    }
    if (decision === 'APPROVED') {
      const t = r.ticket;
      if (t.status !== 'VALID' || t.usedAt || t.booking.status !== 'CONFIRMED') {
        throw conflict('REFUND_UNAVAILABLE', 'Билет уже использован или недействителен');
      }
      if (eventDayDate(t.booking.event, t.booking.dayIndex ?? 0) <= new Date()) {
        throw conflict('EVENT_STARTED', 'Мероприятие уже началось');
      }
      const voided = await tx.ticket.updateMany({ where: { id: t.id, status: 'VALID', usedAt: null }, data: { status: 'VOID' } });
      if (voided.count !== 1) {
        throw conflict('TICKET_CHANGED', 'Статус билета изменился');
      }
      await tx.event.update({ where: { id: t.booking.eventId }, data: { availableSeats: { increment: 1 } } });
      const validCount = await tx.ticket.count({ where: { bookingId: t.bookingId, status: 'VALID' } });
      if (validCount === 0) {
        await tx.booking.update({
          where: { id: t.bookingId },
          data: { status: 'CANCELLED', ...(t.booking.seatLabel ? { seatLabel: null } : {}) }
        });
      }
    }
    return tx.ticketRefund.findUnique({ where: { id } });
  },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
export function getRecipientEmail(ticket) {
  return ticket.owner?.email || ticket.booking.user?.email || ticket.booking.customerEmail;
}
export function listAnnouncementRecipients(tickets) {
  const emails = new Set();
  const users = new Set();
  for (const t of tickets) {
    const address = String(getRecipientEmail(t) || '').trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      emails.add(address);
    }
    const uid = t.ownerUserId ?? t.booking.userId;
    if (uid) {
      users.add(uid);
    }
  }
  return { emails: [...emails], userIds: [...users] };
}
