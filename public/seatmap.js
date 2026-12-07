const escape = value => String(value || '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&quot;'
}[c]));
const shapes = {
  arena: {
    VIP: { type: 'rect', x: 277, y: 108, w: 206, h: 64 },
    FAN: { type: 'rect', x: 204, y: 185, w: 352, h: 93 },
    DANCE: { type: 'rect', x: 220, y: 291, w: 320, h: 109 },
    TRIBUNE_A: {
      type: 'path',
      d: 'M46 110 Q19 265 83 419 L177 390 Q131 265 172 123 Z',
      cx: 103,
      cy: 264
    },
    TRIBUNE_B: {
      type: 'path',
      d: 'M714 110 Q741 265 677 419 L583 390 Q629 265 588 123 Z',
      cx: 657,
      cy: 264
    },
    TRIBUNE_C: {
      type: 'path',
      d: 'M178 444 Q380 526 582 444 L555 408 Q380 452 205 408 Z',
      cx: 380,
      cy: 459
    }
  },
  club: {
    DANCE: { type: 'rect', x: 184, y: 130, w: 390, h: 238 },
    BALCONY: {
      type: 'path',
      d: 'M70 404 Q380 505 690 404 L648 361 Q380 425 112 361 Z',
      cx: 380,
      cy: 422
    },
    VIP: { type: 'rect', x: 593, y: 138, w: 100, h: 190 }
  },
  festival: {
    FAN: { type: 'rect', x: 216, y: 114, w: 329, h: 120 },
    GA: { type: 'rect', x: 150, y: 246, w: 461, h: 226 },
    VIP: { type: 'rect', x: 611, y: 117, w: 105, h: 180 }
  },
  hall: { GA: { type: 'rect', x: 180, y: 130, w: 400, h: 315 } }
};
export function seatmapSvg(zones, kind, selected, basePrice, format) {
  const shapesFor = shapes[kind === 'motor' ? 'club' : kind] || shapes.hall;
  const zoneMarkup = zones.map(zone => {
    const shapeData = shapesFor[zone.code] || { type: 'rect', x: 170, y: 122, w: 430, h: 280 };
    const isSelected = zone.code === selected;
    const shape = shapeData.type === 'path'
      ? `<path d="${shapeData.d}"/>`
      : `<rect x="${shapeData.x}" y="${shapeData.y}" width="${shapeData.w}" height="${shapeData.h}" rx="16"/>`;
    const labelX = shapeData.cx ?? shapeData.x + shapeData.w / 2;
    const labelY = shapeData.cy ?? shapeData.y + shapeData.h / 2;
    const fontSize = zone.name.length > 13 ? 15 : 19;
    const priceLabel = escape(format(Math.round(basePrice * zone.factor)));

    return `<g class="arena-section ${isSelected ? 'is-active' : ''}" data-zone-pick="${escape(zone.code)}" role="button" tabindex="0" aria-pressed="${isSelected}" aria-label="${escape(zone.name)}, ${priceLabel}">` +
      `<title>${escape(zone.name)}</title>${shape}<text x="${labelX}" y="${labelY + 6}" font-size="${fontSize}" text-anchor="middle">${escape(zone.name)}</text>` +
      `</g>`;
  }).join('');
  return `<svg class="arena-map-svg" viewBox="0 0 760 530" role="group" aria-label="План зала. Выберите категорию билетов">
 <defs>` +
    `<pattern id="arenaGrid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.4" fill="currentColor" opacity=".15"/>` +
    `</pattern></defs>
 <rect width="760" height="530" rx="22" fill="url(#arenaGrid)"/>
 <g class="stage-shape">` +
    `<rect x="265" y="14" width="230" height="75" rx="14"/><text x="380" y="61" text-anchor="middle">СЦЕНА</text>` +
    `<path d="M236 17 L220 83 M524 17 L540 83"/></g>
 ${zoneMarkup}
 <text x="380" y="520" class="map-hint" text-anchor="middle">${kind === 'arena' ? 'ПАНОРАМА ЗАЛА' : 'ЗОНЫ МЕРОПРИЯТИЯ'}</text>` +
    `</svg>`;
}
