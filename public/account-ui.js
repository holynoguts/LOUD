export const accountSkeleton = user => `
  <div class="account-hero">
    <div class="account-avatar">${user.name.trim().slice(0, 1).toUpperCase()}</div>
    <div>` +
  `<span class="section-kicker">${user.role === 'ADMIN' ? 'ОРГАНИЗАТОР' : 'УЧАСТНИК LOUD!'}</span><h2>${escapeHtml(user.name)}</h2>` +
  `<p>${escapeHtml(user.email)}</p></div>
  </div>
  <div class="account-actions"><button id="accountOrders" class="lime-button">Мои билеты ↗</button>${user.role === 'ADMIN' ? '<button id="accountAdmin" class="outline-button">Панель организатора ↗</button>' : ''}<button id="accountLogout" class="outline-button">Выйти</button>` +
  `</div>
  <div class="panel account-profile"><h3>Личные данные</h3><form id="accountProfileForm"><label>Имя и фамилия<input name="name" minlength="2" maxlength="120" required value="${escapeHtml(user.name)}">` +
  `</label>` +
  `<button type="submit" class="dark-button">Сохранить</button>` +
  `</form>` +
  `</div>
`;
const escapeHtml = s => String(s || '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));
export function extractTicketCode(value) {
  const match = String(value || '').trim().toUpperCase().match(/LD-[0-9A-F]{30}/);
  return match?.[0] || null;
}
