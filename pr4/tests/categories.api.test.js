const request = require('supertest');
const app = require('../src/app');
const { Category } = require('../src/models');
const { createCategory, createProduct } = require('./helpers');

describe('Categories API', () => {
  test('POST /api/categories создаёт категорию и возвращает 201 с data', async () => {
    const res = await request(app)
      .post('/api/categories')
      .send({ name: 'Electronics', slug: 'electronics' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.slug).toBe('electronics');
  });

  test('POST /api/categories возвращает 409 при дубликате slug с другим именем', async () => {
    await createCategory({ name: 'Books', slug: 'books' });

    const res = await request(app)
      .post('/api/categories')
      .send({ name: 'Other Books', slug: 'books' });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test('DELETE /api/categories/:id возвращает 404 для несуществующего id', async () => {
    const res = await request(app).delete('/api/categories/99999');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('DELETE /api/categories/:id возвращает 409, если в категории есть товары', async () => {
    const category = await createCategory();
    await createProduct({ categoryId: category.id });

    const res = await request(app).delete(`/api/categories/${category.id}`);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toMatch(/product/i);
    expect(await Category.findByPk(category.id)).not.toBeNull();
  });
});
