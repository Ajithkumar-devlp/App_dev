// ── State ──
let today = new Date();
let current = { year: today.getFullYear(), month: today.getMonth() };
let selectedDate = formatDate(today);
let view = 'month';
let tasks = JSON.parse(localStorage.getItem('taskcal_tasks') || '{}');

// ── Helpers ──
function formatDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function parseDate(str) {
  const [y,m,d] = str.split('-').map(Number);
  return new Date(y, m-1, d);
}

function saveTasks() {
  localStorage.setItem('taskcal_tasks', JSON.stringify(tasks));
}

function getTasksForDate(dateStr) {
  return tasks[dateStr] || [];
}

function monthName(m) {
  return ['January','February','March','April','May','June',
          'July','August','September','October','November','December'][m];
}

const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

// ── Add Task ──
function addTask() {
  const title = document.getElementById('taskTitle').value.trim();
  if (!title) { document.getElementById('taskTitle').focus(); return; }

  const task = {
    id: Date.now(),
    title,
    desc: document.getElementById('taskDesc').value.trim(),
    priority: document.getElementById('taskPriority').value,
    time: document.getElementById('taskTime').value,
    done: false,
    date: selectedDate
  };

  if (!tasks[selectedDate]) tasks[selectedDate] = [];
  tasks[selectedDate].push(task);
  saveTasks();

  // Reset form
  document.getElementById('taskTitle').value = '';
  document.getElementById('taskDesc').value = '';
  document.getElementById('taskTime').value = '';
  document.getElementById('taskPriority').value = 'medium';

  render();
}

function toggleTask(dateStr, id) {
  const list = tasks[dateStr] || [];
  const t = list.find(t => t.id === id);
  if (t) { t.done = !t.done; saveTasks(); render(); }
}

function deleteTask(dateStr, id) {
  if (!tasks[dateStr]) return;
  tasks[dateStr] = tasks[dateStr].filter(t => t.id !== id);
  if (!tasks[dateStr].length) delete tasks[dateStr];
  saveTasks();
  render();
}

// ── Navigation ──
function changeMonth(dir) {
  current.month += dir;
  if (current.month > 11) { current.month = 0; current.year++; }
  if (current.month < 0)  { current.month = 11; current.year--; }
  render();
}

function goToday() {
  current.year = today.getFullYear();
  current.month = today.getMonth();
  selectedDate = formatDate(today);
  render();
}

function setView(v) {
  view = v;
  document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('btn' + v.charAt(0).toUpperCase() + v.slice(1)).classList.add('active');
  render();
}

// ── Modal ──
function openModal(dateStr) {
  selectedDate = dateStr;
  const d = parseDate(dateStr);
  document.getElementById('modalDate').textContent =
    `${DAYS[d.getDay()]}, ${monthName(d.getMonth())} ${d.getDate()}, ${d.getFullYear()}`;
  renderModalTasks(dateStr);
  document.getElementById('modalOverlay').classList.add('open');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  render();
}

function renderModalTasks(dateStr) {
  const list = getTasksForDate(dateStr);
  const el = document.getElementById('modalTaskList');
  if (!list.length) {
    el.innerHTML = '<div class="empty-state">No tasks for this day.<br>Use the sidebar to add one.</div>';
    return;
  }
  el.innerHTML = list.map(t => `
    <div class="day-task-item ${t.priority} ${t.done ? 'done' : ''}">
      <div class="day-task-check ${t.done ? 'checked' : ''}" onclick="toggleTask('${dateStr}',${t.id}); renderModalTasks('${dateStr}'); updateStats();"></div>
      <div class="day-task-info">
        <div class="day-task-title ${t.done ? 'done-text' : ''}">${escHtml(t.title)}</div>
        ${t.desc ? `<div class="day-task-desc">${escHtml(t.desc)}</div>` : ''}
        ${t.time ? `<div class="day-task-time">⏰ ${t.time}</div>` : ''}
      </div>
      <button class="day-task-del" onclick="deleteTask('${dateStr}',${t.id}); renderModalTasks('${dateStr}'); updateStats();">🗑</button>
    </div>
  `).join('');
}

