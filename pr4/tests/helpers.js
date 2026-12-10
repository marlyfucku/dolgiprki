// Модуль-помощник для наполнения БД тестовыми данными (через Sequelize).
const { User, Category, Product, Order, OrderItem } = require('../src/models');

let counter = 0;
const uid = () => ++counter;

async function createUser(overrides = {}) {
  const n = uid();
  return User.create({
    name: `User ${n}`,
    email: `user${n}@example.com`,
    ...overrides,
  });
}

async function createCategory(overrides = {}) {
  const n = uid();
  return Category.create({
    name: `Category ${n}`,
    slug: `category-${n}`,
    ...overrides,
  });
}

async function createProduct(overrides = {}) {
  const n = uid();
  const categoryId = overrides.categoryId || (await createCategory()).id;
  return Product.create({
    name: `Product ${n}`,
    sku: `SKU-${n}`,
    price: 10.0,
    stock: 10,
    categoryId,
    ...overrides,
  });
}

// Создаёт заказ с позициями напрямую через модели (минуя API).
// items: [{ product, quantity }]
async function createOrderWithItems(user, items) {
  let total = 0;
  const order = await Order.create({ userId: user.id, status: 'pending', totalAmount: 0 });
  for (const { product, quantity } of items) {
    await OrderItem.create({
      orderId: order.id,
      productId: product.id,
      quantity,
      unitPrice: product.price,
    });
    total += Number(product.price) * quantity;
  }
  order.totalAmount = total.toFixed(2);
  await order.save();
  return order;
}

module.exports = { createUser, createCategory, createProduct, createOrderWithItems };
