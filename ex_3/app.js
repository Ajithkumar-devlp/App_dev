// ── State ──────────────────────────────────────────────
let tasks = JSON.parse(localStorage.getItem('tasktimer_tasks') || '[]');
let editingId = null;
let activeFilter = 'all';
const intervals = {}; // taskId → intervalId

// ── Init ───────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  renderDate();
  renderTasks();
  updateStats();
  bindEvents();
  resumeRunningTimers();
});

function renderDate() {
  const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  document.getElementById('today-date').textContent = new Date().toLocaleDateString(undefined, opts);
}

// ── Events ─────────────────────────────────────────────
function bindEvents() {
  document.getElementById('open-modal').addEventListener('click', openModal);
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('cancel-btn').addEventListener('click', closeModal);
  document.getElementById('modal-overlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeModal();
  });
  document.getElementById('task-form').addEventListener('submit', saveTask);

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.dataset.filter;
      renderTasks();
    });
  });

  document.querySelectorAll('.quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const mins = parseInt(btn.dataset.min);
      document.getElementById('time-hours').value = Math.floor(mins / 60);
      document.getElementById('time-minutes').value = mins % 60;
      document.getElementById('time-seconds').value = 0;
    });
  });
}

// ── Modal ──────────────────────────────────────────────
function openModal(taskId = null) {
  editingId = taskId;
  const overlay = document.getElementById('modal-overlay');
  document.getElementById('modal-title').textContent = taskId ? 'Edit Task' : 'New Task';
  document.getElementById('save-btn').textContent = taskId ? 'Update Task' : 'Save Task';

  if (taskId) {
    const t = tasks.find(t => t.id === taskId);
    document.getElementById('task-name').value = t.name;
    document.getElementById('task-desc').value = t.desc || '';
    document.getElementById('task-priority').value = t.priority;
    document.getElementById('task-category').value = t.category;
    document.getElementById('time-hours').value = Math.floor(t.totalSeconds / 3600);
    document.getElementById('time-minutes').value = Math.floor((t.totalSeconds % 3600) / 60);
    document.getElementById('time-seconds').value = t.totalSeconds % 60;
  } else {
    document.getElementById('task-form').reset();
    document.getElementById('time-minutes').value = 25;
  }

  overlay.classList.add('open');
  document.getElementById('task-name').focus();
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  editingId = null;
}

// ── Save Task ──────────────────────────────────────────
function saveTask(e) {
  e.preventDefault();
  const name = document.getElementById('task-name').value.trim();
  if (!name) return;

  const h = parseInt(document.getElementById('time-hours').value) || 0;
  const m = parseInt(document.getElementById('time-minutes').value) || 0;
  const s = parseInt(document.getElementById('time-seconds').value) || 0;
  const totalSeconds = h * 3600 + m * 60 + s;

  if (totalSeconds === 0) {
    showNotification('Please set a time limit greater than 0.', 'warning');
    return;
  }

  if (editingId) {
    const idx = tasks.findIndex(t => t.id === editingId);
    const wasRunning = tasks[idx].running;
    if (wasRunning) stopTimer(editingId);

    tasks[idx] = {
      ...tasks[idx],
      name,
      desc: document.getElementById('task-desc').value.trim(),
      priority: document.getElementById('task-priority').value,
      category: document.getElementById('task-category').value,
      totalSeconds,
      remaining: totalSeconds,
      running: false,
    };
    showNotification('Task updated!', 'success');
  } else {
    const task = {
      id: Date.now().toString(),
      name,
      desc: document.getElementById('task-desc').value.trim(),
      priority: document.getElementById('task-priority').value,
      category: document.getElementById('task-category').value,
      totalSeconds,
      remaining: totalSeconds,
      running: false,
      completed: false,
      overdue: false,
      createdAt: Date.now(),
    };
    tasks.unshift(task);
    showNotification('Task added!', 'success');
  }

  saveTasks();
  renderTasks();
  updateStats();
  closeModal();
}