function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ── Stats ──
function updateStats() {
  let total = 0, done = 0;
  Object.values(tasks).forEach(list => {
    total += list.length;
    done  += list.filter(t => t.done).length;
  });
  document.getElementById('totalTasks').textContent   = total;
  document.getElementById('doneTasks').textContent    = done;
  document.getElementById('pendingTasks').textContent = total - done;
}

// ── Mini Calendar ──
function renderMiniCal() {
  const { year, month } = current;
  const first = new Date(year, month, 1).getDay();
  const days  = new Date(year, month+1, 0).getDate();
  const todayStr = formatDate(today);

  let html = `<div class="mini-cal-header">
    <span>${monthName(month).slice(0,3)} ${year}</span>
  </div>
  <div class="mini-cal-grid">
    ${DAYS.map(d => `<div class="day-name">${d[0]}</div>`).join('')}`;

  // prev month padding
  const prevDays = new Date(year, month, 0).getDate();
  for (let i = first - 1; i >= 0; i--) {
    const d = prevDays - i;
    const ds = formatDate(new Date(year, month-1, d));
    html += `<div class="mini-day other-month ${tasks[ds]?.length ? 'has-task':''}" onclick="jumpTo('${ds}')">${d}</div>`;
  }

  for (let d = 1; d <= days; d++) {
    const ds = formatDate(new Date(year, month, d));
    const cls = [
      ds === todayStr ? 'today' : '',
      ds === selectedDate ? 'selected' : '',
      tasks[ds]?.length ? 'has-task' : ''
    ].join(' ');
    html += `<div class="mini-day ${cls}" onclick="jumpTo('${ds}')">${d}</div>`;
  }

  // next month padding
  const total = first + days;
  const rem = total % 7 === 0 ? 0 : 7 - (total % 7);
  for (let d = 1; d <= rem; d++) {
    const ds = formatDate(new Date(year, month+1, d));
    html += `<div class="mini-day other-month ${tasks[ds]?.length ? 'has-task':''}" onclick="jumpTo('${ds}')">${d}</div>`;
  }

  html += '</div>';
  document.getElementById('miniCal').innerHTML = html;
}

function jumpTo(dateStr) {
  const d = parseDate(dateStr);
  current.year = d.getFullYear();
  current.month = d.getMonth();
  selectedDate = dateStr;
  render();
}

// ── Month View ──
function renderMonth() {
  const { year, month } = current;
  const first = new Date(year, month, 1).getDay();
  const days  = new Date(year, month+1, 0).getDate();
  const todayStr = formatDate(today);

  let html = `<div class="cal-weekdays">${DAYS.map(d=>`<div>${d}</div>`).join('')}</div>
  <div class="cal-days">`;

  // prev month
  const prevDays = new Date(year, month, 0).getDate();
  for (let i = first - 1; i >= 0; i--) {
    const d = prevDays - i;
    const ds = formatDate(new Date(year, month-1, d));
    html += cellHtml(ds, d, true);
  }

  for (let d = 1; d <= days; d++) {
    const ds = formatDate(new Date(year, month, d));
    html += cellHtml(ds, d, false);
  }

  // next month
  const total = first + days;
  const rem = total % 7 === 0 ? 0 : 7 - (total % 7);
  for (let d = 1; d <= rem; d++) {
    const ds = formatDate(new Date(year, month+1, d));
    html += cellHtml(ds, d, true);
  }

  html += '</div>';
  return html;
}

