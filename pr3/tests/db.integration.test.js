const { sequelize, User, Category, Product, Order, OrderItem } = require('../src/models');

// ---------- Фабрики тестовых данных ----------
let seq = 0;
const uid = () => ++seq;

const mkUser = (o = {}) =>
  User.create({ name: 'Test User', email: `user${uid()}@example.com`, ...o });

const mkCategory = (o = {}) => {
  const n = uid();
  return Category.create({ name: `Category ${n}`, slug: `category-${n}`, ...o });
};

const mkProduct = async (o = {}) => {
  const n = uid();
  const categoryId = o.categoryId ?? (await mkCategory()).id;
  return Product.create({
    name: `Product ${n}`,
    sku: `SKU-${n}`,
    price: 100,
    stock: 10,
    ...o,
    categoryId,
  });
};

const mkOrder = async (o = {}) => {
  const userId = o.userId ?? (await mkUser()).id;
  return Order.create({ ...o, userId });
};

const mkItem = async (o = {}) => {
  const orderId = o.orderId ?? (await mkOrder()).id;
  const productId = o.productId ?? (await mkProduct()).id;
  return OrderItem.create({ quantity: 1, unitPrice: 100, ...o, orderId, productId });
};

describe('Уровень 1. Ограничения моделей', () => {
  test('1. создаёт пользователя с валидными данными и возвращает id, роль по умолчанию customer', async () => {
    const user = await User.create({ name: 'Ivan', email: 'ivan@example.com' });
    expect(user.id).toBeDefined();
    expect(user.role).toBe('customer');
    expect(await User.count()).toBe(1);
  });

  test('2. отклоняет создание пользователя с невалидным email', async () => {
    await expect(User.create({ name: 'Ivan', email: 'not-an-email' })).rejects.toThrow(
      expect.objectContaining({ name: 'SequelizeValidationError' })
    );
    expect(await User.count()).toBe(0);
  });

  test('3. отклоняет создание пользователя с дублирующимся email', async () => {
    await User.create({ name: 'Ivan', email: 'dup@example.com' });
    await expect(User.create({ name: 'Petr', email: 'dup@example.com' })).rejects.toThrow(
      expect.objectContaining({ name: 'SequelizeUniqueConstraintError' })
    );
    expect(await User.count()).toBe(1);
  });

  describe('4. категория', () => {
    test('создаёт категорию и отклоняет дубликат по slug', async () => {
      const cat = await Category.create({ name: 'Books', slug: 'books' });
      expect(cat.id).toBeDefined();
      await expect(Category.create({ name: 'Other name', slug: 'books' })).rejects.toThrow(
        expect.objectContaining({ name: 'SequelizeUniqueConstraintError' })
      );
    });

    test('отклоняет дубликат по name независимо от slug', async () => {
      await Category.create({ name: 'Books', slug: 'books' });
      await expect(Category.create({ name: 'Books', slug: 'other-slug' })).rejects.toThrow(
        expect.objectContaining({ name: 'SequelizeUniqueConstraintError' })
      );
      expect(await Category.count()).toBe(1);
    });
  });

  test('5. отклоняет создание продукта с отрицательной ценой', async () => {
    const cat = await mkCategory();
    await expect(mkProduct({ categoryId: cat.id, price: -10 })).rejects.toThrow(
      expect.objectContaining({ name: 'SequelizeValidationError' })
    );
    expect(await Product.count()).toBe(0);
  });

  test('6. отклоняет создание продукта с отрицательным stock', async () => {
    const cat = await mkCategory();
    await expect(mkProduct({ categoryId: cat.id, stock: -5 })).rejects.toThrow(
      expect.objectContaining({ name: 'SequelizeValidationError' })
    );
    expect(await Product.count()).toBe(0);
  });

  test('7. создаёт продукт с валидной категорией и корректно связывает', async () => {
    const category = await mkCategory();
    const product = await mkProduct({ categoryId: category.id });
    expect(product.categoryId).toBe(category.id);
  });

  test('8. отклоняет создание продукта с несуществующим categoryId', async () => {
    await expect(mkProduct({ categoryId: 9999 })).rejects.toThrow(
      expect.objectContaining({ name: 'SequelizeForeignKeyConstraintError' })
    );
    expect(await Product.count()).toBe(0);
  });

  test('9. отклоняет создание OrderItem с quantity = 0', async () => {
    const order = await mkOrder();
    const product = await mkProduct();
    await expect(
      OrderItem.create({ orderId: order.id, productId: product.id, quantity: 0, unitPrice: 10 })
    ).rejects.toThrow(expect.objectContaining({ name: 'SequelizeValidationError' }));
    expect(await OrderItem.count()).toBe(0);
  });

  test('10. отклоняет создание OrderItem с несуществующим productId', async () => {
    const order = await mkOrder();
    await expect(
      OrderItem.create({ orderId: order.id, productId: 9999, quantity: 1, unitPrice: 10 })
    ).rejects.toThrow(expect.objectContaining({ name: 'SequelizeForeignKeyConstraintError' }));
    expect(await OrderItem.count()).toBe(0);
  });
});