// ── Timer Logic ────────────────────────────────────────
function startTimer(id) {
  const task = tasks.find(t => t.id === id);
  if (!task || task.completed || task.remaining <= 0) return;

  task.running = true;
  saveTasks();
  updateCard(id);

  intervals[id] = setInterval(() => {
    const t = tasks.find(t => t.id === id);
    if (!t || !t.running) { clearInterval(intervals[id]); return; }

    t.remaining = Math.max(0, t.remaining - 1);

    if (t.remaining === 0) {
      t.running = false;
      t.overdue = true;
      clearInterval(intervals[id]);
      delete intervals[id];
      saveTasks();
      updateCard(id);
      updateStats();
      showNotification(`⏰ Time's up! "${t.name}" has expired.`, 'danger');
      return;
    }

    saveTasks();
    updateCard(id);
    updateStats();
  }, 1000);
}

function pauseTimer(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  task.running = false;
  clearInterval(intervals[id]);
  delete intervals[id];
  saveTasks();
  updateCard(id);
}

function stopTimer(id) {
  pauseTimer(id);
}

function resetTimer(id) {
  stopTimer(id);
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  task.remaining = task.totalSeconds;
  task.overdue = false;
  saveTasks();
  updateCard(id);
  updateStats();
}

function toggleComplete(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  if (task.running) stopTimer(id);
  task.completed = !task.completed;
  if (task.completed) task.overdue = false;
  saveTasks();
  renderTasks();
  updateStats();
  showNotification(task.completed ? `✅ "${task.name}" completed!` : `↩ "${task.name}" reopened.`, 'success');
}

function deleteTask(id) {
  stopTimer(id);
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  renderTasks();
  updateStats();
  showNotification('Task deleted.', 'warning');
}

function resumeRunningTimers() {
  tasks.forEach(t => {
    if (t.running && !t.completed && t.remaining > 0) {
      startTimer(t.id);
    }
  });
}

// ── Render ─────────────────────────────────────────────
function getFilteredTasks() {
  switch (activeFilter) {
    case 'active': return tasks.filter(t => !t.completed && !t.overdue);
    case 'completed': return tasks.filter(t => t.completed);
    case 'overdue': return tasks.filter(t => t.overdue && !t.completed);
    default: return tasks;
  }
}

function renderTasks() {
  const list = document.getElementById('task-list');
  const empty = document.getElementById('empty-state');
  const filtered = getFilteredTasks();

  // Remove old cards (keep empty state)
  list.querySelectorAll('.task-card').forEach(c => c.remove());

  if (filtered.length === 0) {
    empty.style.display = 'flex';
    return;
  }
  empty.style.display = 'none';

  filtered.forEach(task => {
    list.appendChild(createCard(task));
  });
}

function createCard(task) {
  const card = document.createElement('div');
  card.className = `task-card${task.completed ? ' completed' : ''}${task.overdue ? ' overdue' : ''}${task.running ? ' running' : ''}`;
  card.dataset.id = task.id;
  card.dataset.priority = task.priority;
  card.innerHTML = cardHTML(task);
  bindCardEvents(card, task);
  return card;
}

function cardHTML(task) {
  const { pct, timeStr, ringClass } = timerInfo(task);
  const circumference = 2 * Math.PI * 15;
  const offset = circumference - (pct / 100) * circumference;

  return `
    <button class="task-check ${task.completed ? 'checked' : ''}" data-action="complete"></button>
    <div class="task-body">
      <div class="task-top">
        <span class="task-name ${task.completed ? 'done' : ''}">${escHtml(task.name)}</span>
        <span class="badge badge-${task.priority}">${task.priority}</span>
        <span class="badge badge-cat">${task.category}</span>
      </div>
      ${task.desc ? `<div class="task-desc">${escHtml(task.desc)}</div>` : ''}
      <div class="task-timer-row">
        <svg class="timer-ring" viewBox="0 0 36 36">
          <circle class="ring-bg" cx="18" cy="18" r="15"/>
          <circle class="ring-fill ${ringClass}" cx="18" cy="18" r="15"
            stroke-dasharray="${circumference}"
            stroke-dashoffset="${offset}"/>
        </svg>
        <span class="timer-display ${ringClass}" data-timer="${task.id}">${timeStr}</span>
        <div class="timer-controls">
          ${!task.completed && !task.overdue ? `
            ${task.running
              ? `<button class="ctrl-btn pause" data-action="pause">⏸ Pause</button>`
              : `<button class="ctrl-btn start" data-action="start">▶ Start</button>`
            }
            <button class="ctrl-btn" data-action="reset">↺ Reset</button>
          ` : ''}
          ${task.overdue ? `<span style="color:var(--danger);font-size:0.8rem;font-weight:600;">⏰ Overdue</span>` : ''}
          ${task.completed ? `<span style="color:var(--success);font-size:0.8rem;font-weight:600;">✅ Done</span>` : ''}
        </div>
      </div>
    </div>
    <div class="task-actions">
      <button class="icon-btn" data-action="edit" title="Edit">✏️</button>
      <button class="icon-btn delete" data-action="delete" title="Delete">🗑️</button>
    </div>
  `;
}

