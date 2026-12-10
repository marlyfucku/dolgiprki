(() => {
  const STORAGE_KEY = 'kanban-cards';
  const STATUS_ORDER = ['todo', 'in-progress', 'done'];
  const PRIORITY_LABELS = { low: 'Низкий', medium: 'Средний', high: 'Высокий' };

  let cards = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  let editingId = null;

  const els = {
    search:         document.getElementById('search'),
    filterPriority: document.getElementById('filter-priority'),
    addBtn:         document.getElementById('add-btn'),
    clearAll:       document.getElementById('clear-all'),
    dialog:         document.getElementById('card-dialog'),
    dialogTitle:    document.getElementById('dialog-title'),
    form:           document.getElementById('card-form'),
    title:          document.getElementById('card-title'),
    description:    document.getElementById('card-description'),
    priority:       document.getElementById('card-priority'),
    error:          document.getElementById('card-error'),
    cancelBtn:      document.getElementById('cancel-btn'),
  };

  const state = { search: '', priority: '' };

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
  }

  function formatDate(ts) {
    return new Date(ts).toLocaleDateString('ru-RU');
  }

  function matches(card) {
    const s = state.search.toLowerCase().trim();
    const okSearch = !s
      || card.title.toLowerCase().includes(s)
      || card.description.toLowerCase().includes(s);
    const okPriority = !state.priority || card.priority === state.priority;
    return okSearch && okPriority;
  }

  function createCardElement(card) {
    const el = document.createElement('article');
    el.className = 'card';
    el.draggable = true;
    el.dataset.testid = 'card';
    el.dataset.id = card.id;
    el.dataset.priority = card.priority;
    el.dataset.status = card.status;

    const title = document.createElement('div');
    title.className = 'title';
    title.dataset.testid = 'card-title';
    title.textContent = card.title;

    const desc = document.createElement('div');
    desc.className = 'desc';
    desc.dataset.testid = 'card-description';
    desc.textContent = card.description || '';

    const meta = document.createElement('div');
    meta.className = 'meta';

    const priority = document.createElement('span');
    priority.className = 'priority priority-' + card.priority;
    priority.dataset.testid = 'card-priority';
    priority.textContent = PRIORITY_LABELS[card.priority];

    const date = document.createElement('span');
    date.dataset.testid = 'card-date';
    date.textContent = formatDate(card.createdAt);

    const actions = document.createElement('div');
    actions.className = 'card-actions';

    const idx = STATUS_ORDER.indexOf(card.status);

    if (idx > 0) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = '←';
      b.dataset.testid = 'move-prev';
      b.setAttribute('aria-label', 'Переместить назад');
      b.addEventListener('click', () => moveCard(card.id, -1));
      actions.appendChild(b);
    }

    if (idx < STATUS_ORDER.length - 1) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = '→';
      b.dataset.testid = 'move-next';
      b.setAttribute('aria-label', 'Переместить вперёд');
      b.addEventListener('click', () => moveCard(card.id, 1));
      actions.appendChild(b);
    }

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = '✎';
    edit.dataset.testid = 'edit-card';
    edit.setAttribute('aria-label', 'Редактировать');
    edit.addEventListener('click', () => openEditDialog(card.id));
    actions.appendChild(edit);

    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = '✕';
    del.dataset.testid = 'delete-card';
    del.setAttribute('aria-label', 'Удалить');
    del.addEventListener('click', () => deleteCard(card.id));
    actions.appendChild(del);

    meta.append(priority, date);
    el.append(title, desc, meta, actions);

    el.addEventListener('dragstart', (ev) => {
      ev.dataTransfer.effectAllowed = 'move';
      ev.dataTransfer.setData('text/plain', card.id);
      el.classList.add('dragging');
    });
    el.addEventListener('dragend', () => el.classList.remove('dragging'));

    return el;
  }

  function render() {
    const visible = cards.filter(matches);

    for (const status of STATUS_ORDER) {
      const container = document.querySelector(`[data-testid="cards-${status}"]`);
      container.innerHTML = '';

      const items = visible.filter(c => c.status === status);
      for (const c of items) container.appendChild(createCardElement(c));

      document.querySelector(`[data-testid="count-${status}"]`).textContent = String(items.length);

      if (items.length === 0) {
        const p = document.createElement('p');
        p.className = 'empty-state';
        p.dataset.testid = 'empty-' + status;
        p.textContent = 'Нет задач';
        container.appendChild(p);
      }
    }
  }

  function moveCard(id, dir) {
    const card = cards.find(c => c.id === id);
    if (!card) return;
    const idx = STATUS_ORDER.indexOf(card.status);
    const next = idx + dir;
    if (next < 0 || next >= STATUS_ORDER.length) return;
    card.status = STATUS_ORDER[next];
    save();
    render();
  }

  function deleteCard(id) {
    cards = cards.filter(c => c.id !== id);
    save();
    render();
  }

  function openAddDialog() {
    editingId = null;
    els.dialogTitle.textContent = 'Новая задача';
    els.title.value = '';
    els.description.value = '';
    els.priority.value = 'medium';
    els.error.hidden = true;
    els.dialog.showModal();
    els.title.focus();
  }

  function openEditDialog(id) {
    const card = cards.find(c => c.id === id);
    if (!card) return;
    editingId = id;
    els.dialogTitle.textContent = 'Редактировать задачу';
    els.title.value = card.title;
    els.description.value = card.description;
    els.priority.value = card.priority;
    els.error.hidden = true;
    els.dialog.showModal();
    els.title.focus();
  }

  els.form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const title = els.title.value.trim();

    if (!title) {
      els.error.textContent = 'Заголовок обязателен';
      els.error.hidden = false;
      return;
    }

    if (editingId) {
      const card = cards.find(c => c.id === editingId);
      card.title = title;
      card.description = els.description.value.trim();
      card.priority = els.priority.value;
    } else {
      cards.push({
        id: 'c_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
        title,
        description: els.description.value.trim(),
        priority: els.priority.value,
        status: 'todo',
        createdAt: Date.now(),
      });
    }

    save();
    render();
    els.dialog.close();
  });

  els.cancelBtn.addEventListener('click', () => els.dialog.close());
  els.addBtn.addEventListener('click', openAddDialog);

  els.search.addEventListener('input', () => {
    state.search = els.search.value;
    render();
  });

  els.filterPriority.addEventListener('change', () => {
    state.priority = els.filterPriority.value;
    render();
  });

  els.clearAll.addEventListener('click', () => {
    if (cards.length === 0) return;
    cards = [];
    save();
    render();
  });

  document.querySelectorAll('.column').forEach(col => {
    const drop = col.querySelector('.cards');
    const status = col.dataset.status;

    col.addEventListener('dragover', (ev) => {
      ev.preventDefault();
      ev.dataTransfer.dropEffect = 'move';
      drop.classList.add('drag-over');
    });

    col.addEventListener('dragleave', (ev) => {
      if (!col.contains(ev.relatedTarget)) drop.classList.remove('drag-over');
    });

    col.addEventListener('drop', (ev) => {
      ev.preventDefault();
      drop.classList.remove('drag-over');
      const id = ev.dataTransfer.getData('text/plain');
      const card = cards.find(c => c.id === id);
      if (card && card.status !== status) {
        card.status = status;
        save();
        render();
      }
    });
  });

  render();
})();