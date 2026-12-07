import { buildSupportRequest } from './support-form.js';

const TOPICS = [
  {
    label: 'Где мой билет?',
    category: 'TICKET',
    message: 'Где посмотреть купленный билет и QR-код?'
  },
  {
    label: 'Возврат билета',
    category: 'ORDER',
    message: 'Как подать запрос на возврат билета?'
  },
  {
    label: 'Перенос концерта',
    category: 'TICKET',
    message: 'Что делать, если концерт перенесли на другую дату?'
  },
  {
    label: 'Проблема со входом',
    category: 'ACCOUNT',
    message: 'Не получается войти в аккаунт. Как восстановить доступ?'
  },
];

const CATEGORIES = {
  TICKET: 'Билеты',
  ORDER: 'Заказы',
  ACCOUNT: 'Аккаунт',
  OTHER: 'Другое',
};

const STATUSES = {
  OPEN: 'Открыт',
  IN_PROGRESS: 'Специалист подключается',
  RESOLVED: 'Решён',
};

export function makeSupportUI({ api, getUser, toast, esc, openScreen }) {
  let selectedUser = null;
  let selectedAdmin = null;
  let adminFilter = 'ACTIVE';
  let newChat = false;
  let pollHandle = null;
  let polling = false;

  const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Almaty'
  });

  const timeFormatter = new Intl.DateTimeFormat('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Almaty'
  });

  const dateTime = value => dateTimeFormatter.format(new Date(value));
  const time = value => timeFormatter.format(new Date(value));

  function statusBadge(status) {
    return `<span class="cs-status cs-status-${esc(String(status).toLowerCase())}">${esc(STATUSES[status] || status)}</span>`;
  }

  function topicButtons() {
    return `<div class="cs-topics">${TOPICS.map((topic, index) =>
      `<button type="button" class="cs-topic" data-cs-topic="${index}">${esc(topic.label)}</button>`
    ).join('')}</div>`;
  }

  function chatRow(chat, admin = false) {
    const selectedId = admin ? selectedAdmin : selectedUser;
    const active = Number(chat.id) === selectedId ? 'is-active' : '';
    const name = admin ? chat.user?.name || chat.user?.email || 'Покупатель' : chat.subject;
    const category = admin ? chat.subject : CATEGORIES[chat.category] || 'Вопрос';
    const avatar = admin ? '●' : 'L!';
    const messageCount = Number(chat._count?.messages || 0);

    return `
      <button type="button" class="cs-dialog ${active}"
        data-cs-chat="${Number(chat.id)}" aria-label="Открыть чат ${Number(chat.id)}">
        <span class="cs-dialog-avatar">${avatar}</span>
        <span class="cs-dialog-info">
          <strong>${esc(name)}</strong>
          <small>${esc(category)} · ${esc(dateTime(chat.updatedAt))}</small>
        </span>
        <span class="cs-dialog-count">${messageCount}</span>
      </button>
    `;
  }

  function conversationHeader(chat, admin = false) {
    const avatar = admin ? '●' : 'L!';
    const name = admin ? esc(chat.user?.name || 'Покупатель') : 'Поддержка LOUD!';

    return `
      <div class="cs-chat-head">
        <span class="cs-assistant-avatar">${avatar}</span>
        <div class="cs-head-info">
          <strong>${name}</strong>
          <small>Чат №${Number(chat.id)} · ${esc(chat.subject)}</small>
        </div>
        ${statusBadge(chat.status)}
      </div>
    `;
  }

  function messageBody(body) {
    const text = String(body || '');
    const request = /^Имя:\s*(.+)\nНомер билета:\s*(.+)\n\nВопрос:\s*([\s\S]+)$/i.exec(text);

    if (!request) {
      return `<p>${esc(text)}</p>`;
    }

    return `
      <p>${esc(request[3].trim())}</p>
      <details class="cs-request-details">
        <summary>Данные обращения</summary>
        <small>Имя: ${esc(request[1])}</small>
        <small>Билет: ${esc(request[2])}</small>
      </details>
    `;
  }

  function messageHTML(message, adminView = false) {
    const isAdmin = message.sender?.role === 'ADMIN';
    const isOwnMessage = !message.isBot && (adminView ? isAdmin : !isAdmin);
    const senderName = message.isBot
      ? 'Помощник LOUD!'
      : isAdmin ? 'Специалист LOUD!' : adminView ? 'Покупатель' : 'Вы';
    const avatar = message.isBot ? 'L!' : isAdmin ? '●' : 'П';
    const avatarMarkup = isOwnMessage ? '' : `<span class="cs-mini-avatar">${avatar}</span>`;
    const messageClass = message.isBot ? 'is-bot' : '';

    return `
      <div class="cs-message-row ${isOwnMessage ? 'is-own' : ''}">
        ${avatarMarkup}
        <article class="cs-bubble ${messageClass}">
          <div class="cs-bubble-top">
            <strong>${senderName}</strong>
            <time datetime="${esc(message.createdAt)}">${esc(time(message.createdAt))}</time>
          </div>
          ${messageBody(message.body)}
        </article>
      </div>
    `;
  }

  function chatTools() {
    return `
      <div class="cs-chat-tools">
        <button type="button" class="cs-tool-button" data-cs-escalate>
          <span class="cs-tool-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 13v-1a8 8 0 0 1 16 0v1"/>
              <rect x="2.5" y="12" width="4" height="7" rx="1.5"/>
              <rect x="17.5" y="12" width="4" height="7" rx="1.5"/>
              <path d="M19.5 19a4 4 0 0 1-4 3H12"/>
            </svg>
          </span>
          <span>Позвать специалиста</span>
        </button>
        <button type="button" class="cs-tool-button is-success" data-cs-resolve>
          <span class="cs-tool-icon" aria-hidden="true">✓</span>
          <span>Вопрос решён</span>
        </button>
      </div>
    `;
  }

  function chatComposer(adminView) {
    const formId = adminView ? 'csAdminReply' : 'csUserReply';
    const fieldId = adminView ? 'csAdminText' : 'csUserText';

    return `
      <form class="cs-composer" id="${formId}">
        <label class="cs-sr-only" for="${fieldId}">Новое сообщение</label>
        <textarea id="${fieldId}" name="message" rows="1" minlength="2" maxlength="2000"
          required placeholder="Напишите сообщение…"></textarea>
        <button type="submit" class="cs-send" aria-label="Отправить сообщение" title="Отправить (Enter)">
          <span aria-hidden="true">➤</span>
        </button>
      </form>
      <small class="cs-composer-note">Enter — отправить · Shift + Enter — новая строка</small>
    `;
  }

  function adminStatusControls(chat) {
    const options = Object.entries(STATUSES).map(([value, label]) => `
      <option value="${value}" ${chat.status === value ? 'selected' : ''}>${esc(label)}</option>
    `).join('');

    return `
      <div class="cs-admin-controls">
        <label>Статус
          <select id="csChatStatus">${options}</select>
        </label>
        <button class="outline-button" id="csSaveStatus" type="button">Сохранить</button>
      </div>
    `;
  }

  function conversation(chat, adminView = false) {
    const messages = chat.messages.map(message => messageHTML(message, adminView)).join('');
    const closed = chat.status === 'RESOLVED';
    const bottom = closed
      ? '<div class="cs-closed">Диалог завершён. Если возникнет новый вопрос, создайте другой чат.</div>'
      : `<div class="cs-chat-bottom">
          ${adminView ? '' : chatTools()}
          ${chatComposer(adminView)}
        </div>`;

    return `
      <div class="cs-chat" data-thread-id="${Number(chat.id)}"
        data-last-id="${Number(chat.messages.at(-1)?.id || 0)}" data-status="${esc(chat.status)}">
        ${conversationHeader(chat, adminView)}
        <div class="cs-messages" role="log" aria-live="polite" aria-label="Сообщения чата">
          <div class="cs-day-label">Начало диалога · ${esc(dateTime(chat.createdAt))}</div>
          ${messages}
        </div>
        ${bottom}
        ${adminView ? adminStatusControls(chat) : ''}
      </div>
    `;
  }

  function createForm(user) {
    const categories = Object.entries(CATEGORIES).map(([value, label]) => `
      <option value="${value}">${esc(label)}</option>
    `).join('');

    return `
      <div class="cs-welcome">
        <div class="cs-assistant-avatar cs-welcome-avatar">L!</div>
        <h2>Привет! Чем помочь?</h2>
        <p>Я виртуальный помощник LOUD!. Отвечаю на частые вопросы о билетах и заказах. Если понадобится, к этому чату подключится специалист.</p>
        ${topicButtons()}
        <form id="csNewChat" class="cs-new-form">
          <label>Ваше имя
            <input name="customerName" value="${esc(user.name || '')}" minlength="2"
              maxlength="120" required autocomplete="name">
          </label>
          <label>Тема обращения
            <select name="category">${categories}</select>
          </label>
          <label>Номер билета <span class="cs-optional">(если есть)</span>
            <input name="ticketNumber" maxlength="48" placeholder="Например, LD-123">
          </label>
          <label>Сообщение
            <textarea name="question" minlength="10" maxlength="1600" required
              rows="3" placeholder="Расскажите, что произошло…"></textarea>
          </label>
          <button type="submit" class="lime-button cs-create-submit">Начать диалог →</button>
        </form>
      </div>
    `;
  }

  function bindEnter(form) {
    const textarea = form?.querySelector('textarea[name="message"]');
    if (!textarea) {
      return;
    }
    textarea.addEventListener('keydown',
      event => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
          event.preventDefault();
          form.requestSubmit();
        }
      });
  }

  function scrollToLatest(root) {
    const pane = root.querySelector('.cs-messages');
    if (pane) {
      pane.scrollTop = pane.scrollHeight;
    }
  }

  async function sendMessage(id, message, admin = false) {
    await api(`/support/requests/${id}/messages`,
      {
        method: 'POST', body: JSON.stringify({ message, language: 'ru' }),
      });
    if (admin) {
      await renderAdmin();
    }
    else await renderUser();
  }

  function bindChat(root, chat, admin = false, scrollToBottom = true) {
    if (scrollToBottom) {
      scrollToLatest(root);
    }
    const form = root.querySelector(admin ? '#csAdminReply' : '#csUserReply');
    if (form) {
      bindEnter(form);
      form.addEventListener('submit',
        async event => {
          event.preventDefault();
          const message = String(new FormData(form).get('message') || '').trim();
          if (message.length < 2) {
            return;
          }
          const button = form.querySelector('[type="submit"]');
          button.disabled = true;
          try {
            await sendMessage(chat.id, message, admin);
          } catch (error) {
            toast(error.message, true);
            button.disabled = false;
          }
        });
    }

    const escalate = root.querySelector('[data-cs-escalate]');
    if (escalate) {
      escalate.onclick = async () => {
        escalate.disabled = true;
        try {
          await sendMessage(chat.id, 'Хочу связаться со специалистом поддержки.');
        }
        catch (error) {
          toast(error.message, true);
          escalate.disabled = false;
        }
      };
    }

    const resolve = root.querySelector('[data-cs-resolve]');
    if (resolve) {
      resolve.onclick = async () => {
        resolve.disabled = true;
        try {
          await api(`/support/requests/${chat.id}/resolve`, { method: 'PATCH' });
          selectedUser = null;
          toast('Вопрос отмечен как решённый');
          await renderUser();
        } catch (error) {
          toast(error.message, true);
          resolve.disabled = false;
        }
      };
    }

    const save = root.querySelector('#csSaveStatus');
    if (save) {
      save.onclick = async () => {
        save.disabled = true;
        try {
          await api(`/support/admin/requests/${chat.id}/status`,
            {
              method: 'PATCH',
              body: JSON.stringify({ status: root.querySelector('#csChatStatus').value }),
            });
          toast('Статус сохранён');
          await renderAdmin();
        } catch (error) {
          toast(error.message, true);
          save.disabled = false;
        }
      };
    }
  }

  async function openThread(id, adminView = false) {
    if (adminView) {
      selectedAdmin = id;
    } else {
      selectedUser = id;
      newChat = false;
    }

    const conversationId = adminView ? 'csAdminConversation' : 'csUserConversation';
    const supportScreen = adminView ? 'supportAdminSupport' : 'supportSupport';
    const host = document.getElementById(conversationId);
    if (!host) {
      return;
    }

    host.innerHTML = '<div class="cs-load">Открываем переписку…</div>';

    try {
      const chat = await api(`/support/requests/${id}`);
      const stillSelected = (adminView ? selectedAdmin : selectedUser) === id;
      if (!stillSelected || !document.getElementById(conversationId)) {
        return;
      }

      host.innerHTML = conversation(chat, adminView);
      bindChat(host, chat, adminView);

      document.querySelectorAll(`#${supportScreen} .cs-dialog`).forEach(button => {
        const isActive = Number(button.dataset.csChat) === id;
        button.classList.toggle('is-active', isActive);
      });
    } catch (error) {
      host.innerHTML = `<div class="cs-load">${esc(error.message)}</div>`;
    }
  }

  async function openUserThread(id) {
    return openThread(id);
  }

  async function openAdminThread(id) {
    return openThread(id, true);
  }

  function bindNewChat(host, user) {
    host.querySelectorAll('[data-cs-topic]').forEach(button => {
      button.onclick = () => {
        const topic = TOPICS[Number(button.dataset.csTopic)];
        const form = host.querySelector('#csNewChat');
        form.elements.category.value = topic.category;
        form.elements.question.value = topic.message;
        form.elements.question.focus();
      };
    });
    const form = host.querySelector('#csNewChat');
    form.onsubmit = async event => {
      event.preventDefault();
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        const fields = new FormData(form);
        const data = buildSupportRequest({
          name: fields.get('customerName'),
          category: fields.get('category'),
          ticketNumber: fields.get('ticketNumber'),
          question: fields.get('question'),
          language: 'ru',
        });
        const chat = await api('/support/requests', { method: 'POST', body: JSON.stringify(data) });
        selectedUser = chat.id;
        newChat = false;
        await renderUser();
      } catch (error) {
        toast(error.message, true);
        button.disabled = false;
      }
    };
  }

  async function renderUser() {
    const host = document.getElementById('supportSupport');
    if (!host) {
      return;
    }
    const user = getUser();
    if (!user) {
      host.innerHTML = `<div class="cs-login"><div class="cs-assistant-avatar">L!</div>
        <h2>Мы на связи</h2><p>Войдите в аккаунт, чтобы написать нам и вернуться к своей переписке.</p>
        <button id="csLogin" class="lime-button" type="button">Войти в аккаунт →</button></div>`;
      host.querySelector('#csLogin').onclick = () => openScreen('account');
      return;
    }
    const userId = user.id;
    host.innerHTML = '<div class="cs-load">Загружаем поддержку…</div>';
    try {
      const chats = await api('/support/me');
      if (getUser()?.id !== userId) {
        return;
      }
      if (!chats.some(chat => chat.id === selectedUser)) {
        selectedUser = chats[0]?.id || null;
      }
      if (!chats.length) {
        newChat = true;
      }
      host.innerHTML = `<div class="cs-layout">
        <aside class="cs-sidebar"><div class="cs-sidebar-head"><div><strong>Мои чаты</strong>` +
        `<small>${chats.length} активных</small></div>
          <button id="csStartNew" class="cs-new-button" type="button">+ Новый</button>` +
        `</div>
          <div class="cs-dialog-list">${chats.length ? chats.map(chat => chatRow(chat)).join('') : '<p class="cs-no-dialogs">Диалогов пока нет. Задайте первый вопрос.</p>'}</div>` +
        `</aside>
        <section class="cs-conversation" id="csUserConversation" aria-label="Чат поддержки"></section>
      </div>`;
      host.querySelector('#csStartNew').onclick = () => {
        selectedUser = null;
        newChat = true;
        const area = document.getElementById('csUserConversation');
        area.innerHTML = createForm(user);
        bindNewChat(area, user);
      };
      host.querySelectorAll('[data-cs-chat]').forEach(button => {
        button.onclick = () => {
          void openUserThread(Number(button.dataset.csChat));
        };
      });
      const area = host.querySelector('#csUserConversation');
      if (newChat || !selectedUser) {
        area.innerHTML = createForm(user);
        bindNewChat(area, user);
      } else {
        await openUserThread(selectedUser);
      }
      startPolling();
    } catch (error) {
      host.innerHTML = `<div class="cs-load">Не удалось загрузить чаты: ${esc(error.message)}
        <button type="button" class="outline-button" id="csRetry">Повторить</button></div>`;
      host.querySelector('#csRetry').onclick = renderUser;
    }
  }

  async function renderAdmin() {
    const host = document.getElementById('supportAdminSupport');
    if (!host || getUser()?.role !== 'ADMIN') {
      return;
    }
    const userId = getUser().id;
    host.innerHTML = '<div class="cs-load">Загружаем обращения…</div>';
    try {
      const allChats = await api(`/support/admin${adminFilter && adminFilter !== 'ACTIVE' ? '?status=' + encodeURIComponent(adminFilter) : ''}`);
      const chats = adminFilter === 'ACTIVE' ? allChats.filter(chat => chat.status !== 'RESOLVED') : allChats;
      if (getUser()?.id !== userId) {
        return;
      }
      if (!chats.some(chat => chat.id === selectedAdmin)) {
        selectedAdmin = chats[0]?.id || null;
      }
      host.innerHTML = `<section class="cs-admin-section"><div class="cs-admin-heading"><div><h2>Чаты поддержки</h2><p>Отвечайте покупателям в одном окне.</p>` +
        `</div>
        <label>Показать <select id="csAdminFilter">
          <option value="ACTIVE" ${adminFilter === 'ACTIVE' ? 'selected' : ''}>Активные</option>
          <option value="OPEN" ${adminFilter === 'OPEN' ? 'selected' : ''}>Новые</option>
          <option value="IN_PROGRESS" ${adminFilter === 'IN_PROGRESS' ? 'selected' : ''}>В работе</option>
          <option value="RESOLVED" ${adminFilter === 'RESOLVED' ? 'selected' : ''}>Решённые</option>
          <option value="" ${!adminFilter ? 'selected' : ''}>Все</option>
        </select>` +
        `</label></div>
        <div class="cs-layout cs-admin-layout"><aside class="cs-sidebar"><div class="cs-sidebar-head">` +
        `<strong>Диалоги</strong><span class="cs-dialog-total">${chats.length}</span></div>
          <div class="cs-dialog-list">${chats.length ? chats.map(chat => chatRow(chat, true)).join('') : '<p class="cs-no-dialogs">Нет обращений в этом разделе.</p>'}</div>` +
        `</aside>
          <div class="cs-conversation" id="csAdminConversation"></div></div></section>`;
      host.querySelector('#csAdminFilter').onchange = event => {
        adminFilter = event.target.value;
        selectedAdmin = null;
        void renderAdmin();
      };
      host.querySelectorAll('[data-cs-chat]').forEach(button => {
        button.onclick = () => {
          void openAdminThread(Number(button.dataset.csChat));
        };
      });
      if (selectedAdmin) {
        await openAdminThread(selectedAdmin);
      }
      else host.querySelector('#csAdminConversation').innerHTML = '<div class="cs-empty-chat">Выберите обращение слева.</div>';
      startPolling();
    } catch (error) {
      host.innerHTML = `<div class="cs-load">Не удалось загрузить обращения: ${esc(error.message)}</div>`;
    }
  }

  async function checkUpdates() {
    if (polling || document.visibilityState !== 'visible' || !getUser()) {
      return;
    }
    const admin = getUser().role === 'ADMIN' && !!document.getElementById('csAdminConversation')?.offsetParent;
    const id = admin ? selectedAdmin : selectedUser;
    const host = document.getElementById(admin ? 'csAdminConversation' : 'csUserConversation');
    if (!host?.offsetParent) {
      return;
    }

    polling = true;
    try {
      const allChats = await api(admin
        ? `/support/admin${adminFilter && adminFilter !== 'ACTIVE' ? '?status=' + encodeURIComponent(adminFilter) : ''}`
        : '/support/me');
      const chats = admin && adminFilter === 'ACTIVE'
        ? allChats.filter(chat => chat.status !== 'RESOLVED') : allChats;
      const list = host.closest('.cs-layout')?.querySelector('.cs-dialog-list');
      const newSignature = chats.map(chat => `${chat.id}:${chat.updatedAt}`).join('|');
      if (list && list.dataset.signature !== newSignature) {
        list.dataset.signature = newSignature;
        list.innerHTML = chats.length ? chats.map(chat => chatRow(chat, admin)).join('')
          : '<p class="cs-no-dialogs">Активных диалогов нет.</p>';
        list.querySelectorAll('[data-cs-chat]').forEach(button => {
          button.onclick = () => void (admin
            ? openAdminThread(Number(button.dataset.csChat))
            : openUserThread(Number(button.dataset.csChat)));
        });
      }
      if (!id || !host.querySelector('.cs-chat')) {
        return;
      }
      const draft = host.querySelector('textarea[name="message"]');
      if (draft && (draft.value.trim() || document.activeElement === draft)) {
        return;
      }
      const chat = await api(`/support/requests/${id}`);
      const view = host.querySelector('.cs-chat');
      if (Number(view?.dataset.lastId || 0) === Number(chat.messages.at(-1)?.id || 0)
        && view?.dataset.status === chat.status) {
        return;
      }
      const messages = host.querySelector('.cs-messages');
      const wasNearBottom = !messages
        || messages.scrollHeight - messages.scrollTop - messages.clientHeight < 70;
      const previousPosition = messages?.scrollTop || 0;
      host.innerHTML = conversation(chat, admin);
      bindChat(host, chat, admin, wasNearBottom);
      if (!wasNearBottom) {
        host.querySelector('.cs-messages').scrollTop = previousPosition;
      }
    } catch {
    } finally {
      polling = false;
    }
  }

  function startPolling() {
    if (pollHandle) {
      return;
    }
    pollHandle = setInterval(checkUpdates, 12000);
  }

  function reset() {
    selectedUser = null;
    selectedAdmin = null;
    newChat = false;
    if (pollHandle) {
      clearInterval(pollHandle);
    }
    pollHandle = null;
  }

  return { renderUser, renderAdmin, reset };
}
