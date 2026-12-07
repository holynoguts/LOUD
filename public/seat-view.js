const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function viewSettings(zoneCode = 'DANCE', seatLabel = '', venueKind = 'arena') {
  const code = String(zoneCode).toUpperCase();
  const row = Number(/Ряд ([1-8])/.exec(seatLabel || '')?.[1] || 4);
  const side = { TRIBUNE_A: -1, TRIBUNE_B: 1 }[code] ?? 0;
  const distanceByZone = {
    TRIBUNE_C: 1,
    BALCONY: 0.73,
    GA: 0.62,
    DANCE: 0.4,
    FAN: 0.25,
    VIP: 0.12
  };
  const far = distanceByZone[code] ?? (code.startsWith('TRIBUNE_') ? 0.75 : 0.5);
  const depth = Math.max(.1, Math.min(1, far + (code.startsWith('TRIBUNE_') ? (row - 4) * .028 : 0)));
  const club = venueKind === 'club' || venueKind === 'motor';
  return {
    depth,
    side,
    club,
    zone: code,
    row,
    scale: (club ? 1.15 : 1) * (1.1 - depth * .58),
    y: 95 + depth * 33,
    x: 320 + side * 125
  };
}
function fixed(n) {
  return Number(n).toFixed(1);
}
export function seatViewMarkup(zone, seatLabel = '', venueKind = 'arena') {
  if (!zone) {
    return '';
  }
  const view = viewSettings(zone.code, seatLabel, venueKind);
  const left = view.x - 168 * view.scale;
  const right = view.x + 168 * view.scale;
  const stageY = view.y + 152 * view.scale;
  const floorTop = stageY + 11;
  const ns = stageY + 90;
  const crowd = Array.from({ length: 39 },
    (_, i) => {
      const x = 12 + (i * 67 % 615);
      const y = 276 + (i * 47 % 55);
      const r = 5 + (i * 11 % 9);
      return `<g opacity="${fixed(.35 + .5 * (i % 4) / 4)}" fill="${i % 7 ? '#090c12' : '#29313b'}"><circle cx="${x}" cy="${y}" r="${r}"/><path d="M ${x - r * 1.4} ${y + r * .4} q ${r * 1.3} -3 ${r * 2.8} 0 l ${r * .8} ${r * 2.4} h -${r * 4.4} z"/></g>`;
    }).join('');
  const seatRail = view.zone.startsWith('TRIBUNE_') || view.zone === 'BALCONY' ? `<path d="M-20 281 Q320 ${310 - (1 - view.depth) * 60} 660 280" fill="none" stroke="#abb3bd" stroke-width="8" opacity=".65"/><path d="M-20 294 Q320 329 660 294" fill="none" stroke="#6d7886" stroke-width="3" opacity=".75"/>` : '';
  const beams = [-2, -1, 0, 1, 2].map((i) => `<path d="M ${fixed(view.x + i * 52 * view.scale)} ${fixed(stageY - 112 * view.scale)} L ${fixed(view.x + i * 88 + 35)} 299 L ${fixed(view.x + i * 88 - 45)} 299 Z" fill="${i % 2 ? '#c9ff00' : '#d4e8ff'}" opacity=".08"/>`).join('');
  return `<div class="seat-view-seat">
 <div class="seat-view-header"><div><strong>ВИД СО СВОЕГО МЕСТА</strong><span>${escapeHtml(zone.name)}${seatLabel ? ` · ${escapeHtml(seatLabel)}` : ''}</span>` +
    `</div></div>
 <svg viewBox="0 0 640 340" role="img" aria-label="Иллюстрация обзора сцены из сектора ${escapeHtml(zone.name)}">
 <defs>` +
    `<linearGradient id="seatSky14" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#101c29"/><stop offset=".7" stop-color="#131a24"/>` +
    `<stop offset="1" stop-color="#282e35"/></linearGradient>` +
    `<radialGradient id="seatGlow14">` +
    `<stop stop-color="#c9ff00" stop-opacity=".35"/>` +
    `<stop offset="1" stop-color="#c9ff00" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="seatStage14" x1="0" y1="0" x2="0" y2="1">` +
    `<stop stop-color="#48565d"/>` +
    `<stop offset="1" stop-color="#111923"/>` +
    `</linearGradient>` +
    `</defs>
 <rect width="640" height="340" fill="url(#seatSky14)"/>
 <path d="M0 125 L640 111 L640 340 L0 340 Z" fill="#1a202a"/>
 <circle cx="${fixed(view.x)}" cy="${fixed(view.y + 64)}" r="235" fill="url(#seatGlow14)"/>
 ${beams}
 <path d="M0 340 L ${fixed(left)} ${fixed(floorTop)} L ${fixed(right)} ${fixed(floorTop)} L 640 340" fill="#252c34"/>
 <path d="M${fixed(left - 18)} ${fixed(stageY)} H${fixed(right + 18)} L${fixed(right + 52)} ${fixed(stageY + 58 * view.scale)} H${fixed(left - 52)} Z" fill="url(#seatStage14)" stroke="#5c6977" stroke-width="2"/>
 <rect x="${fixed(left)}" y="${fixed(stageY - 126 * view.scale)}" width="${fixed(336 * view.scale)}" height="${fixed(126 * view.scale)}" rx="3" fill="#060b14" stroke="#364c5b" stroke-width="${fixed(5 * view.scale)}"/>
 <rect x="${fixed(view.x - 134 * view.scale)}" y="${fixed(stageY - 112 * view.scale)}" width="${fixed(268 * view.scale)}" height="${fixed(102 * view.scale)}" fill="#14222a" stroke="#c9ff00" stroke-opacity=".25" stroke-width="3"/>
 <path d="M${fixed(view.x - 134 * view.scale)} ${fixed(stageY - 20 * view.scale)} L${fixed(view.x - 20 * view.scale)} ${fixed(stageY - 110 * view.scale)} L${fixed(view.x + 130 * view.scale)} ${fixed(stageY - 37 * view.scale)}" fill="none" stroke="#c9ff00" stroke-width="${fixed(8 * view.scale)}" opacity=".65"/>
 <text x="${fixed(view.x)}" y="${fixed(stageY - 57 * view.scale)}" fill="#ebffab" text-anchor="middle" font-size="${fixed(29 * view.scale)}" font-family="Arial,sans-serif" font-weight="900" letter-spacing="-1">LOUD!</text>
 <path d="M${fixed(left - 23)} ${fixed(stageY - 136 * view.scale)} h ${fixed(382 * view.scale)}" stroke="#76858d" stroke-width="${fixed(10 * view.scale)}"/>
 ${[left + 30 * view.scale, right - 30 * view.scale].map(x => `<path d="M${fixed(x)} ${fixed(stageY - 133 * view.scale)} L${fixed(x)} ${fixed(stageY + 8 * view.scale)}" stroke="#697a85" stroke-width="${fixed(5 * view.scale)}"/>`).join('')}
 ${[-1, 0, 1].map(i => `<path d="M${fixed(view.x + i * 102 * view.scale)} ${fixed(stageY - 125 * view.scale)} l${fixed(-64 * view.scale)} ${fixed(250 * view.scale)}" stroke="${i === 0 ? '#d5fba2' : '#b9d2ff'}" stroke-width="${fixed(12 * view.scale)}" stroke-opacity=".13"/>`).join('')}
 <path d="M0 329 L 640 329" stroke="#3b4550" stroke-width="10"/>
 ${seatRail}${crowd}
 </svg>
 <small>Обзор может меняться в зависимости от оборудования и конфигурации сцены.</small>
 </div>`;
}
