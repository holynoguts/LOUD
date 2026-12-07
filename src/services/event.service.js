import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { eventChangeEmail, cancellationEmail, localizedCancellationReason } from './mail.service.js';
import { deliverEventOutbox, uniqueRecipients } from './event-notification.service.js';
import { queueFollowerEmail } from './follower-mail.service.js';
import { cancellationReasonText } from '../utils/validation.js';
import { conflict, notFound, badRequest } from '../utils/ApiError.js';
import { selectedDay } from '../utils/day-selection.js';
import { salesOpened } from '../utils/sale-window.js';
import { eventDayCount, eventDayDate } from '../../public/event-days.js';
import {
  validateCancellation,
  applyAgePolicy,
  validateCapacityAndBookings,
  validateSchedule,
  describeEventChanges,
  announcementDetails
} from './event-update-helpers.js';
const eventInclude = {
  artist: true,
  venue: true,
  performers: { include: { artist: true } }
};
const transactionOptions = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable };
async function requireReferences(db, artistId, venueId) {
  const [artist, venue] = await Promise.all([
    db.artist.findUnique({ where: { id: artistId } }),
    db.venue.findUnique({ where: { id: venueId } }),
  ]);
  if (!artist) {
    throw notFound('Исполнитель не найден');
  }
  if (!venue) {
    throw notFound('Площадка не найдена');
  }
  return venue;
}
export const eventService = {
  list: (where) => prisma.event.findMany({
    where,
    include: eventInclude,
    orderBy: [{ eventDate: 'asc' }, { id: 'asc' }],
  }),
  async occupiedSeats(id, dayIndex = 0) {
    const event = await prisma.event.findUnique({ where: { id }, select: { id: true, dayCount: true, eventDate: true } });
    if (!event) {
      throw notFound('Мероприятие не найдено');
    }
    selectedDay(event, dayIndex);
    return prisma.booking.findMany({
      where: {
        eventId: id,
        dayIndex,
        status: 'CONFIRMED',
        seatLabel: { not: null }
      },
      select: { zoneCode: true, seatLabel: true }
    });
  },
  async dayAvailability(id) {
    const event = await prisma.event.findUnique({
      where: { id },
      select: {
        id: true,
        eventDate: true,
        dayCount: true,
        totalSeats: true,
        status: true,
        salesStartAt: true
      }
    });
    if (!event) {
      throw notFound('Мероприятие не найдено');
    }
    const counts = await prisma.booking.groupBy({
      by: ['dayIndex'],
      where: { eventId: id, status: 'CONFIRMED' },
      _sum: { quantity: true }
    });
    const soldPerDay = new Map(
      counts.map(count => [count.dayIndex, count._sum.quantity || 0])
    );

    return Array.from({ length: eventDayCount(event) }, (_, dayIndex) => {
      const date = eventDayDate(event, dayIndex);
      const sold = soldPerDay.get(dayIndex) || 0;

      return {
        dayIndex,
        date: date.toISOString(),
        available: Math.max(0, event.totalSeats - sold),
        bookable: event.status === 'SCHEDULED' && salesOpened(event) && date > new Date()
      };
    });
  },
  async get(id) {
    const event = await prisma.event.findUnique({ where: { id }, include: eventInclude });
    if (!event) {
      throw notFound('Мероприятие не найдено');
    }
    return event;
  },
  async create(data) {
    if (data.ageRating === '21+') {
      data.agePolicy = 'STRICT';
    }
    else if (data.ageRating === '18+' && !data.agePolicy) {
      data.agePolicy = 'CONDITIONAL';
    }
    const venue = await requireReferences(prisma, data.artistId, data.venueId);
    if (data.salesStartAt && data.salesStartAt >= data.eventDate) {
      throw badRequest('Начало продаж должно быть раньше мероприятия');
    }
    if (data.endsAt && data.endsAt <= data.eventDate) {
      throw badRequest('Время окончания должно быть позже начала');
    }
    if (data.endsAt && data.dayCount && data.dayCount !== 1) {
      throw badRequest('Окончание на следующий день доступно только для однодневного мероприятия');
    }
    if (data.totalSeats > venue.capacity) {
      throw conflict('CAPACITY_EXCEEDED', 'Количество мест превышает вместимость площадки');
    }
    const event = await prisma.event.create({
      data: {
        ...data,
        status: data.status ?? 'SCHEDULED',
        availableSeats: data.totalSeats * (data.dayCount || 1),
        performers: { create: { artistId: data.artistId } }
      },
      include: eventInclude,
    });
    try {
      await queueFollowerEmail(event);
    }
    catch (error) {
      console.error('Не удалось отправить анонс подписчикам:', error.message);
    }
    return event;
  },
  async update(id, patch) {
    const operation = await prisma.$transaction(async (tx) => {
      const current = await tx.event.findUnique({ where: { id } });
      if (!current) {
        throw notFound('Мероприятие не найдено');
      }
      const cancelling = patch.status === 'CANCELLED' && current.status !== 'CANCELLED';
      validateCancellation(current, patch, cancelling);
      const nextRating = applyAgePolicy(current, patch);
      const nextArtist = patch.artistId ?? current.artistId;
      const nextVenue = patch.venueId ?? current.venueId;
      const venue = await requireReferences(tx, nextArtist, nextVenue);
      const nextTotal = patch.totalSeats ?? current.totalSeats;
      const nextDays = patch.dayCount ?? current.dayCount;
      const dayCountChanged = nextDays !== current.dayCount;
      const ordersByDay = await tx.booking.groupBy({
        by: ['dayIndex'],
        where: { eventId: id, status: 'CONFIRMED' },
        _sum: { quantity: true }
      });
      const totalBookedSeats = ordersByDay.reduce((sum, row) => sum + (row._sum.quantity || 0), 0);
      validateCapacityAndBookings({
        venue,
        seatsPerDay: nextTotal,
        dayCount: nextDays,
        bookingsByDay: ordersByDay,
        isCancelling: cancelling
      });
      const { dateChanged, endChanged } = validateSchedule(current, patch, nextDays);
      const venueChanged = nextVenue !== current.venueId;
      const ageChanged = nextRating !== current.ageRating || (patch.agePolicy && patch.agePolicy !== current.agePolicy);
      const notify = cancelling || dateChanged || dayCountChanged || endChanged || venueChanged || ageChanged;
      const activeOrders = notify ? await tx.booking.findMany({
        where: { eventId: id, status: 'CONFIRMED' },
        include: {
          user: { select: { email: true } },
          tickets: { include: { owner: { select: { email: true } } } }
        }
      }) : [];
      const previousVenue = venueChanged ? await tx.venue.findUnique({ where: { id: current.venueId }, select: { name: true, address: true } }) : null;
      const changed = await tx.event.updateMany({
        where: {
          id,
          totalSeats: current.totalSeats,
          availableSeats: current.availableSeats,
          status: current.status
        },
        data: {
          ...patch,
          availableSeats: cancelling ? nextTotal * nextDays : nextTotal * nextDays - totalBookedSeats
        }
      });
      if (changed.count !== 1) {
        throw conflict('CONCURRENT_UPDATE', 'Мероприятие изменилось. Повторите запрос');
      }
      const event = await tx.event.findUnique({ where: { id }, include: eventInclude });
      const recipients = uniqueRecipients(activeOrders);
      const refundsQueued = 0;
      if (cancelling) {
        await tx.ticket.updateMany({ where: { bookingId: { in: activeOrders.map(b => b.id) } }, data: { status: 'VOID' } });
        await tx.booking.updateMany({
          where: { eventId: id, status: 'CONFIRMED' },
          data: { status: 'CANCELLED', seatLabel: null }
        });
      }
      const changes = describeEventChanges({
        current,
        event,
        previousVenue,
        dateChanged,
        dayCountChanged,
        endChanged,
        venueChanged,
        ageChanged
      });
      const reason = cancelling ? cancellationReasonText(patch.cancellationReason, patch.cancellationDetails) : '';
      const publicReason = cancelling ? localizedCancellationReason(patch.cancellationReason, reason, 'ru') : '';
      const scheduleChanged = dateChanged || dayCountChanged || endChanged;

      if (notify) {
        await tx.eventAnnouncement.create({
          data: {
            eventId: id,
            ...announcementDetails({
              event,
              changes,
              isCancelling: cancelling,
              cancellationReason: publicReason,
              scheduleChanged
            })
          }
        });
      }
      let outboxIds = [];
      if (notify && recipients.emails.length) {
        const payload = cancelling ? cancellationEmail({ event, reason, reasonCode: patch.cancellationReason }) : eventChangeEmail({ event, changes });
        const type = cancelling ? 'CANCELLATION' : scheduleChanged ? 'DATE_CHANGE' : 'DETAIL_CHANGE';
        const out = await tx.eventMailOutbox.createManyAndReturn({
          data: recipients.emails.map(email => ({
            eventId: id,
            email,
            type,
            subject: payload.subject,
            bodyHtml: payload.html,
            bodyText: payload.text
          })),
          select: { id: true }
        });
        outboxIds = out.map(o => o.id);
      }
      return { event, outboxIds, refundsQueued, cancelling, notify };
    },
      { ...transactionOptions, timeout: 20000 });
    if (operation.notify) {
      try {
        operation.event.mailDelivery = await deliverEventOutbox(operation.outboxIds);
      }
      catch (e) {
        console.error('SMTP delivery failed:', e.message);
        operation.event.mailDelivery = {
          sent: 0,
          failed: 0,
          pending: operation.outboxIds.length,
          reason: 'delivery_error'
        };
      }
    }
    if (operation.cancelling) {
      operation.event.refundsQueued = operation.refundsQueued;
      operation.event.refundsProcessed = 0;
    }
    return operation.event;
  },
  async remove(id) {
    return prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id } });
      if (!event) {
        throw notFound('Мероприятие не найдено');
      }
      const bookings = await tx.booking.count({ where: { eventId: id } });
      if (bookings > 0) {
        throw conflict('EVENT_HAS_BOOKINGS', 'Нельзя удалить мероприятие с бронированиями');
      }
      return tx.event.delete({ where: { id } });
    },
      transactionOptions);
  },
};
