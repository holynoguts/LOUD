import { randomBytes, randomUUID } from 'node:crypto';
import { conflict } from '../utils/ApiError.js';
import { remainingForDay } from '../utils/day-selection.js';
import { passAvailable, passUnitPrice } from '../utils/sale-window.js';
import { eventDayCount } from '../../public/event-days.js';
import { zonePrice } from '../../public/venue-zones.js';
export async function checkoutFestivalPass(tx, event, zone, data, user, include) {
  if (!passAvailable(event)) {
    throw conflict('PASS_UNAVAILABLE', 'Абонемент доступен только до начала первого дня фестиваля');
  }
  if (zone.seated || data.seatLabel) {
    throw conflict('PASS_SEATING', 'Абонемент доступен для стоячих зон без нумерации мест');
  }
  if (data.promoCode) {
    throw conflict('PASS_PROMO', 'Промокод к абонементу пока не применяется');
  }
  const count = eventDayCount(event);
  const need = count * data.quantity;
  for (let dayIndex = 0; dayIndex < count; dayIndex++) {
    if (await remainingForDay(tx, event, dayIndex) < data.quantity) {
      throw conflict('PASS_SOLD_OUT', `Недостаточно билетов на день ${dayIndex + 1}`);
    }
  }
  const changed = await tx.event.updateMany({
    where: {
      id: event.id,
      status: 'SCHEDULED',
      availableSeats: { gte: need }
    },
    data: { availableSeats: { decrement: need } }
  });
  if (changed.count !== 1) {
    throw conflict('PASS_SOLD_OUT', 'Недостаточно мест на весь фестиваль');
  }
  const price = passUnitPrice(event, zonePrice(event.price, zone)) * data.quantity;
  const cents = Math.round(price * 100);
  const base = Math.floor(cents / count);
  const rest = cents % count;
  const passGroup = randomUUID();
  let first = null;
  const tickets = [];
  for (let dayIndex = 0; dayIndex < count; dayIndex++) {
    const booking = await tx.booking.create({
      data: {
        eventId: event.id,
        dayIndex,
        passType: 'FESTIVAL',
        passGroup,
        ...(user ? { userId: user.id } : {}),
        customerName: user?.name || data.customerName,
        customerEmail: user?.email || data.customerEmail,
        quantity: data.quantity,
        totalPrice: (base + (dayIndex < rest ? 1 : 0)) / 100,
        zoneCode: zone.code,
        zoneName: zone.name,
        kind: 'PURCHASE',
        paymentStatus: 'NOT_REQUIRED',
        status: 'CONFIRMED'
      }
    });
    if (!first) {
      first = booking;
    }
    const newTickets = Array.from({ length: data.quantity },
      (_, i) => ({
        bookingId: booking.id,
        serial: i + 1,
        code: `LD-${randomBytes(15).toString('hex').toUpperCase()}`,
        ...(user ? { ownerUserId: user.id } : {})
      }));
    await tx.ticket.createMany({ data: newTickets });
    tickets.push(...newTickets.map(t => ({
      code: t.code,
      serial: t.serial,
      bookingId: t.bookingId,
      dayIndex
    })));
  }
  const result = await tx.booking.findUnique({ where: { id: first.id }, include });
  return {
    ...result,
    tickets,
    passGroup,
    passDays: count,
    passTotal: price
  };
}
