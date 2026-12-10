// Jest сам выставляет NODE_ENV=test, но на всякий случай фиксируем явно:
// models/index.js использует in-memory SQLite только в тестовом режиме.
process.env.NODE_ENV = 'test';

const { sequelize } = require('../src/models');

// Перед каждым тестом пересоздаём все таблицы — тесты полностью изолированы.
beforeEach(async () => {
  await sequelize.sync({ force: true });
});

afterAll(async () => {
  await sequelize.close();
});
