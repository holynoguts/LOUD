import { eventDayDate } from '../../public/event-days.js';
const html = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));
export const emailEscape = html;
export const smtpAvailable = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.SMTP_FROM);
export const formatEventTime = date => {
  const d = new Date(date);
  return Number.isNaN(d.getTime()) ? '—' : new Intl.DateTimeFormat('ru-RU',
    {
      timeZone: 'Asia/Almaty',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
};
const wrap = (subject, content) => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">` +
  `</head><body style="margin:0;padding:26px 12px;background:#f1f2ef;font-family:Arial,Helvetica,sans-serif;color:#141414">` +
  `<div style="max-width:620px;margin:auto;background:#ffffff;border:1px solid #e5e5e5;border-radius:18px;overflow:hidden">` +
  `<div style="background:#171917;color:#fff;padding:28px 32px">` +
  `<div style="font-size:40px;font-weight:900;letter-spacing:-2px">LOUD<span style="color:#c9ff00">!</span>` +
  `</div>` +
  `<div style="color:#c3c5c1;font-size:12px;letter-spacing:2px;margin-top:6px">БИЛЕТЫ · БИЛЕТТЕР · TICKETS</div>` +
  `</div>` +
  `<div style="padding:30px 32px">` +
  `<h1 style="font-size:26px;line-height:1.25;margin:0 0 18px">${html(subject)}</h1>${content}</div>` +
  `<div style="padding:20px 32px;border-top:1px solid #eee;color:#666;font-size:12px">LOUD! · Концерты / Концерттер / Concerts.<br>Вопросы — в поддержку LOUD! / Қолдау / Support.</div>` +
  `</div>` +
  `</body>` +
  `</html>`;
const eventCard = (event, booking) => `<div style="background:#f4f6f2;border-left:5px solid #99cc00;border-radius:9px;padding:18px;margin:20px 0">` +
  `<div style="font-size:19px;font-weight:800;margin-bottom:12px">${html(event.title)}</div>` +
  `<div style="margin:6px 0">` +
  `<strong>Дата / Күні / Date:</strong> ${html(formatEventTime(booking ? eventDayDate(event, booking.dayIndex || 0) : event.eventDate))}</div>` +
  `<div style="margin:6px 0">` +
  `<strong>Площадка / Өтетін орны / Venue:</strong> ${html(event.venue?.name || '')}</div>${event.ageRating && event.ageRating !== 'NOT_SET' ? `<div style="margin:6px 0"><strong>Возраст / Жас / Age:</strong> ${html(event.ageRating)}</div>` : ''}${booking ? `<div style="margin:6px 0"><strong>Заказ / Тапсырыс / Order:</strong> № ${html(booking.id)}</div>` : ''}</div>`;
const lang = (tag, content) => `<section style="border-top:1px solid #e8e8e8;padding:18px 0"><div style="font-size:12px;color:#777;font-weight:700;margin-bottom:9px">${tag}</div><div style="font-size:14px;line-height:1.65">${content}</div></section>`;
export function ticketEmail({ event, booking }) {
  const subject = `LOUD! — электронный билет · ${event.title}`;
  const body = eventCard(event, booking) +
    lang('ҚАЗАҚША',
      'Тапсырысыңыз рәсімделді. Электрондық билет PDF форматында осы хатқа тіркелген. Кіру кезінде билеттегі QR-кодты көрсетіңіз. Билетті үшінші тұлғаларға жібермеңіз.') +
    lang('РУССКИЙ',
      'Ваш заказ оформлен. Электронный билет в формате PDF приложен к письму. При входе предъявите QR-код билета. Не передавайте файл посторонним.') +
    lang('ENGLISH',
      'Your order has been confirmed. Your electronic ticket is attached as a PDF file. Please present the ticket QR code at the entrance. Do not share the file with others.');
  return {
    subject,
    html: wrap('Ваш электронный билет', body),
    text: `LOUD! — ваш электронный билет\n${event.title}\n${formatEventTime(eventDayDate(event, booking.dayIndex || 0))}\n${event.venue?.name || ''}\nЗаказ №${booking.id}\n\nБилет / Ticket: PDF во вложении. / PDF attached.`
  };
}
export function announcementEmail({ event, announcement }) {
  const subject = `LOUD! — информация о концерте «${event.title}»`;
  const body = eventCard(event) + lang('ҚАЗАҚША',
    `Ұйымдастырушының хабарламасы:<div style="white-space:pre-line;margin-top:8px">${html(announcement.message)}</div>`) +
    lang('РУССКИЙ',
      `Сообщение организатора:<div style="white-space:pre-line;margin-top:8px">${html(announcement.message)}</div>`) +
    lang('ENGLISH',
      `Organizer announcement:<div style="white-space:pre-line;margin-top:8px">${html(announcement.message)}</div>`);
  return {
    subject,
    html: wrap(announcement.title, body),
    text: `LOUD! — ${announcement.title}\n${event.title}\n${formatEventTime(event.eventDate)}\n\n${announcement.message}`
  };
}
export function refundEmail({ event, refund, decision }) {
  const approved = decision === 'APPROVED';
  const title = approved ? 'Заявка на возврат одобрена' : 'Решение по заявке на возврат';
  const descRu = approved ? 'Заявка одобрена. Билет аннулирован и больше не действителен для прохода.' : 'Заявка отклонена. Билет сохраняет текущий статус.';
  const descKz = approved ? 'Өтініш мақұлданды. Билет күшін жойды.' : 'Өтініш қабылданбады. Билеттің мәртебесі өзгермейді.';
  const descEn = approved ? 'Your request has been approved. The ticket has been voided.' : 'Your request was declined. The ticket status is unchanged.';
  return {
    subject: `LOUD! — ${title}`,
    html: wrap(title, eventCard(event) + lang('ҚАЗАҚША', descKz) + lang('РУССКИЙ', descRu) + lang('ENGLISH', descEn)),
    text: `LOUD! — ${title}\n${event.title}\n${descRu}`
  };
}
export async function makeMailer() {
  if (!smtpAvailable()) {
    return null;
  }
  const port = Number(process.env.SMTP_PORT || 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw Error('Неверный SMTP_PORT');
  }
  const { default: nodemailer } = await import('nodemailer');
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}
export async function sendMail(options, transport = null) {
  const t = transport || (await makeMailer());
  if (!t) {
    return { sent: false, reason: 'not_configured' };
  }
  const info = await t.sendMail({ from: process.env.SMTP_FROM, ...options });
  return { sent: true, id: info.messageId };
}
export function supportReplyEmail({ name, subject, id, message }) {
  const clean = html(message).replace(/\r?\n/g, '<br>');
  const reply = `<div style="background:#f3f6ed;border-left:4px solid #a3d700;padding:16px;border-radius:8px">${clean}</div>`;
  const body = lang('РУССКИЙ',
    `Здравствуйте, ${html(name)}! По обращению №${Number(id)} поступил ответ сотрудника поддержки. Переписка доступна в вашем кабинете. Текст ответа:`) +
    reply + lang('ҚАЗАҚША',
      `Сәлеметсіз бе, ${html(name)}! №${Number(id)} өтінішіңізге қолдау қызметінің маманы жауап берді. Чат жеке кабинетте сақталады. Жауап мәтіні жоғарыда көрсетілген.`) +
    lang('ENGLISH',
      `Hello, ${html(name)}! A support agent replied to request #${Number(id)}. You can continue the conversation in your account. The original reply is shown above.`);
  return {
    subject: `LOUD! — ответ / Жауап / Reply #${id}`,
    html: wrap('Ответ поддержки / Қолдау жауабы / Support reply', body),
    text: `LOUD! — Reply #${id}\n${subject}\n${message}`
  };
}
const translatedChangeLabels = {
  'Дата и время': { en: 'Date and time', kk: 'Күні мен уақыты' },
  'Количество дней': { en: 'Number of days', kk: 'Күн саны' },
  'Завершение': { en: 'End time', kk: 'Аяқталу уақыты' },
  'Площадка': { en: 'Venue', kk: 'Өткізу орны' },
  'Возрастное ограничение': { en: 'Age restriction', kk: 'Жас шектеуі' }
};
function changeLines(changes, locale) {
  return changes.map(change => {
    const translatedLabel = translatedChangeLabels[change.label]?.[locale] || change.label;
    return `<div style="margin:8px 0"><strong>${html(translatedLabel)}:</strong> ${html(change.oldValue)} → <strong>${html(change.newValue)}</strong></div>`;
  }).join('');
}
export function eventChangeEmail({ event, changes }) {
  const body = eventCard(event) +
    lang('РУССКИЙ',
      `Организатор изменил сведения о мероприятии.${changeLines(changes, 'ru')}Билеты остаются действительными. По вопросам обратитесь в поддержку LOUD!.`) +
    lang('ҚАЗАҚША',
      `Ұйымдастырушы іс-шара туралы мәліметтерді өзгертті.${changeLines(changes, 'kk')}Билеттер жарамды болып қалады. Сұрақтарыңыз болса, LOUD! қолдау қызметіне хабарласыңыз.`) +
    lang('ENGLISH',
      `The organizer has updated event details.${changeLines(changes, 'en')}Your tickets remain valid. Please contact LOUD! support if you need assistance.`);
  return {
    subject: `LOUD! — изменения / Changes: ${event.title}`,
    html: wrap('Изменения / Өзгерістер / Changes', body),
    text: `LOUD! — ${event.title}\n${changes.map(x => `${x.label}: ${x.oldValue} → ${x.newValue}`).join('\n')}\nTickets remain valid / Билеттер жарамды.`
  };
}
const cancellationReasonsLocalized = {
  ARTIST_UNAVAILABLE: {
    ru: 'Артист не сможет выступить',
    en: 'The artist is unable to perform',
    kk: 'Әртіс өнер көрсете алмайды'
  },
  ORGANIZER_DECISION: {
    ru: 'Решение организатора',
    en: 'Organizer decision',
    kk: 'Ұйымдастырушының шешімі'
  },
  VENUE_UNAVAILABLE: {
    ru: 'Площадка недоступна',
    en: 'The venue is unavailable',
    kk: 'Өткізу орны қолжетімсіз'
  },
  TECHNICAL_ISSUES: {
    ru: 'Технические обстоятельства',
    en: 'Technical issues',
    kk: 'Техникалық себептер'
  },
  SAFETY: {
    ru: 'Безопасность посетителей',
    en: 'Visitor safety',
    kk: 'Келушілердің қауіпсіздігі'
  },
  FORCE_MAJEURE: {
    ru: 'Непредвиденные обстоятельства',
    en: 'Unforeseen circumstances',
    kk: 'Күтпеген жағдайлар'
  },
  OTHER: { ru: 'Другая причина', en: 'Other reason', kk: 'Басқа себеп' }
};
export function localizedCancellationReason(code, reason = '', locale = 'ru') {
  if (code === 'OTHER') {
    try {
      const triple = JSON.parse(reason);
      if (triple && typeof triple === 'object' && triple[locale]) {
        return triple[locale];
      }
    }
    catch { }
    return reason || cancellationReasonsLocalized.OTHER[locale];
  }
  return cancellationReasonsLocalized[code]?.[locale] || reason || '—';
}
export function cancellationEmail({ event, reason, reasonCode }) {
  const reasons = {
    ru: localizedCancellationReason(reasonCode, reason, 'ru'),
    en: localizedCancellationReason(reasonCode, reason, 'en'),
    kk: localizedCancellationReason(reasonCode, reason, 'kk')
  };
  const body = eventCard(event) +
    lang('РУССКИЙ',
      `<p>Мероприятие отменено. Все действующие билеты аннулированы.</p><p><b>Причина:</b> ${html(reasons.ru)}</p><p>По вопросам заказа и возврата обратитесь в поддержку LOUD!.</p>`) +
    lang('ҚАЗАҚША',
      `<p>Іс-шара тоқтатылды. Жарамды билеттердің күші жойылды.</p><p><b>Себебі:</b> ${html(reasons.kk)}</p><p>Тапсырыс пен қаражатты қайтару бойынша LOUD! қолдау қызметіне хабарласыңыз.</p>`) +
    lang('ENGLISH',
      `<p>The event has been cancelled. Valid tickets have been voided.</p><p><b>Reason:</b> ${html(reasons.en)}</p><p>For order and refund assistance, please contact LOUD! support.</p>`);
  return {
    subject: `LOUD! — мероприятие отменено / Event cancelled: ${event.title}`,
    html: wrap('Мероприятие отменено / Іс-шара тоқтатылды / Event cancelled', body),
    text: `LOUD! — ${event.title}\nПричина: ${reasons.ru}\nСебебі: ${reasons.kk}\nReason: ${reasons.en}\n\nПоддержка / Қолдау / Support: LOUD!`
  };
}
export function newConcertEmail({ event }) {
  const details = eventCard(event);
  const content = details +
    lang('РУССКИЙ',
      'Артист, на которого вы подписаны, объявил новый концерт. Подробности и билеты доступны на сайте LOUD!.') +
    lang('ҚАЗАҚША', 'Сіз жазылған әртістің жаңа концерті жарияланды. Толық ақпарат пен билеттер LOUD! сайтында.') +
    lang('ENGLISH', 'An artist you follow has announced a new concert. Details and tickets are available on LOUD!.');
  return {
    subject: `LOUD! — Новый концерт / New concert: ${event.title}`,
    html: wrap('Новый концерт / Жаңа концерт / New concert', content),
    text: `LOUD! — ${event.title}\n${formatEventTime(event.eventDate)}\n${event.venue?.name || ''}\nНовый концерт / Жаңа концерт / New concert`
  };
}
