// Жизненный цикл тестов. NODE_ENV=test выставляет Jest -> БД в памяти (:memory:)
const { sequelize } = require('../src/models');

// Один раз: проверяем соединение и создаём схему
beforeAll(async () => {
  await sequelize.authenticate();
  await sequelize.sync({ force: true });
});

// Перед каждым тестом: пересоздаём таблицы -> тесты изолированы друг от друга
beforeEach(async () => {
  await sequelize.sync({ force: true });
});

// После всех тестов: закрываем соединение
afterAll(async () => {
  await sequelize.close();
});
