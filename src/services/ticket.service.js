import QRCode from 'qrcode';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { prisma } from '../config/prisma.js';
import { notFound } from '../utils/ApiError.js';
import { eventDayDate } from '../../public/event-days.js';
const include = {
  booking: {
    include: {
      event: {
        include: {
          artist: true,
          venue: true,
          performers: { include: { artist: true } }
        }
      }
    }
  }
};
const validCode = /^LD-[A-F0-9]{30}$/;
const escapeXML = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;'
}[c]));
const dir = join(dirname(fileURLToPath(import.meta.url)), '../../public/posters');
const posterFiles = [
  [/PARK LIVE|JPEGMAFIA.*JOJI.*KORN/i, 'park-live.webp'],
  [/SALUKI|PITBULL/i, 'lineup.webp'],
  [/4 ПОЗИЦИИ БРУНО/i, 'bruno.webp'],
  [/ОВСЯНКИН/i, 'ovsyankin.webp'],
  [/TRAVIS SCOTT/i, 'travis.webp'],
  [/DJ STONIK1917/i, 'dj-stonik.webp'],
  [/TYLER, THE CREATOR/i, 'tyler.webp'],
  [/A\$AP ROCKY/i, 'asap-rocky.webp'],
  [/YOUNG THUG/i, 'young-thug.webp'],
  [/PLAYBOI CARTI/i, 'carti.webp'],
  [/DEATH GRIPS/i, 'death-grips.webp'],
  [/ПОРЕЗ НА СОБАКЕ/i, 'porez.webp'],
  [/ХАСКИ/i, 'husky.webp'],
  [/YE LIVE|KANYE|^YE$/i, 'ye.webp'],
];
const money = value => `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(Number(value))} ₸`;
function qrSvg(url, left = 0, top = 0, outputSize = 220) {
  const qr = QRCode.create(url, { errorCorrectionLevel: 'H' });
  const cells = qr.modules.size;
  const step = outputSize / (cells + 8);
  const rects = [];
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      if (!qr.modules.get(x, y)) {
        continue;
      }

      const rectangleX = (left + (x + 4) * step).toFixed(3);
      const rectangleY = (top + (y + 4) * step).toFixed(3);
      const cellSize = step.toFixed(3);
      rects.push(`<rect x="${rectangleX}" y="${rectangleY}" width="${cellSize}" height="${cellSize}"/>`);
    }
  }
  const w = outputSize * .24;
  const h = outputSize * .135;
  const cx = left + outputSize / 2;
  const cy = top + outputSize / 2;
  return `<rect x="${left}" y="${top}" width="${outputSize}" height="${outputSize}" rx="8" fill="#fff"/><g fill="#151515" shape-rendering="crispEdges">${rects.join('')}</g>` +
    `<rect x="${(cx - w / 2 - 3).toFixed(2)}" y="${(cy - h / 2 - 3).toFixed(2)}" width="${(w + 6).toFixed(2)}" height="${(h + 6).toFixed(2)}" rx="5" fill="white"/>` +
    `<rect x="${(cx - w / 2).toFixed(2)}" y="${(cy - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="4" fill="#111711"/>` +
    `<text x="${cx.toFixed(2)}" y="${(cy + outputSize * .028).toFixed(2)}" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="${(outputSize * .073).toFixed(2)}" letter-spacing="-1" fill="#c9ff00">LOUD!</text>`;
}
async function loadPosterForTicket(event) {
  const performerNames = (event.performers || []).map(performer => performer.artist?.name);
  const searchText = [event.title, event.artist?.name, ...performerNames].join(' ');
  const posterFile = posterFiles.find(([pattern]) => pattern.test(searchText))?.[1];

  if (!posterFile) {
    return '';
  }

  try {
    const image = await readFile(join(dir, posterFile));
    return `<image x="34" y="140" width="246" height="370" preserveAspectRatio="xMidYMid slice" href="data:image/webp;base64,${image.toString('base64')}"/>`;
  } catch {
    return '';
  }
}

