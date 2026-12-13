# Дополнение к README: практика ПМ4

## Учебная практика ПМ4: интернет-магазин билетов

По техническому заданию «Internet Shop API» товары должны иметь каталог, изображения, корзину, оформление заказа и управление администратором. В LOUD! **товаром является электронный билет на концерт**: модель `Event` остаётся единственным источником данных, дублирующая таблица `Product` не создаётся. Это сохраняет исходные покупки и не требует опасной миграции существующей базы.

- **Магазин:** `/shop.html` — отдельный каталог билетов с поиском, городом, максимальной ценой, сортировкой и фильтром наличия.
- **Товары:** `GET /api/products`, `GET /api/products/:id`; только события с `saleMode=PURCHASE` и `status=SCHEDULED`.
- **Администратор:** `POST /api/products`, `PATCH /api/products/:id`, `DELETE /api/products/:id`, с `requireAdmin`; переиспользуют сервис концертов и его проверки. Основная визуальная панель управления — `/#organizer`.
- **Карточка товара:** `name`, `price`, `stock`, `imageUrl`, `artist`, `venue`, `eventDate`, `eventUrl`. Значение `price` передаётся строкой, чтобы не терять точность Decimal; валюта — KZT.
- **Корзина и заказы:** магазин использует ту же `localStorage`-корзину `loud-cart`, что и LOUD!. Оформление — через основную страницу `/#cart`, API `POST /api/cart/checkout`, история — `/#tickets` и `GET /api/auth/me/bookings`. Это **демонстрационная** оплата, не банковский эквайринг.
- **Изображения:** администратора проверяет `POST /api/admin/posters`: JPEG/PNG/WebP до 4 МБ, проверка сигнатуры, случайное UUID-имя; полученный `posterUrl` можно указать в `POST`/`PATCH /api/products` как `imageUrl`. Файлы необходимо хранить на постоянном диске при деплое.

### Контракт API магазина

| Метод | URL | Назначение | Доступ |
|---|---|---|---|
| GET | `/api/products` | Каталог билетов, фильтрация | Все |
| GET | `/api/products/:id` | Один товар-билет | Все |
| POST | `/api/products` | Создать товар как концерт в режиме продажи | ADMIN |
| PATCH | `/api/products/:id` | Изменить название, цену, дату, лимит, афишу | ADMIN |
| DELETE | `/api/products/:id` | Удалить товар без зависимых заказов | ADMIN |
| POST | `/api/admin/posters` | Проверить и загрузить афишу | ADMIN |
| POST | `/api/cart/checkout` | Оформить корзину | Авторизованный пользователь |
| GET | `/api/auth/me/bookings` | Свои заказы | Авторизованный пользователь |

Фильтры `GET /api/products`: `search`, `city`, `artistId`, `minPrice`, `maxPrice`, `inStock=true`, `sort=date_asc|price_asc|price_desc`. Неизвестные фильтры и неверные значения дают HTTP 400. Неверный ID или отсутствующая запись — HTTP 400/404.

Пример создания товара от имени администратора (используйте **тестовые** artistId/venueId):

```http
POST /api/products
Authorization: Bearer <ADMIN_TOKEN>
Content-Type: application/json

{
  "name": "LOUD! — тестовый концерт",
  "eventDate": "2027-08-06T15:00:00.000Z",
  "price": 12500,
  "stock": 100,
  "artistId": 1,
  "venueId": 1
}
```

Для обновления используйте `PATCH /api/products/:id`, например `{ "name": "Новое название", "price": 12900 }`. Если к мероприятию есть бронирования, удаление блокируется, чтобы сохранить целостность заказов. Для реальных изменений используйте тестовую базу и резервные копии.

Важные файлы: `src/routes/product.routes.js`, `src/controllers/product.controller.js`, `src/services/product.service.js`, `src/utils/product-catalog.js`, `public/shop.html`, `public/shop.js`, `public/shop.css`, `tests/shop-catalog.test.js`. Дополнительные инструкции и отчёт — в `надо для колледжа/docs/practice/`.

