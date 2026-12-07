import { prisma } from '../config/prisma.js';
import { smtpAvailable } from './mail.service.js';
import { deliverEventOutbox } from './event-notification.service.js';
import { newConcertEmail } from './mail.service.js';
export async function queueFollowerEmail(event) {
  const artistIds = [...new Set([event.artistId, ...(event.performers || []).map(x => x.artistId)].filter(Boolean))];
  if (!artistIds.length) {
    return { sent: 0, queued: 0 };
  }
  const followers = await prisma.artistFollow.findMany({
    where: { artistId: { in: artistIds } },
    include: { user: { select: { email: true } } }
  });
  const emails = [
    ...new Set(followers.map(x => String(x.user.email || '').trim().toLowerCase()).filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)))
  ];
  if (!emails.length) {
    return { sent: 0, queued: 0 };
  }
  const ids = [];
  for (const email of emails) {
    const exists = await prisma.eventMailOutbox.findFirst({ where: { eventId: event.id, email, type: 'NEW_CONCERT' }, select: { id: true } });
    if (exists) {
      continue;
    }
    const mail = newConcertEmail({ event });
    const row = await prisma.eventMailOutbox.create({
      data: {
        eventId: event.id,
        email,
        type: 'NEW_CONCERT',
        subject: mail.subject,
        bodyHtml: mail.html,
        bodyText: mail.text
      }
    });
    ids.push(row.id);
  }
  if (!smtpAvailable()) {
    return { sent: 0, queued: ids.length };
  }
  const result = await deliverEventOutbox(ids);
  return { sent: result.sent, queued: ids.length, failed: result.failed };
}
