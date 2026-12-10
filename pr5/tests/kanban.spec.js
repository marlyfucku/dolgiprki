// @ts-check
const { test, expect } = require('@playwright/test');

/* ---------- helpers ---------- */

/**
 * Создаёт карточку через UI.
 * @param {import('@playwright/test').Page} page
 * @param {{title: string, description?: string, priority?: 'low'|'medium'|'high'}} data
 */
async function createCard(page, { title, description = '', priority }) {
  await page.getByTestId('add-card-btn').click();
  await expect(page.getByTestId('card-dialog')).toBeVisible();
  await page.getByTestId('card-title-input').fill(title);
  if (description) {
    await page.getByTestId('card-description-input').fill(description);
  }
  if (priority) {
    await page.getByTestId('card-priority-input').selectOption(priority);
  }
  await page.getByTestId('save-btn').click();
  await expect(page.getByTestId('card-dialog')).not.toBeVisible();
}

/** Карточка по заголовку */
const cardByTitle = (page, title) =>
  page.getByTestId('card').filter({ has: page.getByTestId('card-title').getByText(title, { exact: true }) });

const cardsIn = (page, status) => page.getByTestId(`cards-${status}`);

async function expectCounts(page, { todo, inProgress, done }) {
  await expect(page.getByTestId('count-todo')).toHaveText(String(todo));
  await expect(page.getByTestId('count-in-progress')).toHaveText(String(inProgress));
  await expect(page.getByTestId('count-done')).toHaveText(String(done));
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

/* ---------- tests ---------- */

test('1. Страница отображает три колонки', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Канбан-доска', level: 1 })).toBeVisible();

  await expect(page.getByTestId('column-todo')).toBeVisible();
  await expect(page.getByTestId('column-in-progress')).toBeVisible();
  await expect(page.getByTestId('column-done')).toBeVisible();
});

test('2. Пустая доска: счётчики 0, пустые состояния видны', async ({ page }) => {
  // новый browser context у каждого теста => localStorage чистый;
  // дополнительно убеждаемся явно
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  for (const status of ['todo', 'in-progress', 'done']) {
    await expect(page.getByTestId(`empty-${status}`)).toBeVisible();
    await expect(page.getByTestId(`count-${status}`)).toHaveText('0');
  }
  await expect(page.getByTestId('card')).toHaveCount(0);
});

test('3. Создание карточки с заголовком, описанием и приоритетом', async ({ page }) => {
  await page.getByTestId('add-card-btn').click();
  await expect(page.getByTestId('card-dialog')).toBeVisible();

  await page.getByTestId('card-title-input').fill('Написать тесты');
  await page.getByTestId('card-description-input').fill('E2E');
  await page.getByTestId('card-priority-input').selectOption('high');
  await page.getByTestId('save-btn').click();

  await expect(page.getByTestId('card-dialog')).not.toBeVisible();

  const todoCards = page.getByTestId('cards-todo').getByTestId('card');
  await expect(todoCards).toHaveCount(1);
  await expect(todoCards.getByTestId('card-title')).toHaveText('Написать тесты');
  await expect(todoCards.getByTestId('card-description')).toHaveText('E2E');
  await expect(todoCards.getByTestId('card-priority')).toHaveText('Высокий');

  await expectCounts(page, { todo: 1, inProgress: 0, done: 0 });
});

test('4. Валидация: пустой заголовок не создаёт карточку', async ({ page }) => {
  await page.getByTestId('add-card-btn').click();
  await expect(page.getByTestId('card-dialog')).toBeVisible();

  await page.getByTestId('card-description-input').fill('Только описание');
  // Заголовок из одних пробелов: проходит нативный `required`,
  // но отклоняется валидацией приложения (trim()).
  await page.getByTestId('card-title-input').fill('   ');
  await page.getByTestId('save-btn').click();

  await expect(page.getByTestId('card-error')).toBeVisible();
  await expect(page.getByTestId('card-error')).toContainText('Заголовок обязателен');
  await expect(page.getByTestId('card')).toHaveCount(0);
  await expect(page.getByTestId('card-dialog')).toBeVisible();
});

test('5. Отмена не создаёт карточку', async ({ page }) => {
  await page.getByTestId('add-card-btn').click();
  await expect(page.getByTestId('card-dialog')).toBeVisible();
  await page.getByTestId('card-title-input').fill('Черновик');

  await page.getByTestId('cancel-btn').click();

  await expect(page.getByTestId('card-dialog')).not.toBeVisible();
  await expect(page.getByTestId('card')).toHaveCount(0);

  await page.getByTestId('add-card-btn').click();
  await expect(page.getByTestId('card-dialog')).toBeVisible();
  await expect(page.getByTestId('card-title-input')).toHaveValue('');
});

test('6. Редактирование карточки', async ({ page }) => {
  await createCard(page, { title: 'Старый заголовок', priority: 'low' });

  const card = page.getByTestId('card');
  await card.getByTestId('edit-card').click();

  await expect(page.getByTestId('card-dialog')).toBeVisible();
  await expect(page.getByTestId('card-title-input')).toHaveValue('Старый заголовок');

  await page.getByTestId('card-title-input').fill('Новый заголовок');
  await page.getByTestId('card-priority-input').selectOption('high');
  await page.getByTestId('save-btn').click();

  await expect(page.getByTestId('card-dialog')).not.toBeVisible();
  await expect(card.getByTestId('card-title')).toHaveText('Новый заголовок');
  await expect(card.getByTestId('card-priority')).toHaveText('Высокий');
  await expect(card).toHaveCount(1);
});

