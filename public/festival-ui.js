export function makeFestivalUI({
  api,
  getState,
  esc,
  toast,
  modal,
  datetime,
  toISO,
  dayLabel,
  onFavorites
}) {
  let countdown = null;
  const findElement = (selector, root = document) => root.querySelector(selector);
  const timeFormatter = new Intl.DateTimeFormat('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Almaty'
  });
  const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Almaty'
  });

  const clock = value => timeFormatter.format(new Date(value));
  const date = value => dateFormatter.format(new Date(value));

  function safeId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : 0;
  }
  function passPrice(event, zoneUnit) {
    const price = Number(event.passPrice ?? (Number(event.price) * Number(event.dayCount || 1)));
    return Math.round(price * Number(zoneUnit) / Number(event.price) * 100) / 100;
  }
  function ticketTypeMarkup(event, mode) {
    if (mode !== 'PURCHASE' || Number(event.dayCount || 1) < 2) {
      return '';
    }
    const price = Number(event.passPrice ?? (Number(event.price) * Number(event.dayCount)));
    return `<div class="festival-pass-select"><span>ТИП БИЛЕТА</span><select id="ticketTypeSelect" name="ticketType"><option value="DAY">На выбранный день</option>` +
      `<option value="FESTIVAL">Абонемент на все ${event.dayCount} дня · от ${price.toLocaleString('ru-RU')} ₸</option>` +
      `</select>` +
      `<small>Абонемент: отдельный QR на каждый день. Только стоячие зоны, без нумерованных кресел.</small>` +
      `</div>`;
  }
  function installCountdown(event, callback) {
    if (countdown) {
      clearInterval(countdown);
    }
    countdown = null;
    const slot = findElement('#festivalSaleTimer');
    if (!slot || !event.salesStartAt) {
      return;
    }
    const refresh = () => {
      if (!slot.isConnected) {
        clearInterval(countdown);
        countdown = null;
        return;
      }
      const left = new Date(event.salesStartAt).getTime() - Date.now();
      if (left <= 0) {
        clearInterval(countdown);
        countdown = null;
        slot.textContent = 'Продажи открыты';
        void callback();
        return;
      }
      const s = Math.floor(left / 1000);
      const days = Math.floor(s / 86400);
      const h = Math.floor(s % 86400 / 3600);
      const m = Math.floor(s % 3600 / 60);
      const sec = s % 60;
      slot.textContent = `До начала продаж: ${days ? days + ' дн. ' : ''}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    };
    refresh();
    countdown = setInterval(refresh, 1000);
  }
  async function syncFavorites() {
    if (!getState().user) {
      return;
    }
    try {
      const ids = await api('/festival/me/favorites');
      onFavorites(ids);
    }
    catch (e) {
      toast('Не удалось загрузить избранное', true);
    }
  }
  async function toggleServerFavorite(id, add) {
    if (!getState().user) {
      return;
    }
    await api(`/festival/me/favorites/${id}`, { method: add ? 'POST' : 'DELETE' });
  }
  function organizer() {
    if (getState().user?.role !== 'ADMIN') {
      return;
    }
    let host = findElement('#festivalOrganizer');
    if (!host) {
      host = document.createElement('section');
      host.id = 'festivalOrganizer';
      host.className = 'container festival-organizer';
      findElement('#refundsAdmin')?.before(host);
    }
    const events = getState().events;
    const artists = getState().artists;
    if (!events.length || !artists.length) {
      host.innerHTML = '';
      return;
    }
    const previous = safeId(findElement('#festivalScheduleEvent', host)?.value) || events[0].id;
    host.innerHTML = `<div class="panel"><div class="panel-head"><span>05</span><h2>Лайнап фестивалей</h2></div><p>Добавляйте реальные выступления по дням и сценам. Они появятся на странице фестиваля.</p>` +
      `<form id="festivalSlotForm" class="form-grid">` +
      `<label>Фестиваль<select id="festivalScheduleEvent" name="eventId">${events.filter(e => e.dayCount > 1).map(e => `<option value="${e.id}" ${e.id === previous ? 'selected' : ''}>${esc(e.title)}</option>`).join('')}</select>` +
      `</label>` +
      `<label>Артист<select name="artistId">${artists.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>` +
      `</label>` +
      `<label>День<select name="dayIndex" id="festivalSlotDay">` +
      `</select>` +
      `</label>` +
      `<label>Сцена<input name="stage" required maxlength="80" placeholder="MAIN STAGE">` +
      `</label>` +
      `<label>Начало<input type="datetime-local" name="startsAt" required>` +
      `</label>` +
      `<label>Окончание<input type="datetime-local" name="endsAt" required>` +
      `</label>` +
      `<button type="submit" class="lime-button full">Добавить выступление ↗</button>` +
      `</form>` +
      `<div id="festivalScheduleList">` +
      `</div>` +
      `</div>`;
    const f = findElement('#festivalSlotForm');
    const select = findElement('#festivalScheduleEvent');
    const render = async () => {
      const ev = events.find(e => e.id === Number(select.value));
      const list = findElement('#festivalScheduleList');
      if (!ev) {
        list.textContent = 'Выберите многодневный фестиваль';
        return;
      }
      findElement('#festivalSlotDay').innerHTML = Array.from({ length: ev.dayCount }, (_, i) => `<option value="${i}">${esc(dayLabel(ev, i))}</option>`).join('');
      try {
        const slots = await api(`/festival/events/${ev.id}/lineup`);
        if (!list.isConnected) {
          return;
        }
        list.innerHTML = slots.length ? slots.map(x => `<div class="festival-slot"><time>${esc(date(x.startsAt))} ${esc(clock(x.startsAt))}</time><b>${esc(x.artist.name)}</b><span>${esc(x.stage)}</span><button type="button" data-festival-del="${x.id}" class="subtle-link">Удалить</button></div>`).join('') : '<p>Выступлений пока нет.</p>';
        list.querySelectorAll('[data-festival-del]').forEach(b => b.onclick = async () => {
          if (!confirm('Удалить это выступление из лайнапа?')) {
            return;
          }
          try {
            await api(`/festival/admin/lineup/${b.dataset.festivalDel}`, { method: 'DELETE' });
            await render();
          }
          catch (err) {
            toast(err.message, true);
          }
        });
      }
      catch (e) {
        list.textContent = e.message;
      }
    };
    select.onchange = render;
    f.onsubmit = async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(f));
      const b = f.querySelector('[type=submit]');
      b.disabled = true;
      try {
        const eventId = Number(data.eventId);
        await api(`/festival/admin/events/${eventId}/lineup`,
          {
            method: 'POST',
            body: JSON.stringify({
              artistId: Number(data.artistId),
              dayIndex: Number(data.dayIndex),
              stage: data.stage,
              startsAt: toISO(data.startsAt),
              endsAt: toISO(data.endsAt)
            })
          });
        toast('Выступление добавлено');
        await render();
      }
      catch (e) {
        toast(e.message, true);
      }
      finally {
        b.disabled = false;
      }
    };
    void render();
  }
  return {
    passPrice,
    ticketTypeMarkup,
    installCountdown,
    syncFavorites,
    toggleServerFavorite,
    organizer
  };
}
