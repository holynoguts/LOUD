import { prisma } from '../config/prisma.js';
import { smtpAvailable, sendMail, makeMailer } from './mail.service.js';
export function uniqueRecipients(bookings) {
  const emails = new Set();
  const users = new Set();
  for (const booking of bookings) {
    for (const value of [booking.customerEmail, booking.user?.email]) {
      const email = String(value || '').trim().toLowerCase();
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        emails.add(email);
      }
    }
    if (booking.userId) {
      users.add(booking.userId);
    }
    for (const ticket of booking.tickets || []) {
      if (ticket.ownerUserId) {
        users.add(ticket.ownerUserId);
      }
      if (ticket.owner?.email) {
        emails.add(ticket.owner.email.toLowerCase());
      }
    }
  }
  return { emails: [...emails], userIds: [...users] };
}
export async function deliverEventOutbox(ids) {
  if (!ids.length) {
    return { sent: 0, failed: 0, pending: 0, reason: 'no_recipients' };
  }
  if (!smtpAvailable()) {
    return {
      sent: 0,
      failed: 0,
      pending: ids.length,
      reason: 'smtp_not_configured'
    };
  }
  let sent = 0;
  let failed = 0;
  let transport;
  try {
    transport = await makeMailer();
  }
  catch (e) {
    return {
      sent: 0,
      failed: ids.length,
      pending: ids.length,
      reason: 'smtp_error'
    };
  }
  try {
    for (const id of ids) {
      const row = await prisma.eventMailOutbox.findUnique({ where: { id } });
      if (!row || row.status === 'SENT') {
        continue;
      }
      try {
        await sendMail({
          to: row.email,
          subject: row.subject,
          html: row.bodyHtml,
          text: row.bodyText
        }, transport);
        await prisma.eventMailOutbox.update({
          where: { id },
          data: {
            status: 'SENT',
            sentAt: new Date(),
            attempts: { increment: 1 },
            lastError: null
          }
        });
        sent++;
      }
      catch (e) {
        await prisma.eventMailOutbox.update({
          where: { id },
          data: {
            status: 'FAILED',
            attempts: { increment: 1 },
            lastError: String(e.message).slice(0, 500)
          }
        });
        failed++;
      }
    }
  }
  finally {
    transport.close?.();
  }
  return {
    sent,
    failed,
    pending: failed,
    reason: failed ? 'partial_failure' : 'complete'
  };
}
