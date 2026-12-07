const utf8 = new TextEncoder();
const bytes = text => utf8.encode(text);
const merge = parts => {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let cursor = 0;
  for (const p of parts) {
    all.set(p, cursor);
    cursor += p.length;
  }
  return all;
};
const b64bytes = base64 => {
  const binary = atob(base64);
  const b = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++)
    b[i] = binary.charCodeAt(i);
  return b;
};
const pdfImage = (jpeg, width, height) => {
  const pieces = [];
  const offsets = [0];
  let position = 0;
  const add = p => {
    pieces.push(p);
    position += p.length;
  };
  add(bytes('%PDF-1.4\n%LOUD\n'));
  function obj(id, head, stream) {
    offsets[id] = position;
    add(bytes(`${id} 0 obj\n${head}`));
    if (stream) {
      add(bytes('\nstream\n'));
      add(stream);
      add(bytes('\nendstream'));
    }
    add(bytes('\nendobj\n'));
  }
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /TicketArt 5 0 R >> >> /Contents 4 0 R >>');
  const commands = bytes('q\n595 0 0 842 0 0 cm\n/TicketArt Do\nQ\n');
  obj(4, `<< /Length ${commands.length} >>`, commands);
  obj(5,
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
    jpeg);
  const xrefPosition = position;
  add(bytes('xref\n0 6\n0000000000 65535 f \n'));
  for (let id = 1; id <= 5; id++)
    add(bytes(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`));
  add(bytes(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPosition}\n%%EOF`));
  return merge(pieces);
};
const loadImage = url => new Promise((resolve, reject) => {
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => resolve(image);
  image.onerror = () => reject(Error('Изображение недоступно'));
  image.src = url;
});
function imageCover(ctx, img, x, y, w, h) {
  const ratio = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / ratio;
  const sh = h / ratio;
  const sx = (img.naturalWidth - sw) / 2;
  const sy = (img.naturalHeight - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}
function imageFit(ctx, img, x, y, w, h) {
  const ratio = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * ratio;
  const ih = img.naturalHeight * ratio;
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}
function wrap(ctx, value, maxWidth, maxLines = 5) {
  const words = String(value ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = (line ? line + ' ' : '') + word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    }
    else
      line = next;
  }
  if (line) {
    lines.push(line);
  }
  if (lines.length > maxLines) {
    lines.length = maxLines;
    while (ctx.measureText(lines[maxLines - 1] + '…').width > maxWidth && lines[maxLines - 1].length)
      lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1);
    lines[maxLines - 1] += '…';
  }
  return lines;
}
function line(ctx, text, x, y, maxWidth, lineHeight = 31, maxLines = 4) {
  const lines = wrap(ctx, text, maxWidth, maxLines);
  lines.forEach((t, i) => ctx.fillText(t, x, y + i * lineHeight));
  return lines.length * lineHeight;
}
function field(ctx, key, value, x, y, width) {
  ctx.fillStyle = '#74766c';
  ctx.font = '700 18px Arial,sans-serif';
  ctx.fillText(key.toUpperCase(), x, y);
  ctx.fillStyle = '#151713';
  ctx.font = '700 26px Arial,sans-serif';
  return line(ctx, value, x, y + 37, width, 33, 3);
}
const QR_SIZE = 280;
const tr = (text) => String(text);
export async function exportTicketPdf({
  ticket,
  event,
  posterUrl,
  qrUrl,
  title,
  date,
  time,
  address,
  price,
  downloadFile = true
}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1150;
  canvas.height = 1628;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#eff0eb';
  ctx.fillRect(0, 0, 1150, 1628);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(39, 40, 1072, 1546);
  ctx.fillStyle = '#c9ff00';
  ctx.fillRect(39, 40, 1072, 193);
  ctx.fillStyle = '#11130f';
  ctx.font = 'italic 900 100px Arial,sans-serif';
  ctx.fillText('LOUD!', 78, 180);
  ctx.textAlign = 'right';
  ctx.font = '700 23px Arial,sans-serif';
  ctx.fillText(tr('ЭЛЕКТРОННЫЙ БИЛЕТ'), 1060, 129);
  ctx.font = '500 20px Arial,sans-serif';
  ctx.fillText(tr('Доступ по персональному QR'), 1060, 164);
  ctx.textAlign = 'left';
  let poster = null;
  let qr = null;
  try {
    poster = await loadImage(posterUrl);
  }
  catch { }
  try {
    qr = await loadImage(qrUrl);
  }
  catch { }
  ctx.fillStyle = '#141714';
  ctx.fillRect(79, 275, 406, 604);
  if (poster) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(79, 275, 406, 604);
    ctx.clip();
    imageCover(ctx, poster, 79, 275, 406, 604);
    ctx.restore();
  }
  else {
    ctx.fillStyle = '#c9ff00';
    ctx.font = '900 50px Arial';
    ctx.fillText('LOUD!', 137, 558);
  }
  const x = 526;
  ctx.fillStyle = '#697068';
  ctx.font = '800 20px Arial,sans-serif';
  ctx.fillText(tr('СОБЫТИЕ'), x, 292);
  ctx.fillStyle = '#11130f';
  ctx.font = '900 45px Arial,sans-serif';
  line(ctx, title, x, 360, 520, 51, 3);
  field(ctx, tr('Дата'), date, x, 535, 510);
  field(ctx, tr('Время'), time, x, 635, 510);
  field(ctx, tr('Площадка'), event?.venue?.name || '', x, 732, 510);
  ctx.fillStyle = '#656a60';
  ctx.font = '500 19px Arial,sans-serif';
  line(ctx, address, x, 812, 495, 26, 3);
  ctx.fillStyle = '#f4f5f1';
  ctx.fillRect(78, 923, 996, 438);
  field(ctx, tr('Владелец'), ticket.ownerName || ticket.booking.customerName, 108, 977, 610);
  const seat = [ticket.booking.zoneName || tr('Входной билет'), ticket.booking.seatLabel].filter(Boolean).join(' · ');
  field(ctx, tr('Категория / место'), seat, 108, 1113, 630);
  field(ctx, tr('Билет'), `${ticket.serial} / ${ticket.booking.quantity}    ·    ${price}`, 108, 1254, 610);
  ctx.fillStyle = '#fff';
  ctx.fillRect(742, 956, 300, 310);
  if (qr) {
    imageFit(ctx, qr, 751, 962, QR_SIZE, QR_SIZE);
  }
  ctx.fillStyle = '#5b6057';
  ctx.font = '600 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(ticket.code, 895, 1294);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#dce1d3';
  ctx.fillRect(79, 1392, 993, 2);
  ctx.fillStyle = '#8d281b';
  ctx.font = '800 23px Arial,sans-serif';
  ctx.fillText(tr('НА ВХОД НЕОБХОДИМ ОРИГИНАЛ УДОСТОВЕРЕНИЯ ЛИЧНОСТИ'), 84, 1444);
  ctx.fillStyle = '#555d54';
  ctx.font = '500 18px Arial,sans-serif';
  line(ctx,
    event?.ageRating && event.ageRating !== 'NOT_SET' ? tr(`Возрастное ограничение: ${event.ageRating}. Проверьте условия допуска перед посещением.`) : tr('Проверьте имя, дату, сектор и QR перед посещением.'),
    84,
    1492,
    970,
    29,
    3);
  const jpeg = b64bytes(canvas.toDataURL('image/jpeg', .93).split(',')[1]);
  const pdf = pdfImage(jpeg, canvas.width, canvas.height);
  const file = new Blob([pdf], { type: 'application/pdf' });
  const uri = URL.createObjectURL(file);
  if (downloadFile) {
    const a = document.createElement('a');
    a.href = uri;
    a.download = `LOUD-ticket-${ticket.code}.pdf`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(uri), 1000);
  }
  else
    URL.revokeObjectURL(uri);
  return file;
}
