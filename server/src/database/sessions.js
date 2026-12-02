import database from './database.js';

const deleteExpired = database.prepare('DELETE FROM sessions WHERE expires_at <= ?');
const insertSession = database.prepare(`
  INSERT INTO sessions (id, user_id, expires_at)
  SELECT @id, id, @expiresAt FROM users WHERE id = @userId AND password_hash = @passwordHash
`);
const findSessionUser = database.prepare(`
  SELECT users.id, users.username, users.role
  FROM sessions JOIN users ON users.id = sessions.user_id
  WHERE sessions.id = ? AND sessions.user_id = ? AND sessions.expires_at > ?
`);
const deleteSession = database.prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?');

export const createSession = database.transaction((session, now) => {
  deleteExpired.run(now);
  return insertSession.run(session).changes === 1;
});

export function getSessionUser(sessionId, userId, now) {
  return findSessionUser.get(sessionId, userId, now);
}

export function removeSession(sessionId, userId) {
  deleteSession.run(sessionId, userId);
}

// createSession sjekker det verifiserte passordet i databasen på nytt før økten opprettes.
// Et passordbytte som skjer mens innloggingen pågår, gir dermed ingen ny økt med det gamle passordet.
