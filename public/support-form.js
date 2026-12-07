export function buildSupportRequest({ name, ticketNumber, question, category, language }) {
  const visitor = String(name || '').trim();
  const ticket = String(ticketNumber || '').trim();
  const text = String(question || '').trim();
  if (visitor.length < 2 || visitor.length > 120) {
    throw new Error('Укажите имя (от 2 до 120 символов).');
  }
  if (ticket.length > 48) {
    throw new Error('Номер билета слишком длинный.');
  }
  if (text.length < 10 || text.length > 1600) {
    throw new Error('Вопрос должен содержать от 10 до 1600 символов.');
  }
  return {
    subject: ticket ? `Вопрос по билету ${ticket}` : `Обращение: ${text.slice(0, 90)}`,
    category: category || 'OTHER',
    language: ['ru', 'en', 'kk'].includes(language) ? language : 'ru',
    message: `Имя: ${visitor}\nНомер билета: ${ticket || 'не указан'}\n\nВопрос: ${text}`,
  };
}
