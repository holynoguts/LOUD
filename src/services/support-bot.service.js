const replies = {
  ru: {
    ticket: 'Ваши билеты находятся в разделе «Мои билеты». Откройте нужный заказ — там будет QR-код для входа.\n\nЕсли билет не отображается, напишите номер заказа. Я передам вопрос специалисту.',
    refund: 'Если концерт отменён, информация появится в карточке события и письме от LOUD!.\n\nПо вопросам возврата укажите название концерта и номер заказа. Сотрудник поддержки проверит обращение.',
    date: 'Точная дата указана на странице концерта и в разделе «Мои билеты».\n\nПри переносе концерта билет сохраняет силу, если организатор не сообщил об изменении условий. Если даты не совпадают, напишите название концерта.',
    account: 'Попробуйте проверить email и повторно войти в аккаунт.\n\nЕсли не получается, опишите текст ошибки. Пароли, CVC и полный номер карты отправлять не нужно.',
    payment: 'Посмотреть результат оформления можно в разделе «Мои билеты».\n\nЕсли заказ не появился, укажите название мероприятия и примерно когда вы его оформляли.',
    delivery: 'Билет доступен в аккаунте после оформления. Отдельная доставка не требуется.\n\nЕсли письма нет, проверьте папку «Спам» или откройте «Мои билеты».',
    human: 'Передаю разговор специалисту LOUD!. Он увидит всю переписку и сможет ответить здесь.\n\nНапишите номер заказа или другие детали, если они помогут разобраться.',
    thanks: 'Пожалуйста! Если вопрос решён, нажмите «Вопрос решён». Если нужна помощь, просто напишите сюда.',
    general: 'Я помощник LOUD! и могу подсказать по билетам, оплате, переносам и аккаунту.\n\nПопробуйте описать вопрос подробнее или нажмите «Позвать специалиста», чтобы обратиться к сотруднику поддержки.',
  },
  en: {
    ticket: 'You can find your tickets in My Tickets. Open an order to see its QR code.',
    refund: 'For a refund, tell us the concert name and order number. Support will review the request.',
    date: 'The latest date is shown on the event page and ticket. Contact support if anything differs.',
    account: 'Check your email address and try signing in again. Never share your password or CVC.',
    payment: 'Check My Tickets to confirm the order. If it is missing, share the event name.',
    delivery: 'Your ticket is available in your account after checkout.',
    human: 'A support specialist can continue this conversation here. Share any useful order details.',
    thanks: 'You’re welcome. You can mark this conversation as resolved when your issue is fixed.',
    general: 'I am the LOUD! virtual assistant. I can help with tickets, payments and accounts. Ask for a specialist if your question needs more attention.',
  },
  kk: {
    ticket: 'Билеттеріңіз «Менің билеттерім» бөлімінде сақталады. Тапсырысты ашып, QR-кодты көріңіз.',
    refund: 'Қайтарым бойынша концерт атауы мен тапсырыс нөмірін жіберіңіз. Маман өтінішті қарайды.',
    date: 'Жаңартылған күн концерт бетінде және билетте көрсетіледі. Сәйкессіздік болса, қолдау қызметіне жазыңыз.',
    account: 'Email-ді тексеріп, қайта кіріп көріңіз. Құпиясөзді немесе CVC жібермеңіз.',
    payment: 'Тапсырыс нәтижесін «Менің билеттерім» бөлімінен қараңыз.',
    delivery: 'Билет рәсімделгеннен кейін аккаунтыңызда қолжетімді болады.',
    human: 'Қолдау маманы осы чатта жауап бере алады. Қажетті тапсырыс деректерін жазыңыз.',
    thanks: 'Рақмет! Мәселе шешілсе, чатты жабуға болады.',
    general: 'Мен LOUD! виртуалды көмекшісімін. Билет, төлем және аккаунт бойынша көмектесемін. Қажет болса, маманды шақырыңыз.',
  },
};

export function supportBotIntent(message, category = 'OTHER') {
  const text = String(message).toLowerCase();
  if (/оператор|специалист|человек|сотрудник|жив(ой|ого)|human|agent|маман/.test(text)) {
    return 'human';
  }
  if (/спасиб|благодар|thanks|рақмет/.test(text)) {
    return 'thanks';
  }
  if (/возврат|вернут|верни|деньги назад|отмена|отменили|refund|cancel|қайтар|тоқтат/.test(text)) {
    return 'refund';
  }
  if (/перенос|перенесли|дата|когда|date|resched|күні|ауыст/.test(text)) {
    return 'date';
  }
  if (/войти|логин|парол|аккаунт|регистрац|login|password|account|кіру|құпиясөз/.test(text)) {
    return 'account';
  }
  if (/оплат|карта|деньги|покупк|payment|card|төлем/.test(text)) {
    return 'payment';
  }
  if (/письм|почт|email|достав|delivery|жеткіз/.test(text)) {
    return 'delivery';
  }
  if (/билет|qr|заказ|ticket|order|билеті|тапсырыс/.test(text) || category === 'TICKET') {
    return 'ticket';
  }
  if (category === 'ACCOUNT') {
    return 'account';
  }
  return 'general';
}

export function supportBotReply(message, category = 'OTHER', language = 'ru') {
  const locale = replies[language] ? language : 'ru';
  return replies[locale][supportBotIntent(message, category)];
}