export const ticketService = {
  async getByCode(code) {
    if (!validCode.test(code)) {
      throw notFound('Билет не найден');
    }
    const ticket = await prisma.ticket.findUnique({ where: { code }, include });
    if (!ticket) {
      throw notFound('Билет не найден');
    }
    return ticket;
  },
  makeVerifyUrl(ticket, origin) {
    return `${origin}/verify/${encodeURIComponent(ticket.code)}`;
  },
  qrOnly(ticket, origin) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">${qrSvg(this.makeVerifyUrl(ticket, origin), 0, 0, 320)}</svg>`;
  },
  async renderSvg(ticket, origin) {
    const event = ticket.booking.event;
    const date = new Intl.DateTimeFormat('ru-RU',
      {
        timeZone: 'Asia/Almaty',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(eventDayDate(event, ticket.booking.dayIndex || 0));
    const poster = await loadPosterForTicket(event);
    const title = event.title.length > 37 ? event.title.slice(0, 37) + '…' : event.title;
    const owner = ticket.ownerName || ticket.booking.customerName;
    const address = event.venue.address || 'Адрес площадки не указан';
    const ticketIsValid = ticket.status === 'VALID' && ticket.booking.status === 'CONFIRMED';
    const ticketStatusText = ticketIsValid ? 'ПОДТВЕРЖДЁН' : 'АННУЛИРОВАН';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="565" viewBox="0 0 1100 565">
      <rect width="1100" height="565" rx="12" fill="#f1f2ef"/>` +
      `<rect x="16" y="16" width="1068" height="533" rx="12" fill="#fff" stroke="#d9ddd2" stroke-width="2"/>
      <rect x="16" y="16" width="1068" height="105" rx="12" fill="#c9ff00"/>` +
      `<rect x="16" y="99" width="1068" height="22" fill="#c9ff00"/>
      <text x="39" y="89" font-size="67" font-weight="900" font-family="Arial,sans-serif" fill="#10120d">LOUD!</text>
      <text x="1060" y="83" text-anchor="end" font-size="17" font-weight="800" font-family="Arial,sans-serif" fill="#10120d">ЭЛЕКТРОННЫЙ БИЛЕТ / ${escapeXML(ticketStatusText)}</text>
      ${poster}
      <text x="310" y="172" font-size="13" font-weight="800" fill="#646a60" font-family="Arial,sans-serif">КОНЦЕРТ</text>
      <text x="310" y="210" font-size="26" font-weight="900" fill="#121412" font-family="Arial,sans-serif">${escapeXML(title)}</text>
      <text x="310" y="253" font-size="18" fill="#171717" font-family="Arial,sans-serif">${escapeXML(date)}</text>
      <text x="310" y="298" font-size="13" font-weight="800" fill="#646a60" font-family="Arial,sans-serif">ВЛАДЕЛЕЦ</text>
      <text x="310" y="325" font-size="20" font-weight="800" fill="#121412" font-family="Arial,sans-serif">${escapeXML(owner)}</text>
      <text x="310" y="366" font-size="13" font-weight="800" fill="#646a60" font-family="Arial,sans-serif">МЕСТО ПРОВЕДЕНИЯ</text>
      <text x="310" y="393" font-size="18" font-weight="800" fill="#121412" font-family="Arial,sans-serif">${escapeXML(event.venue.name)}</text>
      <foreignObject x="310" y="402" width="485" height="56">` +
      `<div xmlns="http://www.w3.org/1999/xhtml" style="font:15px Arial,sans-serif;color:#555;line-height:1.4;overflow-wrap:anywhere">${escapeXML(address)}</div>` +
      `</foreignObject>
      <text x="310" y="489" font-size="16" font-weight="800" fill="#151515" font-family="Arial,sans-serif">БИЛЕТ № ${Number(ticket.serial)} / ${Number(ticket.booking.quantity)} · ${escapeXML(ticket.booking.zoneName || "Входной билет")}${ticket.booking.seatLabel ? " / " + escapeXML(ticket.booking.seatLabel) : ""}</text>
      ${qrSvg(this.makeVerifyUrl(ticket, origin), 830, 150, 220)}
      <text x="940" y="391" text-anchor="middle" font-size="11" fill="#171717" font-family="monospace">${escapeXML(ticket.code)}</text>
      <text x="940" y="417" text-anchor="middle" font-size="12" fill="#555" font-family="Arial,sans-serif">${escapeXML(money(Number(ticket.booking.totalPrice) / ticket.booking.quantity))}</text>
      <line x1="310" y1="513" x2="1050" y2="513" stroke="#ddd"/>
      <text x="310" y="534" font-size="13" font-weight="800" fill="#aa2433" font-family="Arial,sans-serif">На вход возьмите оригинал удостоверения личности.</text>
      <text x="1050" y="535" text-anchor="end" font-size="15" font-weight="900" fill="#121412" font-family="Arial,sans-serif">${event.ageRating && event.ageRating !== 'NOT_SET' ? escapeXML(event.ageRating) : ''}</text>
    </svg>`;
  },
};