function bindCardEvents(card, task) {
  card.addEventListener('click', e => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (!action) return;
    const id = card.dataset.id;
    if (action === 'complete') toggleComplete(id);
    else if (action === 'start') startTimer(id);
    else if (action === 'pause') pauseTimer(id);
    else if (action === 'reset') resetTimer(id);
    else if (action === 'edit') openModal(id);
    else if (action === 'delete') deleteTask(id);
  });
}

function updateCard(id) {
  const card = document.querySelector(`.task-card[data-id="${id}"]`);
  if (!card) return;
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  // Update classes
  card.className = `task-card${task.completed ? ' completed' : ''}${task.overdue ? ' overdue' : ''}${task.running ? ' running' : ''}`;

  // Update timer display
  const { pct, timeStr, ringClass } = timerInfo(task);
  const circumference = 2 * Math.PI * 15;
  const offset = circumference - (pct / 100) * circumference;

  const display = card.querySelector('[data-timer]');
  if (display) {
    display.textContent = timeStr;
    display.className = `timer-display ${ringClass}`;
  }

  const ring = card.querySelector('.ring-fill');
  if (ring) {
    ring.style.strokeDashoffset = offset;
    ring.className = `ring-fill ${ringClass}`;
  }

  // Update controls
  const controls = card.querySelector('.timer-controls');
  if (controls) {
    controls.innerHTML = `
      ${!task.completed && !task.overdue ? `
        ${task.running
          ? `<button class="ctrl-btn pause" data-action="pause">⏸ Pause</button>`
          : `<button class="ctrl-btn start" data-action="start">▶ Start</button>`
        }
        <button class="ctrl-btn" data-action="reset">↺ Reset</button>
      ` : ''}
      ${task.overdue ? `<span style="color:var(--danger);font-size:0.8rem;font-weight:600;">⏰ Overdue</span>` : ''}
      ${task.completed ? `<span style="color:var(--success);font-size:0.8rem;font-weight:600;">✅ Done</span>` : ''}
    `;
  }
}

// ── Timer Helpers ──────────────────────────────────────
function timerInfo(task) {
  const rem = task.remaining;
  const total = task.totalSeconds;
  const pct = total > 0 ? Math.round((rem / total) * 100) : 0;
  const timeStr = formatTime(rem);
  let ringClass = '';
  if (pct <= 10) ringClass = 'danger';
  else if (pct <= 30) ringClass = 'warning';
  return { pct, timeStr, ringClass };
}

function formatTime(secs) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${pad(h)}:${pad(m)}:${pad(s)}`;
  return `${pad(m)}:${pad(s)}`;
}

function pad(n) { return String(n).padStart(2, '0'); }

// ── Stats ──────────────────────────────────────────────
function updateStats() {
  const total = tasks.length;
  const done = tasks.filter(t => t.completed).length;
  const active = tasks.filter(t => !t.completed && !t.overdue).length;
  const overdue = tasks.filter(t => t.overdue && !t.completed).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-done').textContent = done;
  document.getElementById('stat-active').textContent = active;
  document.getElementById('stat-overdue').textContent = overdue;
  document.getElementById('progress-fill').style.width = pct + '%';
  document.getElementById('progress-label').textContent = `${pct}% complete`;
}

// ── Persistence ────────────────────────────────────────
function saveTasks() {
  // Don't persist running state across sessions to avoid ghost timers
  const toSave = tasks.map(t => ({ ...t, running: false }));
  localStorage.setItem('tasktimer_tasks', JSON.stringify(toSave));
}

// ── Notification ───────────────────────────────────────
let notifTimeout;
function showNotification(msg, type = 'success') {
  const el = document.getElementById('notification');
  el.textContent = msg;
  el.className = `notification show ${type}`;
  clearTimeout(notifTimeout);
  notifTimeout = setTimeout(() => el.classList.remove('show'), 3500);
}

// ── Utils ──────────────────────────────────────────────
function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