describe('Уровень 2. Каскады (CASCADE)', () => {
  test('11. удаление пользователя каскадно удаляет его заказы', async () => {
    const user = await mkUser();
    await mkOrder({ userId: user.id });
    await mkOrder({ userId: user.id });
    expect(await Order.count({ where: { userId: user.id } })).toBe(2);

    await user.destroy();

    expect(await Order.count({ where: { userId: user.id } })).toBe(0);
  });

  test('12. удаление пользователя каскадно удаляет заказы и их позиции', async () => {
    const user = await mkUser();
    const o1 = await mkOrder({ userId: user.id });
    const o2 = await mkOrder({ userId: user.id });
    await mkItem({ orderId: o1.id });
    await mkItem({ orderId: o2.id });
    expect(await OrderItem.count()).toBe(2);

    await user.destroy();

    expect(await Order.count()).toBe(0);
    expect(await OrderItem.count()).toBe(0);
  });

  test('13. удаление заказа каскадно удаляет его позиции (проверка по конкретному заказу)', async () => {
    const user = await mkUser();
    const order = await mkOrder({ userId: user.id });
    const other = await mkOrder({ userId: user.id });
    for (let i = 0; i < 3; i++) await mkItem({ orderId: order.id });
    await mkItem({ orderId: other.id });
    expect(await OrderItem.count({ where: { orderId: order.id } })).toBe(3);

    await order.destroy();

    expect(await OrderItem.count({ where: { orderId: order.id } })).toBe(0);
    // позиции другого заказа остались
    expect(await OrderItem.count({ where: { orderId: other.id } })).toBe(1);
  });

  test('14. удаление пользователя не затрагивает товары и категории', async () => {
    const user = await mkUser();
    const product = await mkProduct();
    const order = await mkOrder({ userId: user.id });
    await mkItem({ orderId: order.id, productId: product.id });
    const productsBefore = await Product.count();
    const categoriesBefore = await Category.count();

    await user.destroy();

    expect(await Product.count()).toBe(productsBefore);
    expect(await Category.count()).toBe(categoriesBefore);
  });

  test('15. удаление заказа одного пользователя не затрагивает заказы другого', async () => {
    const u1 = await mkUser();
    const u2 = await mkUser();
    const o1 = await mkOrder({ userId: u1.id });
    const o2 = await mkOrder({ userId: u2.id });
    await mkItem({ orderId: o2.id });

    await o1.destroy();

    expect(await Order.findByPk(o1.id)).toBeNull();
    expect(await Order.findByPk(o2.id)).not.toBeNull();
    expect(await OrderItem.count({ where: { orderId: o2.id } })).toBe(1);
  });
});

