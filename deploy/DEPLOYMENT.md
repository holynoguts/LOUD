# Развёртывание LOUD!

## Render — новая пустая база

1. Загрузите проект в свой репозиторий GitHub.
2. Render → New → Blueprint; укажите репозиторий с `render.yaml`.
3. Проверьте стоимость выбранного тарифного плана Render и PostgreSQL перед созданием ресурсов.
4. Установите `ALLOWED_ORIGINS` равным HTTPS-адресу вашего приложения (при использовании одного домена оставьте пустым).
5. Для писем добавьте SMTP-переменные из вашего `.env` в Render Dashboard.
6. Первый деплой применяет `prisma/migrations/20261126000000_initial/migration.sql` к НОВОЙ базе.
7. При необходимости (только на пустой базе) запустите `npm run db:seed`.
8. Проверьте `GET /api/health`, `GET /api/events` и страницы сайта, затем `npm run test:smoke` с `SMOKE_BASE_URL`.

**ВНИМАНИЕ**: базовую миграцию нельзя применять напрямую к уже заполненной базе LOUD!. Для существующей базы см. README — сначала резервная копия, проверка структуры, затем `prisma migrate resolve --applied`.

## Ubuntu, systemd и Nginx

- Создайте пользователя `loud` и каталог `/opt/loud` с правами на запись для `public/posters/uploads` и `.venue-cache`.
- Установите Node.js LTS, PostgreSQL и Nginx; поместите код в `/opt/loud`.
- Создайте `/opt/loud/.env`: `DATABASE_URL`, `JWT_SECRET`, `PORT`, SMTP при необходимости. Ограничьте доступ `chmod 600 /opt/loud/.env`.
- В каталоге проекта выполните `npm install`, `npx prisma generate`, при НОВОЙ базе `npx prisma migrate deploy`.
- Переместите `deploy/ubuntu/loud.service` в `/etc/systemd/system/loud.service`, выполните `sudo systemctl daemon-reload && sudo systemctl enable --now loud`.
- Настройте `deploy/ubuntu/loud.nginx.conf` в `/etc/nginx/sites-available/loud`, замените `YOUR_DOMAIN`, включите конфигурацию и проверьте `sudo nginx -t`; затем `sudo systemctl reload nginx`.
- Обязательно включите HTTPS (например, через Certbot) прежде чем открывать вход и личный кабинет для пользователей.

## Обновление и smoke-проверка

1. Создайте резервную копию PostgreSQL, а также пользовательских загрузок `public/posters/uploads`.
2. Скачайте новый коммит/релиз. Проверьте изменённые миграции.
3. `npm install && npx prisma generate`.
4. `npx prisma migrate deploy` — только при корректной истории Prisma Migrate.
5. `sudo systemctl restart loud && sudo systemctl status loud --no-pager`.
6. `curl -f https://YOUR_DOMAIN/api/health` и `SMOKE_BASE_URL=https://YOUR_DOMAIN npm run test:smoke`.
7. Проверьте вход, каталог, корзину и заказ на тестовом аккаунте.
8. При сбое откатите код, проверьте журнал `journalctl -u loud -n 100 --no-pager`, не откатывайте схему без отдельного резервного плана.
