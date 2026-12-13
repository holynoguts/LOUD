import { jest, test, expect, describe, beforeEach } from '@jest/globals';
import request from 'supertest';

process.env.JWT_SECRET = 'practice-test-secret-with-at-least-32-characters';
process.env.ALLOWED_ORIGINS = 'https://loud.example';

const db = {
  $queryRaw: jest.fn(async () => [{ '?column?': 1 }]),
  event: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => null) },
  artist: { findMany: jest.fn(async () => []) },
  venue: { findMany: jest.fn(async () => []) },
  user: {
    findUnique: jest.fn(async () => null),
    create: jest.fn(async ({ data }) => ({ id: 5, ...data, role: 'CUSTOMER' }))
  },
  userSession: {
    create: jest.fn(async () => ({ id: 1 })),
    findUnique: jest.fn(async () => null),
    deleteMany: jest.fn(async () => ({ count: 1 }))
  }
};

jest.unstable_mockModule('../../src/config/prisma.js', () => ({ prisma: db }));
const { app } = await import('../../src/app.js');
const { createAccessToken } = await import('../../src/services/token.service.js');

describe('HTTP API: реальные маршруты и статусы',
  () => {
    beforeEach(() => jest.clearAllMocks());
    test('200: /api/health',
      async () => {
        const res = await request(app).get('/api/health');
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('ok');
      });
    test('200: список событий',
      async () => {
        const res = await request(app).get('/api/events');
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
      });
    test('200: статус пользователя без сессии',
      async () => {
        const res = await request(app).get('/api/auth/me');
        expect(res.status).toBe(200);
        expect(res.body.user).toBeNull();
      });
    test('201: регистрация нового пользователя',
      async () => {
        const res = await request(app).post('/api/auth/register').send({
          name: 'Тестовый пользователь',
          email: 'example@example.com',
          password: 'MyStrongPassword123'
        });
        expect(res.status).toBe(201);
        expect(res.body.user.email).toBe('example@example.com');
        expect(res.body.accessToken.split('.')).toHaveLength(3);
        expect(JSON.stringify(res.body)).not.toContain('passwordHash');
      });
    test('400: ошибка email при регистрации',
      async () => {
        const res = await request(app).post('/api/auth/register').send({ name: 'Тест', email: 'bad-email', password: 'Password12345' });
        expect(res.status).toBe(400);
      });
    test('400: фильтр с неизвестным полем',
      async () => {
        const res = await request(app).get('/api/events?something=abc');
        expect(res.status).toBe(400);
      });
    test('401: корзина без авторизации',
      async () => {
        const res = await request(app).post('/api/cart/checkout').send({});
        expect(res.status).toBe(401);
      });
    test('401: создать концерт без входа',
      async () => {
        const res = await request(app).post('/api/events').send({});
        expect(res.status).toBe(401);
      });
    test('403: организатор недоступен обычному пользователю',
      async () => {
        db.userSession.findUnique.mockResolvedValueOnce({
          expiresAt: new Date(Date.now() + 60000),
          user: { id: 5, name: 'User', role: 'CUSTOMER' }
        });
        const res = await request(app).get('/api/admin/dashboard').set('Authorization', `Bearer ${createAccessToken(5)}`);
        expect(res.status).toBe(403);
      });
    test('403: отклоняет чужой Origin для записи',
      async () => {
        const res = await request(app).post('/api/auth/logout').set('Origin', 'https://attacker.invalid');
        expect(res.status).toBe(403);
      });
    test('204: разрешённый CORS preflight',
      async () => {
        const res = await request(app).options('/api/events')
          .set('Origin', 'https://loud.example')
          .set('Access-Control-Request-Method', 'GET');
        expect(res.status).toBe(204);
        expect(res.headers['access-control-allow-origin']).toBe('https://loud.example');
      });
    test('200: Helmet добавляет защитные заголовки',
      async () => {
        const res = await request(app).get('/api/auth/me');
        expect(res.status).toBe(200);
        expect(res.headers['x-content-type-options']).toBe('nosniff');
      });
    test('404: неизвестный маршрут',
      async () => {
        const res = await request(app).get('/api/none-exists');
        expect(res.status).toBe(404);
      });
    test('404: неизвестный концерт',
      async () => {
        const res = await request(app).get('/api/events/777');
        expect(res.status).toBe(404);
      });
  });

describe('Безопасная загрузка афиш LOUD!', () => {
  beforeEach(() => jest.clearAllMocks());

  function signInAs(role) {
    db.userSession.findUnique.mockResolvedValueOnce({
      expiresAt: new Date(Date.now() + 60_000),
      user: { id: 5, name: 'Tester', email: 'test@example.com', role }
    });
    return `Bearer ${createAccessToken(5)}`;
  }

  test('401: гость не может загрузить афишу', async () => {
    const response = await request(app).post('/api/admin/posters').send({ dataUrl: '' });
    expect(response.status).toBe(401);
  });

  test('403: обычный пользователь не может загрузить афишу', async () => {
    const response = await request(app)
      .post('/api/admin/posters')
      .set('Authorization', signInAs('CUSTOMER'))
      .send({ dataUrl: '' });
    expect(response.status).toBe(403);
  });

  test('400: администратор не может загрузить файл GIF', async () => {
    const response = await request(app)
      .post('/api/admin/posters')
      .set('Authorization', signInAs('ADMIN'))
      .send({ dataUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAUEBA==' });
    expect(response.status).toBe(400);
  });

  test('400: сервер сверяет содержимое файла с заявленным типом', async () => {
    const response = await request(app)
      .post('/api/admin/posters')
      .set('Authorization', signInAs('ADMIN'))
      .send({ dataUrl: 'data:image/png;base64,/9j/AA==' });
    expect(response.status).toBe(400);
  });
});


describe('API магазина билетов, совместимый с LOUD!', () => {
  beforeEach(() => jest.clearAllMocks());

  test('200: GET /api/products возвращает каталог билетов', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(db.event.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ saleMode: 'PURCHASE' })
    }));
  });

  test('400: GET /api/products отклоняет неизвестные фильтры', async () => {
    const res = await request(app).get('/api/products?unknown=1');
    expect(res.status).toBe(400);
  });

  test('400: GET /api/products отклоняет несовместимые цены', async () => {
    const res = await request(app).get('/api/products?minPrice=50000&maxPrice=100');
    expect(res.status).toBe(400);
  });

  test('404: GET /api/products/:id отсутствующий товар', async () => {
    const res = await request(app).get('/api/products/9999');
    expect(res.status).toBe(404);
  });

  test('401: POST /api/products требует авторизации', async () => {
    const res = await request(app).post('/api/products').send({ name: 'Концерт' });
    expect(res.status).toBe(401);
  });

  test('403: обычный пользователь не создаёт товары', async () => {
    db.userSession.findUnique.mockResolvedValueOnce({
      expiresAt: new Date(Date.now() + 60000),
      user: { id: 5, name: 'User', role: 'CUSTOMER' }
    });
    const res = await request(app).post('/api/products')
      .set('Authorization', `Bearer ${createAccessToken(5)}`)
      .send({ name: 'Концерт' });
    expect(res.status).toBe(403);
  });

  test('401: PATCH /api/products/:id требует авторизации', async () => {
    const res = await request(app).patch('/api/products/1').send({ name: 'Новый концерт' });
    expect(res.status).toBe(401);
  });

  test('401: DELETE /api/products/:id требует авторизации', async () => {
    const res = await request(app).delete('/api/products/1');
    expect(res.status).toBe(401);
  });
});
