// ── Elements ──────────────────────────────────────────────
const form           = document.getElementById('loginForm');
const usernameInput  = document.getElementById('username');
const passwordInput  = document.getElementById('password');
const usernameError  = document.getElementById('usernameError');
const passwordError  = document.getElementById('passwordError');
const statusMsg      = document.getElementById('statusMsg');
const togglePassword = document.getElementById('togglePassword');
const resetBtn       = document.getElementById('resetBtn');
const usersBody      = document.getElementById('usersBody');

// ── SQLite DB (sql.js) ────────────────────────────────────
let db;

const DB_KEY = 'login_sqljs_db'; // localStorage key for persistence

async function initDB() {
  const SQL = await initSqlJs({
    // wasm file served from the same CDN
    locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.2/${file}`
  });

  // Try to restore a previously saved DB from localStorage
  const saved = localStorage.getItem(DB_KEY);
  if (saved) {
    const buf = Uint8Array.from(atob(saved), c => c.charCodeAt(0));
    db = new SQL.Database(buf);
  } else {
    db = new SQL.Database();
  }

  // Create users table if it doesn't exist
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      username   TEXT    NOT NULL UNIQUE,
      password   TEXT    NOT NULL,
      created_at TEXT    NOT NULL
    );
  `);

  saveDB();
  renderUsers();
}

/** Persist the in-memory DB to localStorage as base64 */
function saveDB() {
  const data   = db.export();
  const base64 = btoa(String.fromCharCode(...data));
  localStorage.setItem(DB_KEY, base64);
}

/** Insert or verify a user */
function loginOrRegister(username, password) {
  // Check if user exists
  const result = db.exec(
    `SELECT id, password FROM users WHERE username = ?`, [username]
  );

  if (result.length === 0) {
    // New user — register
    db.run(
      `INSERT INTO users (username, password, created_at) VALUES (?, ?, ?)`,
      [username, password, new Date().toLocaleString()]
    );
    saveDB();
    renderUsers();
    return { ok: true, message: `Account created! Welcome, ${username}.` };
  } else {
    // Existing user — verify password
    const storedPassword = result[0].values[0][1];
    if (storedPassword === password) {
      return { ok: true, message: `Welcome back, ${username}! Login successful.` };
    } else {
      return { ok: false, message: 'Incorrect password. Please try again.' };
    }
  }
}

/** Render the users table from the DB */
function renderUsers() {
  const result = db.exec(`SELECT id, username, created_at FROM users ORDER BY id`);

  if (!result.length || !result[0].values.length) {
    usersBody.innerHTML = `<tr><td colspan="3" class="empty-row">No users yet.</td></tr>`;
    return;
  }

  usersBody.innerHTML = result[0].values.map(([id, uname, created]) => `
    <tr>
      <td>${id}</td>
      <td>${escapeHtml(uname)}</td>
      <td>${escapeHtml(created)}</td>
    </tr>
  `).join('');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// ── UI Interactions ───────────────────────────────────────

togglePassword.addEventListener('click', () => {
  const isPassword = passwordInput.type === 'password';
  passwordInput.type = isPassword ? 'text' : 'password';
  togglePassword.textContent = isPassword ? '🙈' : '👁';
});

usernameInput.addEventListener('input', () => clearError(usernameInput, usernameError));
passwordInput.addEventListener('input', () => clearError(passwordInput, passwordError));

resetBtn.addEventListener('click', () => {
  clearError(usernameInput, usernameError);
  clearError(passwordInput, passwordError);
  statusMsg.textContent = '';
  statusMsg.className = 'status-msg';
});

form.addEventListener('submit', (e) => {
  e.preventDefault();

  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  let valid = true;

  if (!username) {
    showError(usernameInput, usernameError, 'Username is required.');
    valid = false;
  }

  if (!password) {
    showError(passwordInput, passwordError, 'Password is required.');
    valid = false;
  } else if (password.length < 6) {
    showError(passwordInput, passwordError, 'Password must be at least 6 characters.');
    valid = false;
  }

  if (!valid) return;

  const { ok, message } = loginOrRegister(username, password);
  statusMsg.textContent = message;
  statusMsg.className = `status-msg ${ok ? 'success' : 'error'}`;
});

// ── Helpers ───────────────────────────────────────────────

function showError(input, errorEl, message) {
  input.classList.add('invalid');
  errorEl.textContent = message;
}

function clearError(input, errorEl) {
  input.classList.remove('invalid');
  errorEl.textContent = '';
}

// ── Boot ──────────────────────────────────────────────────
initDB();
