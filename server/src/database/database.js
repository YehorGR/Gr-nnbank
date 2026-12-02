import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const currentFolder = dirname(fileURLToPath(import.meta.url));
const dataFolder = join(currentFolder, '..', '..', 'data');
const databasePath = resolve(process.env.HELPDESK_DB_PATH || join(dataFolder, 'helpdesk.sqlite'));
mkdirSync(dirname(databasePath), { recursive: true });

const database = new Database(databasePath);
database.pragma('journal_mode = WAL');
database.pragma('foreign_keys = ON');

const migrate = database.transaction(() => {
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'user'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      requester TEXT NOT NULL,
      category TEXT NOT NULL,
      priority TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_by INTEGER REFERENCES users(id)
    );
  `);

  const columns = database.pragma('table_info(tickets)');
  if (!columns.some((column) => column.name === 'created_by')) {
    database.exec('ALTER TABLE tickets ADD COLUMN created_by INTEGER REFERENCES users(id)');
  }

  database.exec(`
    CREATE INDEX IF NOT EXISTS tickets_created_by ON tickets (created_by);
    CREATE INDEX IF NOT EXISTS sessions_expires_at ON sessions (expires_at);
  `);
});

migrate.immediate();

export default database;

// migrate legger til brukere, økter og eierskap i den eksisterende databasen.
// Gamle saker får tomt eierskap fordi innmelderfeltet bare inneholder et visningsnavn.
