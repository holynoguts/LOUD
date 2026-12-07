export function makeRefundUI({
  api,
  getState,
  toast,
  esc,
  modal,
  closeModal,
  refreshTickets,
  refreshAccount,
  events
}) {
  const date = d => new Intl.DateTimeFormat('ru-RU', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Almaty'
  }).format(new Date(d));
  const states = {
    PENDING: 'На рассмотрении',
    APPROVED: 'Одобрена',
    REJECTED: 'Отклонена'
  };
  function askRefund(code) {
    if (!getState().user) {
      toast('Войди в аккаунт, чтобы оформить заявку', true);
      return;
    }
    modal(`<div class="modal-header"><p class="modal-kicker">LOUD! / БИЛЕТЫ</p><h2 id="modalTitle">ЗАЯВКА НА ВОЗВРАТ</h2>` +
      `<p>Укажи причину. Решение появится в личном кабинете, а также придёт на почту при подключённой рассылке.</p>` +
      `</div>` +
      `<form id="refundsRefundForm" class="booking-form">` +
      `<label>Причина обращения<textarea required minlength="5" maxlength="500" name="reason" rows="4" placeholder="Опишите причину возврата">` +
      `</textarea>` +
      `</label>` +
      `<button class="lime-button" type="submit">Отправить заявку →</button>` +
      `</form>`);
    document.getElementById('refundsRefundForm').onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.currentTarget.querySelector('button');
      btn.disabled = true;
      try {
        await api(`/refunds/tickets/${encodeURIComponent(code)}/refund`,
          {
            method: 'POST',
            body: JSON.stringify({ reason: new FormData(e.currentTarget).get('reason') })
          });
        closeModal();
        toast('Заявка на возврат отправлена');
        void refreshTickets();
        void refreshAccount();
      }
      catch (error) {
        toast(error.message, true);
        btn.disabled = false;
      }
    };
  }
  async function renderRefundHistory() {
    const host = document.getElementById('refundsRefundHistory');
    if (!host || !getState().user) {
      return;
    }
    host.innerHTML = '<p class="refunds-hint">Загружаем обращения…</p>';
    try {
      const [rows, cancellations] = await Promise.all([api('/refunds/me/refunds'), api('/refunds/me/cancellation-refunds')]);
      host.innerHTML = (rows.length || cancellations.length) ? rows.map(r => `<article class="refunds-list-item"><div><strong>${esc(r.ticket.booking.event.title)}</strong><small>№ ${Number(r.id)} · ${esc(date(r.createdAt))}</small>` +
        `<small>${esc(r.reason)}</small>${r.decisionNote ? `<small>${esc(r.decisionNote)}</small>` : ''}${r.ticket.booking.event.status === 'CANCELLED' ? '<small>Мероприятие отменено. Уточните порядок возврата в поддержке.</small>' : ''}</div>` +
        `<span class="refunds-status ${r.status.toLowerCase()}">${states[r.status] || r.status}</span>` +
        `</article>`).join('') + cancellations.map(r => `<article class="refunds-list-item">` +
          `<div>` +
          `<strong>${esc(r.event.title)}</strong>` +
          `<small>Билет: ${esc(r.ticket.code)} · ${esc(date(r.createdAt))}</small>` +
          `<small>К возврату: ${Number(r.amount).toLocaleString('ru-RU')} ₸</small>` +
          `</div>` +
          `<span class="refunds-status ${r.status === 'PROCESSED' ? 'approved' : 'pending'}">${r.status === 'PROCESSED' ? 'Возврат подтверждён' : 'Требует обработки'}</span>` +
          `</article>`).join('') : '<p class="refunds-hint">Заявок пока нет.</p>';
    }
    catch (error) {
      host.innerHTML = `<p>${esc(error.message)}</p>`;
    }
  }
  function attachAccount() {
    const parent = document.getElementById('accountContent');
    if (!parent || !getState().user) {
      return;
    }
    const p = document.createElement('section');
    p.className = 'fans-account-panel refunds-my-refunds';
    p.innerHTML = '<h3>Мои обращения</h3><div id="refundsRefundHistory"></div>';
    parent.append(p);
    void renderRefundHistory();
  }
  function refundActions(ticket) {
    if (!getState().user || ticket.status !== 'VALID' || ticket.usedAt || new Date(ticket.booking.event.eventDate) <= new Date()) {
      return '';
    }
    return `<button class="outline-button" type="button" data-ticket-refund="${esc(ticket.code)}">Запросить возврат</button>`;
  }
  async function renderAdmin() {
    if (getState().user?.role !== 'ADMIN') {
      return;
    }
    const host = document.getElementById('refundsAdmin');
    if (!host) {
      return;
    }
    const current = getState().user.id;
    host.innerHTML = '<div class="panel"><p>Загружаем заявки и объявления…</p></div>';
    try {
      const [refunds, announcements] = await Promise.all([api('/refunds/admin/refunds'), api('/refunds/admin/announcements')]);
      if (getState().user?.id !== current) {
        return;
      }
      const options = events().map(e => `<option value="${Number(e.id)}">${esc(e.title)}</option>`).join('');
      host.innerHTML = `
   <div class="refunds-admin-grid">
    <section class="panel"><p class="section-kicker">СООБЩЕНИЯ ПОСЕТИТЕЛЯМ</p>` +
        `<h2>ОБЪЯВЛЕНИЯ</h2>
      <form id="refundsAnnouncementForm" class="booking-form refunds-form"><label>Концерт<select name="eventId" required>${options}</select>` +
        `</label><label>Тип сообщения<select name="type"><option value="INFO">Общая информация</option>` +
        `<option value="TIME_CHANGE">Изменение времени</option>` +
        `<option value="ENTRY">Вход на площадку</option>` +
        `<option value="OTHER">Другое</option>` +
        `</select>` +
        `</label>` +
        `<label>Заголовок<input type="text" required name="title" minlength="5" maxlength="150" placeholder="Важная информация о концерте">` +
        `</label>` +
        `<label>Текст<textarea name="message" minlength="5" maxlength="1500" required rows="4" placeholder="Сообщение посетителям">` +
        `</textarea>` +
        `</label>` +
        `<button type="submit" class="lime-button">Опубликовать и отправить →</button>` +
        `</form>
      <div class="refunds-history"><h3>Опубликованные сообщения</h3>${announcements.length ? announcements.slice(0, 8).map(a => `<div class="refunds-list-item"><div><strong>${esc(a.title)}</strong><small>${esc(a.event.title)} · ${esc(date(a.createdAt))}</small><small>${esc(a.message)}</small></div><span class="refunds-hint">Email: ${a.emailsSent} / ${a.emailsSent + a.emailsFailed}</span></div>`).join('') : '<p class="refunds-hint">Объявлений пока нет.</p>'}</div>
    </section>
    <section class="panel">` +
        `<p class="section-kicker">ОБРАЩЕНИЯ ПОКУПАТЕЛЕЙ</p><h2>ВОЗВРАТЫ</h2><div class="refunds-refunds-list">${refunds.length ? refunds.map(r => `<div class="refunds-list-item">` +
          `<div>` +
          `<strong>${esc(r.ticket.booking.event.title)}</strong>` +
          `<small>${esc(r.requester.name)} · ${esc(r.requester.email)}</small>` +
          `<small>${esc(r.ticket.code)} · ${esc(r.ticket.booking.zoneName)}</small>` +
          `<small>${esc(r.reason)}</small>` +
          `<small>${esc(date(r.createdAt))}</small>` +
          `</div>` +
          `<div class="refunds-refund-actions">` +
          `<span class="refunds-status ${r.status.toLowerCase()}">${states[r.status] || r.status}</span>${r.status === 'PENDING' && r.ticket.booking.event.status !== 'CANCELLED' ? `<button class="outline-button" type="button" data-refund-decision="${r.id}" data-decision="APPROVED">Одобрить</button><button class="outline-button" type="button" data-refund-decision="${r.id}" data-decision="REJECTED">Отклонить</button>` : ''}</div>` +
          `</div>`).join('') : '<p class="refunds-hint">Новых обращений нет.</p>'}</div>` +
        `</section>
   </div>
   `;
      document.getElementById('refundsAnnouncementForm').onsubmit = async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const btn = form.querySelector('button[type=submit]');
        const f = new FormData(form);
        if (!confirm('Отправить объявление владельцам билетов?')) {
          return;
        }
        btn.disabled = true;
        btn.textContent = 'Отправляем…';
        try {
          const id = Number(f.get('eventId'));
          const out = await api(`/refunds/admin/events/${id}/announcements`,
            {
              method: 'POST',
              body: JSON.stringify({
                title: f.get('title'),
                message: f.get('message'),
                type: f.get('type')
              })
            });
          toast(`Объявление опубликовано · писем ${out.emailsSent}${out.emailsFailed ? `, ошибок ${out.emailsFailed}` : ''}`);
          await renderAdmin();
        }
        catch (err) {
          toast(err.message, true);
          btn.disabled = false;
          btn.textContent = 'Опубликовать и отправить →';
        }
      };
      host.querySelectorAll('[data-refund-decision]').forEach(button => button.onclick = async () => {
        const id = Number(button.dataset.refundDecision);
        const decision = button.dataset.decision;
        const note = decision === 'REJECTED' ? prompt('Причина отклонения (необязательно):') : '';
        if (note === null) {
          return;
        }
        if (!confirm(`${decision === 'APPROVED' ? 'Одобрить возврат и аннулировать билет' : 'Отклонить заявку'} №${id}?`)) {
          return;
        }
        button.disabled = true;
        try {
          const output = await api(`/refunds/admin/refunds/${id}/decision`, { method: 'POST', body: JSON.stringify({ decision, note }) });
          toast(`Решение сохранено${output.emailSent ? ', письмо отправлено' : ''}`);
          await renderAdmin();
        }
        catch (e) {
          toast(e.message, true);
          button.disabled = false;
        }
      });
    }
    catch (e) {
      host.innerHTML = `<div class="panel"><p>${esc(e.message)}</p></div>`;
    }
  }
  async function showAnnouncements(eventId) {
    const host = document.getElementById('refundsEventAnnouncements');
    if (!host) {
      return;
    }
    host.replaceChildren();
    try {
      const notes = await api(`/refunds/events/${Number(eventId)}/announcements`);
      if (!notes.length) {
        return;
      }
      host.innerHTML = `<h3>СООБЩЕНИЯ ОРГАНИЗАТОРА</h3>${notes.slice(0, 4).map(n => `<article class="refunds-public-note"><small>${esc(date(n.createdAt))}</small><strong>${esc(n.title)}</strong><p>${esc(n.message)}</p></article>`).join('')}`;
    }
    catch { }
  }
  return {
    askRefund,
    refundActions,
    renderAdmin,
    attachAccount,
    showAnnouncements
  };
}
