import { getVenueZones, zonePrice, validSeatLabel } from '../../public/venue-zones.js';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { conflict, notFound } from '../utils/ApiError.js';
import { selectedDay, remainingForDay } from '../utils/day-selection.js';
import { assertSalesOpened } from '../utils/sale-window.js';
const bookingInclude = {
  event: {
    include: {
      artist: true,
      venue: true,
      performers: { include: { artist: true } }
    }
  },
  tickets: { orderBy: { serial: 'asc' } }
};
const transactionOptions = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable };
export const bookingService = {
  list: () => prisma.booking.findMany({
    include: bookingInclude,
    orderBy: { createdAt: 'desc' },
  }),
  async get(id, user = null) {
    const booking = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
    if (!booking) {
      throw notFound('Бронирование не найдено');
    }
    if (booking.userId !== user?.id && user?.role !== 'ADMIN') {
      throw notFound('Бронирование не найдено');
    }
    if (user?.role !== 'ADMIN') {
      booking.tickets = booking.tickets.filter(t => (t.ownerUserId ?? booking.userId) === user?.id);
    }
    return booking;
  },
  async create(data, user = null) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.events WHERE id = ${data.eventId} FOR UPDATE`;
      const event = await tx.event.findUnique({ where: { id: data.eventId }, include: { venue: true } });
      const dayIndex = event ? selectedDay(event, data.dayIndex ?? 0) : 0;
      const availableZones = event ? getVenueZones(event.venue.name) : [];
      const zoneCode = data.zoneCode || availableZones[0]?.code;
      const zone = availableZones.find(item => item.code === zoneCode);
      if (event && !zone) {
        throw conflict('INVALID_ZONE', 'Категория билета не найдена');
      }
      if (zone && !validSeatLabel(zone, data.seatLabel)) {
        throw conflict('INVALID_SEAT', 'Выбери корректное место на трибуне');
      }
      if (zone?.seated && data.quantity !== 1) {
        throw conflict('SEATED_QUANTITY', 'Для сидячего места оформляется один билет');
      }
      if (zone?.seated) {
        const occupied = await tx.booking.findFirst({
          where: {
            eventId: event.id,
            dayIndex,
            zoneCode: zone.code,
            seatLabel: data.seatLabel,
            status: 'CONFIRMED'
          },
          select: { id: true }
        });
        if (occupied) {
          throw conflict('SEAT_TAKEN', 'Это кресло уже забронировано');
        }
      }
      if (!event) {
        throw notFound('Мероприятие не найдено');
      }
      if (!user) {
        throw conflict('LOGIN_REQUIRED', 'Войдите в аккаунт');
      }
      if (!Number.isSafeInteger(data.cardId) || data.cardId < 1) {
        throw conflict('CARD_REQUIRED', 'Выберите сохранённую карту');
      }
      const savedCard = await tx.savedCard.findFirst({ where: { id: data.cardId, userId: user.id }, select: { id: true } });
      if (!savedCard) {
        throw conflict('CARD_REQUIRED', 'Привяжите карту в личном кабинете');
      }
      assertSalesOpened(event);
      if (data.ticketType === 'FESTIVAL') {
        throw conflict('PASS_PURCHASE_ONLY', 'Абонементы оформляются через покупку');
      }
      if (event.saleMode !== 'RESERVATION') {
        throw conflict('PURCHASE_ONLY', 'Для этого концерта доступна покупка, а не бронирование');
      }
      if (data.quantity > 8) {
        throw conflict('LIMIT_EXCEEDED', 'Не больше 8 мест за один запрос');
      }
      if (event.status !== 'SCHEDULED') {
        throw conflict('EVENT_UNAVAILABLE', 'Бронирование этого мероприятия недоступно');
      }
      if (await remainingForDay(tx, event, dayIndex) < data.quantity) {
        throw conflict('DAY_SOLD_OUT', 'На выбранный день больше нет свободных мест');
      }
      const updated = await tx.event.updateMany({
        where: {
          id: event.id,
          status: 'SCHEDULED',
          availableSeats: { gte: data.quantity }
        },
        data: { availableSeats: { decrement: data.quantity } },
      });
      if (updated.count !== 1) {
        throw conflict('NOT_ENOUGH_SEATS', 'Недостаточно свободных мест');
      }
      const booking = await tx.booking.create({
        data: {
          eventId: data.eventId,
          dayIndex,
          customerName: user?.name || data.customerName,
          customerEmail: user?.email || data.customerEmail,
          quantity: data.quantity,
          ...(user ? { userId: user.id } : {}),
          totalPrice: zonePrice(event.price, zone) * data.quantity,
          zoneCode: zone.code,
          zoneName: zone.name,
          seatLabel: zone.seated ? data.seatLabel : null,
          status: 'CONFIRMED',
          kind: 'RESERVATION',
          paymentStatus: 'NOT_REQUIRED',
        },
        include: bookingInclude,
      });
      return booking;
    },
      transactionOptions);
  },
  async cancel(id, user = null) {
    return prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({ where: { id } });
      if (!booking || (booking.userId !== user?.id && user?.role !== 'ADMIN')) {
        throw notFound('Бронирование не найдено');
      }
      if (booking.kind === 'PURCHASE') {
        throw conflict('TICKET_ISSUED', 'Оформленные билеты нельзя отменить как обычную бронь');
      }
      if (booking.status === 'CANCELLED') {
        return tx.booking.findUnique({ where: { id }, include: bookingInclude });
      }
      if (booking.status !== 'CONFIRMED') {
        throw conflict('BOOKING_STATUS', 'Отменить можно только подтверждённую бронь');
      }
      const changed = await tx.booking.updateMany({
        where: { id, status: 'CONFIRMED' },
        data: { status: 'CANCELLED', seatLabel: null },
      });
      if (changed.count !== 1) {
        throw conflict('CONCURRENT_UPDATE', 'Бронирование изменилось. Повторите запрос');
      }
      await tx.event.update({
        where: { id: booking.eventId },
        data: { availableSeats: { increment: booking.quantity } },
      });
      return tx.booking.findUnique({ where: { id }, include: bookingInclude });
    },
      transactionOptions);
  },
  async remove(id) {
    return prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({ where: { id } });
      if (!booking) {
        throw notFound('Бронирование не найдено');
      }
      if (booking.kind === 'PURCHASE') {
        throw conflict('TICKET_ISSUED', 'Покупку нельзя удалить через API бронирований');
      }
      if (booking.status === 'CONFIRMED') {
        await tx.event.update({
          where: { id: booking.eventId },
          data: { availableSeats: { increment: booking.quantity } },
        });
      }
      return tx.booking.delete({ where: { id } });
    },
      transactionOptions);
  },
};
