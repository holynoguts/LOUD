import { getVenueZones, zonePrice, validSeatLabel } from '../../public/venue-zones.js';
import { randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { conflict, notFound } from '../utils/ApiError.js';
import { promoService } from './fans.service.js';
import { selectedDay, remainingForDay } from '../utils/day-selection.js';
import { assertSalesOpened } from '../utils/sale-window.js';
import { checkoutFestivalPass } from './festival-pass.service.js';
const include = {
  event: {
    include: {
      artist: true,
      venue: true,
      performers: { include: { artist: true } }
    }
  },
  tickets: { orderBy: { serial: 'asc' } },
};
const transactionOptions = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable };
export const purchaseService = {
  async checkout(data, user = null, txOverride = null) {
    const operation = async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.events WHERE id = ${data.eventId} FOR UPDATE`;
      const event = await tx.event.findUnique({ where: { id: data.eventId }, include: { venue: true } });
      const isPass = data.ticketType === 'FESTIVAL';
      const dayIndex = event && !isPass ? selectedDay(event, data.dayIndex ?? 0) : 0;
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
      if (!event) {
        throw notFound('Концерт не найден');
      }
      assertSalesOpened(event);
      if (event.saleMode !== 'PURCHASE') {
        throw conflict('RESERVATION_ONLY', 'Для этого концерта доступно бронирование');
      }
      if (event.status !== 'SCHEDULED') {
        throw conflict('EVENT_UNAVAILABLE', 'Продажа билетов закрыта');
      }
      if (!user) {
        throw conflict('LOGIN_REQUIRED', 'Войдите в аккаунт');
      }
      if (!Number.isSafeInteger(data.cardId) || data.cardId < 1) {
        throw conflict('CARD_REQUIRED', 'Выберите сохранённую карту');
      }
      const savedCard = await tx.savedCard.findFirst({ where: { id: data.cardId, userId: user.id }, select: { id: true } });
      if (!savedCard) {
        throw conflict('CARD_REQUIRED', 'Выберите карту, привязанную к вашему профилю');
      }
      if (isPass) {
        return checkoutFestivalPass(tx, event, zone, data, user, include);
      }
      if (zone.seated) {
        const occupiedSeat = await tx.booking.findFirst({
          where: {
            eventId: event.id,
            dayIndex,
            zoneCode: zone.code,
            seatLabel: data.seatLabel,
            status: 'CONFIRMED'
          },
          select: { id: true }
        });
        if (occupiedSeat) {
          throw conflict('SEAT_TAKEN', 'Это кресло уже занято. Выберите другое');
        }
      }
      if (await remainingForDay(tx, event, dayIndex) < data.quantity) {
        throw conflict('DAY_SOLD_OUT', 'На выбранный день больше нет свободных билетов');
      }
      const changed = await tx.event.updateMany({
        where: {
          id: event.id,
          status: 'SCHEDULED',
          availableSeats: { gte: data.quantity }
        },
        data: { availableSeats: { decrement: data.quantity } },
      });
      if (changed.count !== 1) {
        throw conflict('NOT_ENOUGH_SEATS', 'Недостаточно свободных билетов');
      }
      const subtotal = zonePrice(event.price, zone) * data.quantity;
      const promo = await promoService.redeem(tx, event.id, data.promoCode, subtotal);
      const booking = await tx.booking.create({
        data: {
          eventId: event.id,
          dayIndex,
          ...(user ? { userId: user.id } : {}),
          customerName: user?.name || data.customerName,
          customerEmail: user?.email || data.customerEmail,
          quantity: data.quantity,
          totalPrice: Math.max(0, subtotal - promo.discount),
          promoCodeId: promo.promoId,
          discountAmount: promo.discount,
          zoneCode: zone.code,
          zoneName: zone.name,
          seatLabel: zone.seated ? data.seatLabel : null,
          kind: 'PURCHASE',
          paymentStatus: 'NOT_REQUIRED',
          status: 'CONFIRMED',
        },
      });
      await tx.ticket.createMany({
        data: Array.from({ length: data.quantity },
          (_, index) => ({
            bookingId: booking.id,
            serial: index + 1,
            code: `LD-${randomBytes(15).toString('hex').toUpperCase()}`,
            ...(user ? { ownerUserId: user.id } : {}),
          })),
      });
      return tx.booking.findUnique({ where: { id: booking.id }, include });
    };
    return txOverride ? operation(txOverride) : prisma.$transaction(operation, transactionOptions);
  },
};
