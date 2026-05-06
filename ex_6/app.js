// ── State ──────────────────────────────────────────────────────────────────
let tasks = JSON.parse(localStorage.getItem('tasks') || '[]');
let currentFilter = 'all';
let editingId = null;
let deletingId = null;

// ── DOM refs ───────────────────────────────────────────────────────────────
const taskList      = document.getElementById('task-list');
const emptyState    = document.getElementById('empty-state');
const openModal     = document.getElementById('open-modal');
const closeModal    = document.getElementById('close-modal');
const cancelModal   = document.getElementById('cancel-modal');
const modalOverlay  = document.getElementById('modal-overlay');
const confirmOverlay= document.getElementById('confirm-overlay');
const confirmDelete = document.getElementById('confirm-delete');
const confirmCancel = document.getElementById('confirm-cancel');
const taskForm      = document.getElementById('task-form');
const modalTitle    = document.getElementById('modal-title');
const viewTitle     = document.getElementById('view-title');
const todayDate     = document.getElementById('today-date');
const progressFill  = document.getElementById('progress-fill');
const progressText  = document.getElementById('progress-text');
const statTotal     = document.getElementById('stat-total');
const statOverdue   = document.getElementById('stat-overdue');
const statDone      = document.getElementById('stat-done');
const navBtns       = document.querySelectorAll('.nav-btn');

// ── Init ───────────────────────────────────────────────────────────────────
todayDate.textContent = new Date().toLocaleDateString('en-US', {
  weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
});

// Set default deadline to end of today
function defaultDeadline() {
  const d = new Date();
  d.setHours(23, 59, 0, 0);
  return d.toISOString().slice(0, 16);
}

// ── Helpers ────────────────────────────────────────────────────────────────
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function isToday(dateStr) {
  const d = new Date(dateStr);
  const now = new Date();
  return d.toDateString() === now.toDateString();
}

function isOverdue(task) {
  return !task.completed && new Date(task.deadline) < new Date();
}

function isDueSoon(task) {
  if (task.completed) return false;
  const diff = new Date(task.deadline) - new Date();
  return diff > 0 && diff < 2 * 60 * 60 * 1000; // within 2 hours
}

function formatDeadline(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function countdown(dateStr) {
  const diff = new Date(dateStr) - new Date();
  if (diff < 0) {
    const abs = Math.abs(diff);
    const h = Math.floor(abs / 3600000);
    const m = Math.floor((abs % 3600000) / 60000);
    if (h >= 24) return `${Math.floor(h/24)}d overdue`;
    if (h > 0) return `${h}h ${m}m overdue`;
    return `${m}m overdue`;
  }
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  if (h >= 24) return `in ${Math.floor(h/24)}d`;
  if (h > 0) return `in ${h}h ${m}m`;
  return `in ${m}m`;
}

// ── Filter tasks ───────────────────────────────────────────────────────────
function getFiltered() {
  const now = new Date();
  switch (currentFilter) {
    case 'today':
      return tasks.filter(t => isToday(t.deadline));
    case 'upcoming':
      return tasks.filter(t => !t.completed && new Date(t.deadline) > now && !isToday(t.deadline));
    case 'overdue':
      return tasks.filter(t => isOverdue(t));
    case 'completed':
      return tasks.filter(t => t.completed);
    default:
      return [...tasks];
  }
}

// ── Render ─────────────────────────────────────────────────────────────────
function render() {
  const filtered = getFiltered();

  // Stats
  statTotal.textContent = tasks.length;
  statOverdue.textContent = tasks.filter(isOverdue).length;
  statDone.textContent = tasks.filter(t => t.completed).length;

  // Progress (today's tasks)
  const todayTasks = tasks.filter(t => isToday(t.deadline));
  const todayDone  = todayTasks.filter(t => t.completed).length;
  const pct = todayTasks.length ? Math.round((todayDone / todayTasks.length) * 100) : 0;
  progressFill.style.width = pct + '%';
  progressText.textContent = `${todayDone} / ${todayTasks.length} completed today`;

  // Clear list (keep empty state node)
  Array.from(taskList.children).forEach(c => {
    if (c.id !== 'empty-state') c.remove();
  });

  if (filtered.length === 0) {
    emptyState.style.display = 'flex';
    return;
  }
  emptyState.style.display = 'none';

  // Sort: overdue first, then by deadline
  filtered.sort((a, b) => {
    if (isOverdue(a) && !isOverdue(b)) return -1;
    if (!isOverdue(a) && isOverdue(b)) return 1;
    return new Date(a.deadline) - new Date(b.deadline);
  });

  filtered.forEach(task => {
    const card = document.createElement('div');
    card.className = `task-card priority-${task.priority}${task.completed ? ' completed' : ''}`;
    card.dataset.id = task.id;

    const overdue  = isOverdue(task);
    const dueSoon  = isDueSoon(task);
    const deadlineClass = task.completed ? 'done' : overdue ? 'overdue' : dueSoon ? 'due-soon' : '';
    const cdClass  = task.completed ? '' : overdue ? 'overdue' : dueSoon ? 'due-soon' : '';

    card.innerHTML = `
      <button class="task-check ${task.completed ? 'checked' : ''}" data-id="${task.id}" title="Toggle complete"></button>
      <div class="task-body">
        <div class="task-title">${escHtml(task.title)}</div>
        ${task.desc ? `<div class="task-desc">${escHtml(task.desc)}</div>` : ''}
        <div class="task-meta">
          <span class="badge badge-priority-${task.priority}">${task.priority}</span>
          ${task.category ? `<span class="badge badge-category">${escHtml(task.category)}</span>` : ''}
          <span class="deadline-tag ${deadlineClass}">
            ${overdue ? '⚠' : task.completed ? '✓' : '🕐'} ${formatDeadline(task.deadline)}
          </span>
          <span class="countdown ${cdClass}">${countdown(task.deadline)}</span>
        </div>
      </div>
      <div class="task-actions">
        <button class="action-btn edit-btn" data-id="${task.id}" title="Edit">✏</button>
        <button class="action-btn delete delete-btn" data-id="${task.id}" title="Delete">🗑</button>
      </div>
    `;
    taskList.appendChild(card);
  });
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Save ───────────────────────────────────────────────────────────────────
function save() {
  localStorage.setItem('tasks', JSON.stringify(tasks));
}

// ── Modal helpers ──────────────────────────────────────────────────────────
function openAddModal() {
  editingId = null;
  modalTitle.textContent = 'New Task';
  taskForm.reset();
  document.getElementById('task-deadline').value = defaultDeadline();
  document.getElementById('task-priority').value = 'medium';
  modalOverlay.classList.add('open');
  document.getElementById('task-name').focus();
}

function openEditModal(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  editingId = id;
  modalTitle.textContent = 'Edit Task';
  document.getElementById('task-name').value = task.title;
  document.getElementById('task-desc').value = task.desc || '';
  document.getElementById('task-deadline').value = new Date(task.deadline).toISOString().slice(0,16);
  document.getElementById('task-priority').value = task.priority;
  document.getElementById('task-category').value = task.category || '';
  modalOverlay.classList.add('open');
}

function closeModalFn() {
  modalOverlay.classList.remove('open');
  editingId = null;
}

// ── Events ─────────────────────────────────────────────────────────────────
openModal.addEventListener('click', openAddModal);
closeModal.addEventListener('click', closeModalFn);
cancelModal.addEventListener('click', closeModalFn);
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModalFn(); });

