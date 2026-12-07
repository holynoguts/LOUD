import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { supportBotIntent, supportBotReply } from '../src/services/support-bot.service.js';

const client = readFileSync(new URL('../public/support-chat.js', import.meta.url), 'utf8');
const routes = readFileSync(new URL('../src/routes/support.routes.js', import.meta.url), 'utf8');

test('Помощник отвечает по билетам',
  () => {
    assert.equal(supportBotIntent('Где мой QR-билет?'), 'ticket');
    assert.match(supportBotReply('Где мой QR-билет?'), /Мои билеты/);
  });

test('Помощник различает перенос и отмену',
  () => {
    assert.equal(supportBotIntent('Концерт перенесли'), 'date');
    assert.equal(supportBotIntent('Как вернуть билет?'), 'refund');
  });

test('Запрос специалиста обрабатывается отдельно',
  () => {
    assert.equal(supportBotIntent('Хочу связаться со специалистом'), 'human');
    assert.match(supportBotReply('Позовите оператора'), /специалист/);
  });

test('При неизвестном вопросе помощник не придумывает ответ',
  () => {
    assert.equal(supportBotIntent('Странный вопрос без ключевых слов'), 'general');
    assert.match(supportBotReply('Странный вопрос без ключевых слов'), /Позвать специалиста/);
  });

test('Казахский и английский ответы сохранены для писем и будущих сценариев',
  () => {
    assert.match(supportBotReply('ticket', 'TICKET', 'en'), /tickets/i);
    assert.match(supportBotReply('ticket', 'TICKET', 'kk'), /Билеттер/);
  });

test('Страница поддержки содержит список чатов, отправку и закрытие обращения',
  () => {
    assert.match(client, /cs-dialog-list/);
    assert.match(client, /cs-composer/);
    assert.match(client, /data-cs-resolve/);
    assert.match(client, /data-cs-escalate/);
  });

test('Закрытие обращения защищено авторизацией и проверкой владельца',
  () => {
    assert.match(routes, /router\.use\(requireAuth\)/);
    assert.match(routes, /router\.patch\('\/requests\/:id\/resolve'/);
    assert.match(routes, /assertSupportAccess\(request, req\.user\)/);
  });

test('После подключения оператора автоответы больше не добавляются',
  () => {
    assert.match(routes, /request\.status === 'OPEN' && count < 98/);
    assert.match(routes, /status: req\.user\.role === 'ADMIN' \|\| needsHuman \|\| request\.status === 'IN_PROGRESS'/);
  });
