export function makeArtistUI({
  api,
  getState,
  toast,
  esc,
  money,
  poster,
  openEvent,
  eventName,
  displayDate,
  ticketDayLabel
}) {
  async function attachArtistFollow(profile) {
    const user = getState().user;
    if (!user) {
      return;
    }
    const detail = document.querySelector('#artistDetail');
    const cover = detail?.querySelector('.artist-cover');
    if (!detail || !cover) {
      return;
    }
    let host = detail.querySelector('.artist-follow-row');
    if (!host) {
      host = document.createElement('div');
      host.className = 'artist-follow-row';
      cover.after(host);
    }
    const artist = getState().artists.find(a => a.name.toLowerCase() === profile.name.toLowerCase());
    if (!artist) {
      return;
    }
    const btn = document.createElement('button');
    btn.className = 'outline-button artist-follow';
    btn.type = 'button';
    btn.textContent = 'Подписаться на артиста +';
    host.append(btn);
    try {
      const follows = await api('/fans/me/follows');
      let active = follows.some(f => f.artistId === artist.id);
      const paint = () => {
        btn.textContent = active ? '✓ Подписка оформлена' : 'Подписаться на артиста +';
        btn.classList.toggle('following', active);
      };
      paint();
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          await api(`/fans/artists/${artist.id}/follow`, { method: active ? 'DELETE' : 'POST' });
          active = !active;
          paint();
          toast(active ? 'Теперь ты следишь за новыми концертами' : 'Подписка отменена');
        }
        catch (e) {
          toast(e.message, true);
        }
        finally {
          btn.disabled = false;
        }
      };
    }
    catch {
      btn.remove();
    }
  }
  function attachAccount() {
    const host = document.querySelector('#accountContent');
    if (!host || !getState().user) {
      return;
    }
    const panel = document.createElement('section');
    panel.className = 'fans-account-panels';
    panel.innerHTML = '<div class="fans-account-panel"><h3>Подписки на артистов</h3><div id="fansFollows">Загружаем…</div></div>';
    host.append(panel);
    api('/fans/me/follows').then(follows => {
      const list = panel.querySelector('#fansFollows');
      if (!list) {
        return;
      }
      list.innerHTML = follows.length ? follows.map(x => `<div class="feed-line"><b>${esc(x.artist.name)}</b><span>${esc(x.artist.genre)}</span></div>`).join('') : 'Подписок пока нет — открой страницу любимого артиста.';
    }).catch(() => panel.remove());
  }
  async function renderAnalytics() {
    const content = document.querySelector('#dashboardStats');
    if (!content || getState().user?.role !== 'ADMIN') {
      return;
    }
    let panel = document.querySelector('#fansAnalytics');
    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'fansAnalytics';
      panel.className = 'fans-analytics stats-analytics';
      content.parentElement.append(panel);
    }
    panel.innerHTML = '<p>Загружаем статистику…</p>';
    try {
      const data = await api('/fans/admin/analytics');
      const totals = {
        tickets: (data.daily || []).reduce((n, x) => n + Number(x.tickets || 0), 0),
        events: (data.events || []).length,
        days: (data.festivalDays || []).length,
        refunds: Number(data.refunds?.requests || 0)
      };
      panel.innerHTML = `<div class="stats-analytics-title"><h3>СТАТИСТИКА ПРОДАЖ</h3><span>LOUD! / SALES</span></div><div class="stats-mini-stats">` +
        `<article><strong>${totals.tickets}</strong>` +
        `<span>Продано билетов</span>` +
        `</article>` +
        `<article>` +
        `<strong>${totals.events}</strong>` +
        `<span>Мероприятий</span>` +
        `</article>` +
        `<article>` +
        `<strong>${totals.days}</strong>` +
        `<span>Фестивальных дней</span>` +
        `</article>` +
        `<article>` +
        `<strong>${totals.refunds}</strong>` +
        `<span>Обращений по возвратам</span>` +
        `</article>` +
        `</div>` +
        `<div class="fans-notify-admin">` +
        `<h4>Письмо подписчикам артиста</h4>` +
        `<select id="fansNotifyEvent">${getState().events.map(e => `<option value="${e.id}">${esc(eventName(e))}</option>`).join('')}</select>` +
        `<button type="button" id="fansNotifySubmit" class="outline-button">Отправить письмо</button>` +
        `</div>`;
      panel.querySelector('#fansNotifySubmit').onclick = async (e) => {
        const b = e.currentTarget;
        b.disabled = true;
        try {
          const id = panel.querySelector('#fansNotifyEvent').value;
          const result = await api(`/fans/admin/events/${id}/announce`, { method: 'POST' });
          toast(`Писем отправлено: ${result.sent}`);
        }
        catch (err) {
          toast(err.message, true);
        }
        finally {
          b.disabled = false;
        }
      };
    }
    catch (e) {
      panel.innerHTML = `<p>${esc(e.message)}</p>`;
    }
  }
  async function emailTicket(code, exportPDF, fetchTicket, posterFn, nameFn, dateFn, clockFn, addressFn) {
    try {
      toast('Готовим письмо с билетом…');
      const ticket = await fetchTicket(code);
      const event = ticket.booking.event;
      const blob = await exportPDF({
        ticket,
        event,
        posterUrl: posterFn(event),
        qrUrl: `/api/tickets/${encodeURIComponent(code)}/qr.svg`,
        title: nameFn(event),
        date: dateFn(event),
        time: clockFn(event.eventDate),
        address: addressFn(event.venue),
        price: money(Number(ticket.booking.totalPrice) / ticket.booking.quantity),
        downloadFile: false
      });
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = () => reject(Error('Не удалось прочитать PDF'));
        reader.readAsDataURL(blob);
      });
      const result = await api(`/fans/tickets/${encodeURIComponent(code)}/email`,
        { method: 'POST', body: JSON.stringify({ pdfBase64: base64 }) });
      toast(`Билет отправлен на ${result.to}`);
    }
    catch (err) {
      toast(err.message, true);
    }
  }
  async function renderOwnedTickets() {
    if (!getState().user) {
      return;
    }
    const host = document.querySelector('#ticketsGrid');
    if (!host) {
      return;
    }
    try {
      const tickets = await api('/fans/me/tickets');
      const transferred = tickets.filter(t => t.ownerUserId === getState().user.id && t.booking.userId !== getState().user.id);
      if (!transferred.length) {
        return;
      }
      const section = document.createElement('section');
      section.className = 'fans-transferred';
      section.innerHTML = '<h3>Переданные мне билеты</h3>' + transferred.map(t => `<div class="fans-transfer-row"><img src="${poster(t.booking.event) || ''}" alt="Афиша"><div><b>${esc(eventName(t.booking.event))}</b>` +
        `<small>${esc(ticketDayLabel(t.booking))}</small>` +
        `<small>${esc(t.code)}</small>` +
        `</div>` +
        `<div>` +
        `<button class="outline-button" type="button" data-ticket-view="${esc(t.code)}">Открыть QR</button>` +
        `<button class="ticket-download-icon" data-ticket-download="${esc(t.code)}" title="PDF" aria-label="Сохранить PDF">↓</button>` +
        `</div>` +
        `</div>`).join('');
      host.prepend(section);
    }
    catch { }
  }
  const dateFnSafe = e => {
    try {
      return displayDate(e);
    }
    catch {
      return '';
    }
  };
  return {
    attachArtistFollow,
    attachAccount,
    renderAnalytics,
    emailTicket,
    renderOwnedTickets
  };
}