taskForm.addEventListener('submit', e => {
  e.preventDefault();
  const title    = document.getElementById('task-name').value.trim();
  const desc     = document.getElementById('task-desc').value.trim();
  const deadline = document.getElementById('task-deadline').value;
  const priority = document.getElementById('task-priority').value;
  const category = document.getElementById('task-category').value.trim();

  if (!title || !deadline) return;

  if (editingId) {
    const idx = tasks.findIndex(t => t.id === editingId);
    if (idx !== -1) {
      tasks[idx] = { ...tasks[idx], title, desc, deadline, priority, category };
    }
  } else {
    tasks.push({ id: uid(), title, desc, deadline, priority, category, completed: false, createdAt: new Date().toISOString() });
  }

  save();
  render();
  closeModalFn();
});

// Task list delegation
taskList.addEventListener('click', e => {
  const checkBtn = e.target.closest('.task-check');
  const editBtn  = e.target.closest('.edit-btn');
  const delBtn   = e.target.closest('.delete-btn');

  if (checkBtn) {
    const id = checkBtn.dataset.id;
    const task = tasks.find(t => t.id === id);
    if (task) { task.completed = !task.completed; save(); render(); }
  }

  if (editBtn) {
    openEditModal(editBtn.dataset.id);
  }

  if (delBtn) {
    deletingId = delBtn.dataset.id;
    confirmOverlay.classList.add('open');
  }
});

confirmDelete.addEventListener('click', () => {
  if (deletingId) {
    tasks = tasks.filter(t => t.id !== deletingId);
    save();
    render();
  }
  confirmOverlay.classList.remove('open');
  deletingId = null;
});

confirmCancel.addEventListener('click', () => {
  confirmOverlay.classList.remove('open');
  deletingId = null;
});

confirmOverlay.addEventListener('click', e => {
  if (e.target === confirmOverlay) {
    confirmOverlay.classList.remove('open');
    deletingId = null;
  }
});

// Nav filter
navBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    navBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    const labels = { all: 'All Tasks', today: "Today's Tasks", upcoming: 'Upcoming', overdue: 'Overdue', completed: 'Completed' };
    viewTitle.textContent = labels[currentFilter];
    render();
  });
});

// Live countdown refresh every minute
setInterval(render, 60000);

// ── Boot ───────────────────────────────────────────────────────────────────
render();
