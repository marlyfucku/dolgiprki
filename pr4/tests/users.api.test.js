const request = require('supertest');
const app = require('../src/app');
const { User } = require('../src/models');
const { createUser, createProduct, createOrderWithItems } = require('./helpers');

describe('Users API', () => {
  test('POST /api/users по умолчанию присваивает роль customer', async () => {
    const res = await request(app)
      .post('/api/users')
      .send({ name: 'Ivan Petrov', email: 'ivan@example.com' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe('customer');
  });

  test('POST /api/users сохраняет явно заданную роль admin', async () => {
    const res = await request(app)
      .post('/api/users')
      .send({ name: 'Admin User', email: 'admin@example.com', role: 'admin' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe('admin');
  });

  test('GET /api/users/:id возвращает пользователя с заказами и позициями', async () => {
    const user = await createUser();
    const p1 = await createProduct();
    const p2 = await createProduct();
    const order = await createOrderWithItems(user, [
      { product: p1, quantity: 1 },
      { product: p2, quantity: 2 },
    ]);

    const res = await request(app).get(`/api/users/${user.id}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(user.id);
    expect(res.body.data.orders).toHaveLength(1);
    expect(res.body.data.orders[0].id).toBe(order.id);
    expect(res.body.data.orders[0].items).toHaveLength(2);
  });

  test('GET /api/users/:id возвращает 404 для несуществующего id', async () => {
    const res = await request(app).get('/api/users/99999');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('DELETE /api/users/:id возвращает 204 и реально удаляет запись', async () => {
    const user = await createUser();

    const res = await request(app).delete(`/api/users/${user.id}`);

    expect(res.status).toBe(204);
    expect(await User.findByPk(user.id)).toBeNull();
  });
});