describe('Уровень 3. Ограничения RESTRICT', () => {
  test('16. нельзя удалить категорию, в которой есть товары', async () => {
    const category = await mkCategory();
    await mkProduct({ categoryId: category.id });

    await expect(category.destroy()).rejects.toThrow(
      expect.objectContaining({ name: 'SequelizeForeignKeyConstraintError' })
    );
    expect(await Category.count()).toBe(1);
  });

  test('17. можно удалить категорию после удаления всех её товаров', async () => {
    const category = await mkCategory();
    await mkProduct({ categoryId: category.id });
    await mkProduct({ categoryId: category.id });

    await Product.destroy({ where: { categoryId: category.id } });
    await category.destroy();

    expect(await Category.count()).toBe(0);
  });

  test('18. нельзя удалить товар, который присутствует в заказе', async () => {
    const product = await mkProduct();
    await mkItem({ productId: product.id });

    await expect(product.destroy()).rejects.toThrow(
      expect.objectContaining({ name: 'SequelizeForeignKeyConstraintError' })
    );
    expect(await Product.count()).toBe(1);
    expect(await OrderItem.count()).toBe(1);
  });

  test('19. можно удалить товар, который не входит ни в один заказ', async () => {
    const product = await mkProduct();

    await expect(product.destroy()).resolves.toBeDefined();

    expect(await Product.count()).toBe(0);
  });

  test('20. удаление заказа снимает RESTRICT с товара', async () => {
    const product = await mkProduct();
    const order = await mkOrder();
    await mkItem({ orderId: order.id, productId: product.id });
    await expect(product.destroy()).rejects.toThrow();

    await order.destroy();
    await expect(product.destroy()).resolves.toBeDefined();

    expect(await Product.count()).toBe(0);
  });
});

describe('Уровень 4. Ассоциации и агрегаты', () => {
  test('21. Order.findAll с include items и product возвращает полную структуру заказа', async () => {
    const product = await mkProduct({ name: 'Laptop' });
    const order = await mkOrder();
    await mkItem({ orderId: order.id, productId: product.id, quantity: 3 });

    const orders = await Order.findAll({
      include: [{ model: OrderItem, as: 'items', include: [{ model: Product, as: 'product' }] }],
    });

    expect(orders).toHaveLength(1);
    expect(orders[0].items).toHaveLength(1);
    expect(orders[0].items[0].product.name).toBe('Laptop');
    expect(orders[0].items[0].quantity).toBe(3);
  });

  test('22. User.findByPk с include orders и вложенным items возвращает все заказы пользователя', async () => {
    const user = await mkUser();
    const o1 = await mkOrder({ userId: user.id });
    const o2 = await mkOrder({ userId: user.id });
    const product = await mkProduct();
    await mkItem({ orderId: o1.id, productId: product.id });
    await mkItem({ orderId: o1.id, productId: product.id });
    await mkOrder(); // заказ другого пользователя — не должен попасть в выборку

    const found = await User.findByPk(user.id, {
      include: [{ model: Order, as: 'orders', include: [{ model: OrderItem, as: 'items' }] }],
    });

    expect(found.orders).toHaveLength(2);
    const withItems = found.orders.find((o) => o.id === o1.id);
    const withoutItems = found.orders.find((o) => o.id === o2.id);
    expect(withItems.items).toHaveLength(2);
    expect(withoutItems.items).toHaveLength(0);
  });

  test('23. Product.findAll с include category и where по slug возвращает только товары этой категории', async () => {
    const books = await mkCategory({ name: 'Books', slug: 'books' });
    const toys = await mkCategory({ name: 'Toys', slug: 'toys' });
    await mkProduct({ categoryId: books.id });
    await mkProduct({ categoryId: books.id });
    await mkProduct({ categoryId: toys.id });

    const result = await Product.findAll({
      include: [{ model: Category, as: 'category', where: { slug: 'books' } }],
    });

    expect(result).toHaveLength(2);
    result.forEach((p) => {
      expect(p.category.slug).toBe('books');
      expect(p.categoryId).toBe(books.id);
    });
  });

  test('24. Product.findAll с active: false возвращает только неактивные товары', async () => {
    const category = await mkCategory();
    await mkProduct({ categoryId: category.id, active: true });
    await mkProduct({ categoryId: category.id, active: true });
    const inactive = await mkProduct({ categoryId: category.id, active: false });

    const result = await Product.findAll({ where: { active: false } });

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(inactive.id);
    expect(result[0].active).toBe(false);
  });
});