test('7. Удаление карточки', async ({ page }) => {
  await createCard(page, { title: 'Первая' });
  await createCard(page, { title: 'Вторая' });
  await expect(page.getByTestId('card')).toHaveCount(2);

  await cardByTitle(page, 'Первая').getByTestId('delete-card').click();

  const todoCards = cardsIn(page, 'todo').getByTestId('card');
  await expect(todoCards).toHaveCount(1);
  await expect(todoCards.getByTestId('card-title')).toHaveText('Вторая');
  await expect(page.getByTestId('count-todo')).toHaveText('1');
});

test('8. Кнопка "Очистить всё"', async ({ page }) => {
  await createCard(page, { title: 'Одна' });
  await createCard(page, { title: 'Две' });
  await cardByTitle(page, 'Две').getByTestId('move-next').click();
  await expectCounts(page, { todo: 1, inProgress: 1, done: 0 });

  await page.getByTestId('clear-all').click();

  await expect(page.getByTestId('card')).toHaveCount(0);
  await expectCounts(page, { todo: 0, inProgress: 0, done: 0 });
  for (const status of ['todo', 'in-progress', 'done']) {
    await expect(page.getByTestId(`empty-${status}`)).toBeVisible();
  }
});

test('9. Кнопка "→" двигает карточку вперёд', async ({ page }) => {
  await createCard(page, { title: 'Задача' });

  await page.getByTestId('card').getByTestId('move-next').click();

  await expect(cardsIn(page, 'in-progress').getByTestId('card')).toHaveCount(1);
  await expect(cardsIn(page, 'in-progress').getByTestId('card-title')).toHaveText('Задача');
  await expect(cardsIn(page, 'todo').getByTestId('card')).toHaveCount(0);
  await expectCounts(page, { todo: 0, inProgress: 1, done: 0 });
});

test('10. Кнопка "←" двигает карточку назад', async ({ page }) => {
  await createCard(page, { title: 'Задача' });

  const card = page.getByTestId('card');
  await card.getByTestId('move-next').click();
  await card.getByTestId('move-next').click();
  await expect(cardsIn(page, 'done').getByTestId('card')).toHaveCount(1);

  await cardsIn(page, 'done').getByTestId('card').getByTestId('move-prev').click();

  await expect(cardsIn(page, 'in-progress').getByTestId('card')).toHaveCount(1);
  await expect(cardsIn(page, 'done').getByTestId('card')).toHaveCount(0);
  await expectCounts(page, { todo: 0, inProgress: 1, done: 0 });
});

test('11. На границах колонок кнопки перемещения скрыты', async ({ page }) => {
  await createCard(page, { title: 'Задача' });
  const card = page.getByTestId('card');

  // todo: только "→"
  await expect(cardsIn(page, 'todo').getByTestId('move-prev')).toHaveCount(0);
  await expect(cardsIn(page, 'todo').getByTestId('move-next')).toHaveCount(1);

  // in-progress: обе
  await card.getByTestId('move-next').click();
  await expect(cardsIn(page, 'in-progress').getByTestId('move-prev')).toHaveCount(1);
  await expect(cardsIn(page, 'in-progress').getByTestId('move-next')).toHaveCount(1);

  // done: только "←"
  await card.getByTestId('move-next').click();
  await expect(cardsIn(page, 'done').getByTestId('move-next')).toHaveCount(0);
  await expect(cardsIn(page, 'done').getByTestId('move-prev')).toHaveCount(1);
});

test('12. Поиск по заголовку и описанию', async ({ page }) => {
  await createCard(page, { title: 'Купить хлеб', description: 'Продукты' });
  await createCard(page, { title: 'Написать отчёт', description: 'Для работы' });
  await createCard(page, { title: 'Позвонить маме' });

  const search = page.getByTestId('search');
  const titles = page.getByTestId('card-title');

  await search.fill('хлеб');
  await expect(page.getByTestId('card')).toHaveCount(1);
  await expect(titles).toHaveText('Купить хлеб');

  await search.clear();
  await search.fill('работы'); // совпадение только по описанию
  await expect(page.getByTestId('card')).toHaveCount(1);
  await expect(titles).toHaveText('Написать отчёт');

  await search.clear();
  await expect(page.getByTestId('card')).toHaveCount(3);
});

test('13. Фильтр по приоритету', async ({ page }) => {
  await createCard(page, { title: 'Срочная', priority: 'high' });
  await createCard(page, { title: 'Обычная', priority: 'medium' });
  await createCard(page, { title: 'Не горит', priority: 'low' });

  await page.getByTestId('filter-priority').selectOption('high');

  const todoCards = cardsIn(page, 'todo').getByTestId('card');
  await expect(todoCards).toHaveCount(1);
  await expect(todoCards.getByTestId('card-priority')).toHaveText('Высокий');

  await page.getByTestId('filter-priority').selectOption('');
  await expect(todoCards).toHaveCount(3);
});
