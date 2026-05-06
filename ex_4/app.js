// ===== STATE =====
let tasks = JSON.parse(localStorage.getItem('taskflow_tasks') || '[]');
let editingId = null;
let currentFilter = 'all';
let currentLayout = 'grid';
let currentPanel = 'dashboard';
let calendarDate = new Date();

// ===== SEED DATA =====
if (tasks.length === 0) {
  tasks = [
    { id: uid(), title: 'Design system architecture', desc: 'Plan the overall structure and component hierarchy for the new platform.', status: 'done', priority: 'high', date: '2026-04-20' },
    { id: uid(), title: 'Build layout manager', desc: 'Implement grid, list, and masonry layout switching with smooth transitions.', status: 'inprogress', priority: 'high', date: '2026-04-28' },
    { id: uid(), title: 'Add event listeners', desc: 'Wire up all interactive elements with proper event handling.', status: 'inprogress', priority: 'medium', date: '2026-04-29' },
    { id: uid(), title: 'Dark mode support', desc: 'Implement theme toggling with CSS variables and localStorage persistence.', status: 'done', priority: 'medium', date: '2026-04-22' },
    { id: uid(), title: 'Kanban drag & drop', desc: 'Allow cards to be dragged between columns on the Kanban board.', status: 'todo', priority: 'medium', date: '2026-05-05' },
    { id: uid(), title: 'Calendar integration', desc: 'Show tasks on a monthly calendar view based on due dates.', status: 'todo', priority: 'low', date: '2026-05-10' },
    { id: uid(), title: 'Write unit tests', desc: 'Cover core logic with tests for reliability.', status: 'todo', priority: 'low', date: '2026-05-15' },
  ];
  save();
}

// ===== UTILS =====
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }
function save() { localStorage.setItem('taskflow_tasks', JSON.stringify(tasks)); }

function showToast(msg, duration = 2500) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), duration);
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  return new Date(dateStr) < new Date(new Date().toDateString());
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ===== FILTER TASKS =====
function getFilteredTasks() {
  return tasks.filter(t => {
    if (currentFilter === 'all') return true;
    if (currentFilter === 'high') return t.priority === 'high';
    return t.status === currentFilter;
  });
}