function cellHtml(dateStr, dayNum, otherMonth) {
  const todayStr = formatDate(today);
  const list = getTasksForDate(dateStr);
  const cls = [
    'cal-cell',
    dateStr === todayStr ? 'today' : '',
    dateStr === selectedDate ? 'selected' : '',
    otherMonth ? 'other-month' : ''
  ].join(' ');

  const MAX = 2;
  const chips = list.slice(0, MAX).map(t =>
    `<div class="task-chip ${t.done ? 'done' : t.priority}">${escHtml(t.title)}</div>`
  ).join('');
  const more = list.length > MAX ? `<div class="more-chip">+${list.length - MAX} more</div>` : '';

  return `<div class="${cls}" onclick="openModal('${dateStr}')">
    <div class="cell-date">${dayNum}</div>
    ${chips}${more}
  </div>`;
}

// ── Week View ──
function renderWeek() {
  const d = parseDate(selectedDate);
  const dow = d.getDay();
  const weekStart = new Date(d);
  weekStart.setDate(d.getDate() - dow);
  const todayStr = formatDate(today);

  let html = '<div class="week-view">';
  for (let i = 0; i < 7; i++) {
    const day = new Date(weekStart);
    day.setDate(weekStart.getDate() + i);
    const ds = formatDate(day);
    const list = getTasksForDate(ds);
    const isToday = ds === todayStr;

    const chips = list.map(t =>
      `<div class="task-chip ${t.done ? 'done' : t.priority}" onclick="event.stopPropagation(); openModal('${ds}')">${escHtml(t.title)}</div>`
    ).join('');

    html += `<div class="week-col ${isToday ? 'today' : ''}" onclick="openModal('${ds}')">
      <div class="week-col-header">
        <div class="week-day-name">${DAYS[i]}</div>
        <div class="week-day-num">${day.getDate()}</div>
      </div>
      ${chips || '<div style="color:var(--text-muted);font-size:0.72rem;text-align:center;margin-top:8px">No tasks</div>'}
    </div>`;
  }
  html += '</div>';
  return html;
}

// ── Day View ──
function renderDay() {
  const list = getTasksForDate(selectedDate);
  const d = parseDate(selectedDate);
  const label = `${DAYS[d.getDay()]}, ${monthName(d.getMonth())} ${d.getDate()}, ${d.getFullYear()}`;

  const items = list.length
    ? list.map(t => `
      <div class="day-task-item ${t.priority} ${t.done ? 'done' : ''}">
        <div class="day-task-check ${t.done ? 'checked' : ''}" onclick="toggleTask('${selectedDate}',${t.id}); render();"></div>
        <div class="day-task-info">
          <div class="day-task-title ${t.done ? 'done-text' : ''}">${escHtml(t.title)}</div>
          ${t.desc ? `<div class="day-task-desc">${escHtml(t.desc)}</div>` : ''}
          ${t.time ? `<div class="day-task-time">⏰ ${t.time}</div>` : ''}
        </div>
        <button class="day-task-del" onclick="deleteTask('${selectedDate}',${t.id}); render();">🗑</button>
      </div>`).join('')
    : '<div class="empty-state">No tasks for this day.<br>Use the sidebar to add one.</div>';

  return `<div class="day-view">
    <div class="day-view-header">${label}</div>
    ${items}
  </div>`;
}

// ── Main Render ──
function render() {
  document.getElementById('monthYear').textContent = `${monthName(current.month)} ${current.year}`;
  renderMiniCal();
  updateStats();

  const grid = document.getElementById('calendarGrid');
  if (view === 'month')      grid.innerHTML = renderMonth();
  else if (view === 'week')  grid.innerHTML = renderWeek();
  else                       grid.innerHTML = renderDay();
}

// ── Keyboard shortcuts ──
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
  if (e.key === 'ArrowLeft'  && !e.target.matches('input,textarea')) changeMonth(-1);
  if (e.key === 'ArrowRight' && !e.target.matches('input,textarea')) changeMonth(1);
});

// ── Enter to add task ──
document.getElementById('taskTitle').addEventListener('keydown', e => {
  if (e.key === 'Enter') addTask();
});

// ── Init ──
render();
