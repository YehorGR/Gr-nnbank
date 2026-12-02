import { readFileSync } from 'node:fs';
import { createUser, findUser, isValidPassword, normalizeUsername, setPassword } from './users.js';

function run() {
  const [action, suppliedUsername, role, ...extra] = process.argv.slice(2);
  const username = normalizeUsername(suppliedUsername);
  if (!username || extra.length > 0) {
    throw new Error('Oppgi et gyldig brukernavn med bokstaver a–z, tall, punktum, understrek eller bindestrek.');
  }
  if (action === 'create-user' && role !== 'admin' && role !== 'user') {
    throw new Error('Velg rollen admin eller user.');
  }
  if (action !== 'create-user' && (action !== 'set-password' || role !== undefined)) {
    throw new Error('Bruk create-user <brukernavn> <admin|user> eller set-password <brukernavn>.');
  }

  const existingUser = findUser.get(username);
  if (action === 'create-user' && existingUser) throw new Error('Brukernavnet finnes allerede.');
  if (action === 'set-password' && !existingUser) throw new Error('Brukernavnet finnes ikke.');

  const password = readFileSync(0, 'utf8').replace(/\r?\n$/, '');
  if (!isValidPassword(password) || Array.from(password).length < 12) {
    throw new Error('Passordet må ha minst 12 tegn, maks 72 byte og ingen linjeskift.');
  }

  if (action === 'create-user') {
    createUser(username, password, role);
    console.log(`Opprettet ${username} med rollen ${role}.`);
  } else {
    setPassword(existingUser.id, password);
    console.log(`Passordet til ${username} er endret. Kontoens økter er avsluttet.`);
  }
}

try {
  run();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

// readFileSync(0, ...) leser passordet fra standard inn. Passordet sendes ikke som et argument.
