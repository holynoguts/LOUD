import { ticketService } from '../services/ticket.service.js';
import { notFound } from '../utils/ApiError.js';
import { eventDayDate } from '../../public/event-days.js';
const safe = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const originOf = req => `${req.protocol}://${req.get('host')}`;
const ownerTicket = async (req) => {
  const ticket = await ticketService.getByCode(req.params.code);
  if (req.user?.role !== 'ADMIN' && (ticket.ownerUserId ?? ticket.booking.userId) !== req.user?.id) {
    throw notFound('Билет не найден');
  }
  return ticket;
};
export const ticketController = {
  async get(req, res) {
    const ticket = await ownerTicket(req);
    res.set('Cache-Control', 'no-store');
    const owner = { ...ticket, booking: { ...ticket.booking } };
    if (req.user?.role !== 'ADMIN' && ticket.ownerUserId != null) {
      owner.booking.customerEmail = req.user.email;
      owner.booking.customerName = ticket.ownerName || req.user.name;
      owner.booking.userId = req.user.id;
    }
    res.json(owner);
  },
  async svg(req, res) {
    const ticket = await ownerTicket(req);
    res.set({
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Content-Disposition': `attachment; filename="${ticket.code}.svg"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    res.send(await ticketService.renderSvg(ticket, originOf(req)));
  },
  async qr(req, res) {
    const ticket = await ownerTicket(req);
    res.set({ 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'no-store' });
    res.send(ticketService.qrOnly(ticket, originOf(req)));
  },
  async verify(req, res) {
    const ticket = await ticketService.getByCode(req.params.code);
    const event = ticket.booking.event;
    const admissionDate = new Intl.DateTimeFormat('ru-RU',
      {
        timeZone: 'Asia/Almaty',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(eventDayDate(event, ticket.booking.dayIndex ?? 0));
    const valid = ticket.status === 'VALID' && ticket.booking.status === 'CONFIRMED' && !ticket.usedAt;
    const statusLabel = ticket.usedAt ? 'БИЛЕТ УЖЕ ИСПОЛЬЗОВАН' : valid ? 'БИЛЕТ ДЕЙСТВИТЕЛЕН' : 'БИЛЕТ АННУЛИРОВАН';
    res.set('Cache-Control', 'no-store');
    res.type('html').send(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width">` +
      `<title>LOUD! — проверка билета</title><style>body{margin:0;min-height:100vh;background:#f5f5f2;font-family:Arial,sans-serif;color:#141414;display:grid;place-items:center}.ticket{background:white;max-width:580px;width:calc(100% - 48px);padding:32px;border:1px solid #ddd;border-radius:18px}h1{font-size:50px;margin:0 0 28px}strong{background:#c9ff00;padding:8px 12px}p{line-height:1.5}small{color:#666}</style>` +
      `<main class="ticket">` +
      `<h1>LOUD<span style="color:#b5dc00">!</span>` +
      `</h1>` +
      `<strong>${statusLabel}</strong>` +
      `<h2>${safe(event.title)}</h2>` +
      `<p>${safe(admissionDate)} · ${safe(event.venue.name)} — ${safe(event.venue.address)}</p>` +
      `<hr>` +
      `<p>На вход возьмите оригинал удостоверения личности.</p>` +
      `</main>` +
      `</html>`);
  },
};