// ===== RENDER DASHBOARD =====
function renderDashboard() {
  const container = document.getElementById('taskContainer');
  const filtered = getFilteredTasks();
  container.className = `task-container ${currentLayout}-layout`;
  container.innerHTML = '';

  if (filtered.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div><p>No tasks here. Add one!</p></div>`;
    return;
  }

  filtered.forEach(task => {
    const card = document.createElement('div');
    card.className = `task-card${task.status === 'done' ? ' done-card' : ''}`;
    card.dataset.id = task.id;
    card.dataset.priority = task.priority;

    const overdue = isOverdue(task.date) && task.status !== 'done';
    card.innerHTML = `
      <div class="task-card-top">
        <div class="task-title">${escHtml(task.title)}</div>
        <div class="task-actions">
          <button class="edit-btn" title="Edit">✏️</button>
          <button class="delete-btn" title="Delete">🗑️</button>
        </div>
      </div>
      ${task.desc ? `<div class="task-desc">${escHtml(task.desc)}</div>` : ''}
      <div class="task-footer">
        <span class="badge badge-${task.status}">${statusLabel(task.status)}</span>
        <span class="badge badge-${task.priority}">${task.priority}</span>
        ${task.date ? `<span class="task-date${overdue ? ' overdue' : ''}">${overdue ? '⚠ ' : '📅 '}${formatDate(task.date)}</span>` : ''}
      </div>
    `;

    // Card click → edit
    card.addEventListener('click', (e) => {
      if (!e.target.closest('.task-actions')) openModal(task.id);
    });
    card.querySelector('.edit-btn').addEventListener('click', (e) => {
      e.stopPropagation(); openModal(task.id);
    });
    card.querySelector('.delete-btn').addEventListener('click', (e) => {
      e.stopPropagation(); deleteTask(task.id);
    });

    container.appendChild(card);
  });

  updateStats();
}

// ===== RENDER KANBAN =====
function renderKanban() {
  ['todo', 'inprogress', 'done'].forEach(status => {
    const col = document.getElementById(`kanban-${status}`);
    col.innerHTML = '';
    tasks.filter(t => t.status === status).forEach(task => {
      const card = document.createElement('div');
      card.className = 'kanban-card';
      card.draggable = true;
      card.dataset.id = task.id;
      card.innerHTML = `
        <div class="kc-title">${escHtml(task.title)}</div>
        <div class="kc-meta">
          <span class="badge badge-${task.priority}">${task.priority}</span>
          ${task.date ? `<span class="task-date">${formatDate(task.date)}</span>` : ''}
        </div>
      `;
      card.addEventListener('dragstart', onDragStart);
      col.appendChild(card);
    });
  });

  // Drop zones
  document.querySelectorAll('.kanban-cards').forEach(zone => {
    zone.addEventListener('dragover', e => { e.preventDefault(); zone.style.background = 'var(--bg)'; });
    zone.addEventListener('dragleave', () => { zone.style.background = ''; });
    zone.addEventListener('drop', onDrop);
  });
}

let dragId = null;
function onDragStart(e) { dragId = e.currentTarget.dataset.id; }
function onDrop(e) {
  e.preventDefault();
  const zone = e.currentTarget;
  zone.style.background = '';
  const newStatus = zone.closest('.kanban-col').dataset.status;
  const task = tasks.find(t => t.id === dragId);
  if (task && task.status !== newStatus) {
    task.status = newStatus;
    save(); renderKanban(); renderDashboard(); updateStats();
    showToast(`Moved to "${statusLabel(newStatus)}"`);
  }
}

// ===== RENDER CALENDAR =====
function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  const label = document.getElementById('calMonthLabel');
  grid.innerHTML = '';

  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  label.textContent = new Date(year, month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  dayNames.forEach(d => {
    const el = document.createElement('div');
    el.className = 'cal-day-name'; el.textContent = d;
    grid.appendChild(el);
  });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  for (let i = 0; i < firstDay; i++) {
    const el = document.createElement('div'); el.className = 'cal-day empty'; grid.appendChild(el);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const el = document.createElement('div');
    el.className = 'cal-day';
    const isToday = today.getFullYear() === year && today.getMonth() === month && today.getDate() === d;
    if (isToday) el.classList.add('today');

    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dayTasks = tasks.filter(t => t.date === dateStr);

    el.innerHTML = `<div class="cal-day-num">${d}</div>`;
    dayTasks.forEach(t => {
      const dot = document.createElement('div');
      dot.className = 'cal-task-dot';
      dot.textContent = t.title;
      dot.title = t.title;
      dot.addEventListener('click', () => openModal(t.id));
      el.appendChild(dot);
    });
    grid.appendChild(el);
  }
}

// ===== MODAL =====
function openModal(id = null) {
  editingId = id;
  const modal = document.getElementById('modalOverlay');
  const title = document.getElementById('modalTitle');

  if (id) {
    const task = tasks.find(t => t.id === id);
    title.textContent = 'Edit Task';
    document.getElementById('taskTitle').value = task.title;
    document.getElementById('taskDesc').value = task.desc || '';
    document.getElementById('taskStatus').value = task.status;
    document.getElementById('taskPriority').value = task.priority;
    document.getElementById('taskDate').value = task.date || '';
  } else {
    title.textContent = 'New Task';
    document.getElementById('taskForm').reset();
  }

  modal.classList.add('open');
  document.getElementById('taskTitle').focus();
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  editingId = null;
}

// ===== CRUD =====
function saveTask(e) {
  e.preventDefault();
  const title = document.getElementById('taskTitle').value.trim();
  if (!title) return;

  const data = {
    title,
    desc: document.getElementById('taskDesc').value.trim(),
    status: document.getElementById('taskStatus').value,
    priority: document.getElementById('taskPriority').value,
    date: document.getElementById('taskDate').value,
  };

  if (editingId) {
    const idx = tasks.findIndex(t => t.id === editingId);
    tasks[idx] = { ...tasks[idx], ...data };
    showToast('Task updated ✓');
  } else {
    tasks.unshift({ id: uid(), ...data });
    showToast('Task added ✓');
  }

  save(); closeModal(); renderAll();
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  save(); renderAll();
  showToast('Task deleted');
}

// ===== STATS =====
function updateStats() {
  document.getElementById('statTotal').textContent = tasks.length;
  document.getElementById('statDone').textContent = tasks.filter(t => t.status === 'done').length;
}

// ===== HELPERS =====
function statusLabel(s) {
  return { todo: 'To Do', inprogress: 'In Progress', done: 'Done' }[s] || s;
}
function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function renderAll() {
  renderDashboard();
  renderKanban();
  renderCalendar();
  updateStats();
}

// ===== EVENT LISTENERS =====

// Nav panel switching
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentPanel = btn.dataset.panel;
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    document.getElementById(`panel-${currentPanel}`).classList.add('active');
    if (currentPanel === 'kanban') renderKanban();
    if (currentPanel === 'calendar') renderCalendar();
  });
});

// Layout switcher
document.querySelectorAll('.layout-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.layout-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentLayout = btn.dataset.layout;
    renderDashboard();
  });
});

// Sidebar filter
document.querySelectorAll('.menu-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.menu-item').forEach(i => i.classList.remove('active'));
    item.classList.add('active');
    currentFilter = item.dataset.filter;
    renderDashboard();
  });
});

// Sidebar collapse
document.getElementById('sidebarToggle').addEventListener('click', () => {
  const sidebar = document.getElementById('sidebar');
  const content = document.querySelector('.content');
  sidebar.classList.toggle('collapsed');
  content.classList.toggle('sidebar-collapsed');
});

// Theme toggle
document.getElementById('themeToggle').addEventListener('click', () => {
  const isDark = document.documentElement.dataset.theme === 'dark';
  document.documentElement.dataset.theme = isDark ? '' : 'dark';
  document.getElementById('themeToggle').textContent = isDark ? '🌙' : '☀️';
  localStorage.setItem('taskflow_theme', isDark ? '' : 'dark');
});

// Add task button
document.getElementById('addTaskBtn').addEventListener('click', () => openModal());

// Modal close
document.getElementById('modalClose').addEventListener('click', closeModal);
document.getElementById('cancelBtn').addEventListener('click', closeModal);
document.getElementById('modalOverlay').addEventListener('click', (e) => {
  if (e.target === document.getElementById('modalOverlay')) closeModal();
});

// Form submit
document.getElementById('taskForm').addEventListener('submit', saveTask);

// Keyboard: Escape closes modal
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

// Calendar navigation
document.getElementById('calPrev').addEventListener('click', () => {
  calendarDate.setMonth(calendarDate.getMonth() - 1);
  renderCalendar();
});
document.getElementById('calNext').addEventListener('click', () => {
  calendarDate.setMonth(calendarDate.getMonth() + 1);
  renderCalendar();
});

// ===== INIT =====
(function init() {
  const savedTheme = localStorage.getItem('taskflow_theme');
  if (savedTheme === 'dark') {
    document.documentElement.dataset.theme = 'dark';
    document.getElementById('themeToggle').textContent = '☀️';
  }
  renderAll();
})();
