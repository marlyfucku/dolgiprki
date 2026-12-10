const request = require('supertest');
const app = require('../src/app');
const { Product } = require('../src/models');
const { createCategory, createProduct } = require('./helpers');

describe('Products API', () => {
  test('GET /api/products?active=false возвращает только неактивные товары', async () => {
    const category = await createCategory();
    await createProduct({ categoryId: category.id, active: true });
    const hidden = await createProduct({ categoryId: category.id, active: false });

    const res = await request(app).get('/api/products?active=false');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].id).toBe(hidden.id);
    expect(res.body.data[0].active).toBe(false);
  });

  test('GET /api/products?category=slug возвращает только товары указанной категории', async () => {
    const phones = await createCategory({ name: 'Phones', slug: 'phones' });
    const books = await createCategory({ name: 'Books', slug: 'books' });
    await createProduct({ categoryId: phones.id });
    await createProduct({ categoryId: phones.id });
    await createProduct({ categoryId: books.id });

    const res = await request(app).get('/api/products?category=phones');

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    for (const product of res.body.data) {
      expect(product.category).toBeDefined();
      expect(product.category.slug).toBe('phones');
    }
  });

  test('GET /api/products/:id возвращает товар с вложенной категорией', async () => {
    const category = await createCategory({ name: 'Gadgets', slug: 'gadgets' });
    const product = await createProduct({ categoryId: category.id });

    const res = await request(app).get(`/api/products/${product.id}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.category.name).toBe('Gadgets');
  });

  test('GET /api/products/:id возвращает 404 для несуществующего id', async () => {
    const res = await request(app).get('/api/products/99999');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/products возвращает 409 при дубликате SKU', async () => {
    const category = await createCategory();
    await createProduct({ categoryId: category.id, sku: 'DUP-1' });

    const res = await request(app).post('/api/products').send({
      name: 'Another product',
      sku: 'DUP-1',
      price: 5,
      stock: 1,
      categoryId: category.id,
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(await Product.count()).toBe(1);
  });
});
