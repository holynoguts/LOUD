import { ApiError } from '../utils/ApiError.js';
export function notFoundRoute(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Маршрут не найден' } });
}
export function errorHandler(error, req, res, next) {
  if (error instanceof ApiError) {
    return res.status(error.status).json({ error: { code: error.code, message: error.message } });
  }
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Некорректный JSON' } });
  }
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Слишком большое тело запроса' } });
  }
  if (error?.code === 'P2003') {
    return res.status(409).json({
      error: { code: 'FOREIGN_KEY_CONFLICT', message: 'Операция нарушает связи базы данных' }
    });
  }
  if (error?.code === 'P2025') {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Запись не найдена' } });
  }
  if (error?.code === 'P2002' || error?.code === 'P2034') {
    return res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'Конфликт данных или одновременных запросов. Повторите операцию.'
      }
    });
  }
  if (['P1000', 'P1001', 'P1002', 'P1003', 'P1017'].includes(error?.code)) {
    console.error('Ошибка PostgreSQL:', error);
    return res.status(503).json({
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Нет соединения с PostgreSQL. Проверьте DATABASE_URL в .env и работу службы PostgreSQL.'
      }
    });
  }
  if (['P2021', 'P2022'].includes(error?.code)) {
    console.error('Структура PostgreSQL устарела:', error);
    return res.status(503).json({
      error: {
        code: 'DATABASE_SCHEMA_OUTDATED',
        message: 'Структура базы не соответствует Prisma-схеме LOUD!. Сделайте резервную копию loud_db, проверьте Prisma-схему и примените только недостающие безопасные миграции. При предупреждении о потере данных остановитесь.'
      }
    });
  }
  const requestId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  console.error(`[LOUD ${requestId}] ${req.method} ${req.originalUrl}:`, error);
  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      requestId,
      message: 'Ошибка при обработке запроса. Код ошибки доступен в журнале сервера.'
    }
  });
}
