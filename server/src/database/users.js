import bcrypt from 'bcryptjs';
import database from './database.js';

export const passwordCost = 12;
export const findUser = database.prepare('SELECT id, username, role, password_hash FROM users WHERE username = ?');
const insertUser = database.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)');
const insertDemoUser = database.prepare('INSERT OR IGNORE INTO users (username, password_hash, role) VALUES (?, ?, ?)');
const updatePassword = database.prepare('UPDATE users SET password_hash = ? WHERE id = ?');
const removeUserSessions = database.prepare('DELETE FROM sessions WHERE user_id = ?');

export function normalizeUsername(value) {
  if (typeof value !== 'string') return null;
  const username = value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(username)) return null;
  return username;
}

export function isValidPassword(value) {
  return typeof value === 'string' &&
    value.length > 0 &&
    !/[\r\n]/.test(value) &&
    Buffer.byteLength(value, 'utf8') <= 72;
}

export function createUser(username, password, role) {
  const passwordHash = bcrypt.hashSync(password, passwordCost);
  insertUser.run(username, passwordHash, role);
}

export function seedDemoUsers() {
  const demoUsers = [
    { username: 'admin', role: 'admin', password: 'Admin123!' },
    { username: 'user', role: 'user', password: 'User123!' }
  ];

  for (const { username, role, password } of demoUsers) {
    if (!findUser.get(username)) {
      insertDemoUser.run(username, bcrypt.hashSync(password, passwordCost), role);
    }
  }
}

const changePassword = database.transaction((id, passwordHash) => {
  updatePassword.run(passwordHash, id);
  removeUserSessions.run(id);
});

export function setPassword(id, password) {
  changePassword(id, bcrypt.hashSync(password, passwordCost));
}

// isValidPassword sjekker bytegrensen til bcrypt slik at lange passord ikke blir kuttet.
// changePassword bytter passord og sletter kontoens økter i samme transaksjon.
