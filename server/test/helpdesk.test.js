import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const serverFolder = fileURLToPath(new URL('..', import.meta.url));
const tempFolder = mkdtempSync(join(tmpdir(), 'gronnbank-api-'));
const databasePath = join(tempFolder, 'helpdesk.sqlite');
const testEnv = {
  ...process.env,
  NODE_ENV: 'production',
  HELPDESK_DB_PATH: databasePath,
  HELPDESK_DEMO_ACCOUNTS: '1',
  JWT_SECRET: randomBytes(32).toString('hex')
};

const legacyId = 12;
const legacyTitle = 'Sak fra forrige versjon';
const userTicketInput = {
  title: 'Skjermen flimrer',
  description: 'Problemet oppstår etter innlogging.',
  category: 'Maskinvare',
  priority: 'Normal'
};

let server;
let origin;
let admin;
let user;
let secondUser;
let userTicket;
let adminTicket;

function createLegacyDatabase() {
  const database = new Database(databasePath);
  try {
    database.pragma('journal_mode = WAL');
    database.exec(`
      CREATE TABLE tickets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        requester TEXT NOT NULL,
        category TEXT NOT NULL,
        priority TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `);
    database.prepare(`
      INSERT INTO tickets (id, title, description, requester, category, priority, status)
      VALUES (?, ?, 'Fra SQLite før innlogging ble lagt til', 'Tidligere innmelder', 'Annet', 'Lav', 'Åpen')
    `).run(legacyId, legacyTitle);
  } finally {
    database.close();
  }
}

async function startServer(env = testEnv) {
  const entry = `
    import app from './src/app.js';
    const server = app.listen(0, '127.0.0.1', () => {
      console.log('GRONNBANK_TEST_PORT=' + server.address().port);
    });
  `;
  const child = spawn(process.execPath, ['--input-type=module', '-e', entry], {
    cwd: serverFolder,
    env,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  server = child;

  await new Promise((resolve, reject) => {
    const lines = createInterface({ input: child.stdout });
    let stderr = '';

    function finish(error) {
      clearTimeout(timeout);
      lines.close();
      child.removeListener('error', handleError);
      child.removeListener('exit', handleExit);
      if (error) reject(error);
      else resolve();
    }

    function handleError(error) {
      finish(error);
    }

    function handleExit(code) {
      finish(new Error(`Testserveren avsluttet med kode ${code}.\n${stderr}`));
    }

    const timeout = setTimeout(() => {
      finish(new Error(`Testserveren startet ikke innen fristen.\n${stderr}`));
    }, 15_000);
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.once('error', handleError);
    child.once('exit', handleExit);
    lines.on('line', (line) => {
      const address = /^GRONNBANK_TEST_PORT=(\d+)$/.exec(line);
      if (address) {
        origin = `http://127.0.0.1:${address[1]}`;
        finish();
      }
    });
  });
}

async function stopServer() {
  if (server?.pid && server.exitCode === null && server.signalCode === null) {
    const exited = once(server, 'exit');
    server.kill();
    await exited;
  }
  server = undefined;
}

async function request(path, { method = 'GET', token, body, rawBody } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined || rawBody !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${origin}/api${path}`, {
    method,
    headers,
    body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
    signal: AbortSignal.timeout(10_000)
  });
  const content = await response.text();
  const isJson = response.headers.get('content-type')?.includes('application/json') ?? false;
  return { status: response.status, isJson, data: content && isJson ? JSON.parse(content) : content };
}

function expectError(response, status) {
  assert.equal(response.status, status);
  assert.equal(response.isJson, true);
  assert.equal(typeof response.data.error, 'string');
  assert.ok(response.data.error.length > 0);
}

async function login(username, password, role) {
  const response = await request('/auth/login', { method: 'POST', body: { username, password } });
  assert.equal(response.status, 200);
  assert.equal(response.isJson, true);
  const { token, user: account } = response.data;
  assert.equal(typeof token, 'string');
  assert.ok(token.length > 0);
  assert.ok(Number.isSafeInteger(account.id));
  assert.deepEqual(account, { id: account.id, username, role });
  return { token, account };
}

// Testserveren bruker en egen database og en ledig port på loopback.
before(async () => {
  createLegacyDatabase();
  await startServer();
});

after(async () => {
  await stopServer();
  rmSync(tempFolder, { recursive: true, force: true });
});

test('Helsesjekken svarer uten innlogging', async () => {
  const response = await request('/health');
  assert.equal(response.status, 200);
  assert.equal(response.isJson, true);
  assert.equal(response.data.status, 'ok');
});

test('Skjemaet kan hente kategorier, prioriteter og statuser', async () => {
  const response = await request('/tickets/options');
  assert.equal(response.status, 200);
  assert.deepEqual(response.data, {
    categories: ['Maskinvare', 'Programvare', 'Nettverk', 'Tilgang', 'Annet'],
    priorities: ['Lav', 'Normal', 'Høy'],
    statuses: ['Åpen', 'Pågår', 'Lukket']
  });
});

test('Ukjente API-ruter svarer med JSON og 404', async () => {
  expectError(await request('/finnes-ikke'), 404);
});

test('Innlogging avviser manglende felt og feil passord', async () => {
  expectError(await request('/auth/login', { method: 'POST', body: {} }), 400);
  expectError(await request('/auth/login', {
    method: 'POST',
    body: { username: 'user', password: 'FeilPassord' }
  }), 401);
});

test('Ugyldig JSON og for stor JSON-forespørsel gir klientfeil', async () => {
  expectError(await request('/auth/login', { method: 'POST', rawBody: '{"username":' }), 400);
  expectError(await request('/auth/login', { method: 'POST', body: { note: 'x'.repeat(33_000) } }), 413);
});

test('Saksruter og sesjonsruter krever gyldig innlogging', async () => {
  expectError(await request('/auth/me'), 401);
  expectError(await request('/auth/logout', { method: 'POST' }), 401);
  expectError(await request('/tickets', { token: 'ugyldig-okt' }), 401);
  expectError(await request('/tickets'), 401);
  expectError(await request(`/tickets/${legacyId}`), 401);
  expectError(await request('/tickets', { method: 'POST', body: userTicketInput }), 401);
  expectError(await request(`/tickets/${legacyId}`, { method: 'PUT', body: userTicketInput }), 401);
  expectError(await request(`/tickets/${legacyId}/close`, { method: 'PATCH' }), 401);
});

test('Begge demokontoene får riktig rolle og kan hente egen profil', async () => {
  admin = await login('admin', 'Admin123!', 'admin');
  user = await login('user', 'User123!', 'user');
  assert.notEqual(admin.account.id, user.account.id);
  for (const session of [admin, user]) {
    const response = await request('/auth/me', { token: session.token });
    assert.equal(response.status, 200);
    assert.deepEqual(response.data, { user: session.account });
  }
});

test('Eksisterende sak overlever migrering og er synlig for admin', async () => {
  const list = await request('/tickets', { token: admin.token });
  assert.equal(list.status, 200);
  assert.deepEqual(list.data.map((item) => item.id), [legacyId]);

  const detail = await request(`/tickets/${legacyId}`, { token: admin.token });
  assert.equal(detail.status, 200);
  assert.equal(detail.data.title, legacyTitle);
  assert.equal(detail.data.requester, 'Tidligere innmelder');
  assert.equal(detail.data.status, 'Åpen');

  const userList = await request('/tickets', { token: user.token });
  assert.equal(userList.status, 200);
  assert.deepEqual(userList.data, []);
  expectError(await request(`/tickets/${legacyId}`, { token: user.token }), 404);
});

test('Bruker kan opprette og åpne sin egen sak', async () => {
  const created = await request('/tickets', { method: 'POST', token: user.token, body: userTicketInput });
  assert.equal(created.status, 201);
  userTicket = created.data;
  assert.ok(userTicket.id > legacyId);
  for (const [field, value] of Object.entries(userTicketInput)) {
    assert.equal(userTicket[field], value);
  }
  assert.equal(userTicket.requester, 'user');
  assert.equal(userTicket.status, 'Åpen');

  const detail = await request(`/tickets/${userTicket.id}`, { token: user.token });
  assert.equal(detail.status, 200);
  assert.deepEqual(detail.data, userTicket);
  const list = await request('/tickets', { token: user.token });
  assert.equal(list.status, 200);
  assert.deepEqual(list.data, [userTicket]);
});

test('Admin kan melde inn en sak på vegne av en annen', async () => {
  const created = await request('/tickets', {
    method: 'POST',
    token: admin.token,
    body: { ...userTicketInput, title: 'Nettverkssak fra IT', requester: 'IT-vakt', status: 'Pågår' }
  });
  assert.equal(created.status, 201);
  adminTicket = created.data;
  assert.equal(adminTicket.requester, 'IT-vakt');
  assert.equal(adminTicket.status, 'Pågår');

  const adminList = await request('/tickets', { token: admin.token });
  assert.equal(adminList.status, 200);
  assert.deepEqual(adminList.data.map((item) => item.id), [adminTicket.id, userTicket.id, legacyId]);
  expectError(await request(`/tickets/${adminTicket.id}`, { token: user.token }), 404);
});

test('Bruker kan ikke redigere eller lukke saker', async () => {
  expectError(await request(`/tickets/${userTicket.id}`, {
    method: 'PUT',
    token: user.token,
    body: { ...userTicketInput, title: 'Endret tittel' }
  }), 403);
  expectError(await request(`/tickets/${userTicket.id}/close`, { method: 'PATCH', token: user.token }), 403);
  const detail = await request(`/tickets/${userTicket.id}`, { token: user.token });
  assert.deepEqual(detail.data, userTicket);
});

test('API-et avviser manglende saksdata, ugyldige valg og ukjente saksnumre', async () => {
  for (const input of [
    { ...userTicketInput, title: '  ' },
    { ...userTicketInput, category: 'Ukjent' },
    { ...userTicketInput, priority: 'Ukjent' }
  ]) {
    expectError(await request('/tickets', { method: 'POST', token: user.token, body: input }), 400);
  }
  expectError(await request(`/tickets/${userTicket.id}`, {
    method: 'PUT',
    token: admin.token,
    body: { ...userTicket, status: 'Ukjent' }
  }), 400);
  expectError(await request('/tickets/ingen', { token: admin.token }), 400);
  expectError(await request('/tickets/0', { method: 'PUT', token: admin.token, body: userTicket }), 400);
  expectError(await request('/tickets/-1/close', { method: 'PATCH', token: admin.token }), 400);
  expectError(await request('/tickets/999999', { token: admin.token }), 404);
  expectError(await request('/tickets/999999', { method: 'PUT', token: admin.token, body: userTicket }), 404);
  expectError(await request('/tickets/999999/close', { method: 'PATCH', token: admin.token }), 404);
});

test('Admin kan redigere en sak og innmelderen beholder tilgangen', async () => {
  const edited = await request(`/tickets/${userTicket.id}`, {
    method: 'PUT',
    token: admin.token,
    body: { ...userTicket, title: 'Skjermen må sjekkes', requester: 'Resepsjon', priority: 'Høy', status: 'Pågår' }
  });
  assert.equal(edited.status, 200);
  assert.equal(edited.data.id, userTicket.id);
  assert.equal(edited.data.title, 'Skjermen må sjekkes');
  assert.equal(edited.data.requester, 'Resepsjon');
  assert.equal(edited.data.priority, 'Høy');
  assert.equal(edited.data.status, 'Pågår');
  userTicket = edited.data;

  const userDetail = await request(`/tickets/${userTicket.id}`, { token: user.token });
  assert.equal(userDetail.status, 200);
  assert.deepEqual(userDetail.data, userTicket);
});

test('Admin kan lukke saken og gjenta samme handling', async () => {
  const closed = await request(`/tickets/${userTicket.id}/close`, { method: 'PATCH', token: admin.token });
  assert.equal(closed.status, 200);
  assert.equal(closed.data.status, 'Lukket');
  userTicket = closed.data;

  const closedAgain = await request(`/tickets/${userTicket.id}/close`, { method: 'PATCH', token: admin.token });
  assert.equal(closedAgain.status, 200);
  assert.deepEqual(closedAgain.data, userTicket);

  const list = await request('/tickets', { token: admin.token });
  assert.deepEqual(list.data.map((item) => item.id), [adminTicket.id, legacyId, userTicket.id]);
  const userDetail = await request(`/tickets/${userTicket.id}`, { token: user.token });
  assert.equal(userDetail.status, 200);
  assert.equal(userDetail.data.status, 'Lukket');
});

test('Utlogging avslutter JWT-økten og lar andre sesjoner leve videre', async () => {
  const otherSession = await login('user', 'User123!', 'user');
  const logout = await request('/auth/logout', { method: 'POST', token: user.token });
  assert.equal(logout.status, 204);
  assert.equal(logout.data, '');
  expectError(await request('/auth/me', { token: user.token }), 401);
  expectError(await request('/tickets', { token: user.token }), 401);

  const activeProfile = await request('/auth/me', { token: otherSession.token });
  assert.equal(activeProfile.status, 200);
  assert.deepEqual(activeProfile.data, { user: otherSession.account });
  user = otherSession;
});

function manageUsers(args, password) {
  return spawnSync(process.execPath, ['src/database/manageUsers.js', ...args], {
    cwd: serverFolder,
    env: testEnv,
    input: password + '\n',
    encoding: 'utf8',
    timeout: 10_000
  });
}

test('Konto opprettet fra kommandolinjen ser bare egne saker', async () => {
  const created = manageUsers(['create-user', 'ekstra.bruker', 'user'], 'TestPassord-1!');
  assert.equal(created.error, undefined);
  assert.equal(created.status, 0, created.stderr);
  secondUser = await login('ekstra.bruker', 'TestPassord-1!', 'user');

  const otherList = await request('/tickets', { token: secondUser.token });
  assert.equal(otherList.status, 200);
  assert.deepEqual(otherList.data, []);
  expectError(await request(`/tickets/${userTicket.id}`, { token: secondUser.token }), 404);

  const createdTicket = await request('/tickets', {
    method: 'POST',
    token: secondUser.token,
    body: { ...userTicketInput, title: 'Andre bruker melder inn en sak' }
  });
  assert.equal(createdTicket.status, 201);
  assert.equal(createdTicket.data.requester, secondUser.account.username);
  expectError(await request(`/tickets/${createdTicket.data.id}`, { token: user.token }), 404);
});

test('Passordbytte beholder kontoen og avslutter aktive økter', async () => {
  const otherSession = await login('ekstra.bruker', 'TestPassord-1!', 'user');
  const changed = manageUsers(['set-password', 'ekstra.bruker'], 'TestPassord-2!');
  assert.equal(changed.error, undefined);
  assert.equal(changed.status, 0, changed.stderr);
  expectError(await request('/auth/me', { token: secondUser.token }), 401);
  expectError(await request('/auth/me', { token: otherSession.token }), 401);
  expectError(await request('/auth/login', {
    method: 'POST',
    body: { username: 'ekstra.bruker', password: 'TestPassord-1!' }
  }), 401);

  const newSession = await login('ekstra.bruker', 'TestPassord-2!', 'user');
  assert.deepEqual(newSession.account, secondUser.account);
  const tickets = await request('/tickets', { token: newSession.token });
  assert.equal(tickets.status, 200);
  assert.equal(tickets.data.length, 1);
  assert.equal(tickets.data[0].title, 'Andre bruker melder inn en sak');
});

test('Saker, eierskap og eksisterende data finnes etter omstart', async () => {
  await stopServer();
  await startServer();
  const newAdmin = await login('admin', 'Admin123!', 'admin');
  const newUser = await login('user', 'User123!', 'user');
  assert.deepEqual(newAdmin.account, admin.account);
  assert.deepEqual(newUser.account, user.account);

  const list = await request('/tickets', { token: newAdmin.token });
  assert.equal(list.status, 200);
  assert.equal(list.data.length, 4);
  assert.equal(list.data.find((item) => item.id === legacyId)?.title, legacyTitle);
  const mine = await request('/tickets', { token: newUser.token });
  assert.equal(mine.status, 200);
  assert.deepEqual(mine.data, [userTicket]);

  const inspector = new Database(databasePath, { readonly: true });
  try {
    assert.equal(inspector.pragma('integrity_check', { simple: true }), 'ok');
  } finally {
    inspector.close();
  }
});

test('En utløpt økt avvises selv om samme bruker har en aktiv økt', async () => {
  const expiringSession = await login('user', 'User123!', 'user');
  const writer = new Database(databasePath);
  try {
    // Økten utløper med en gang i testdatabasen, så testen slipper å vente.
    writer.prepare(`
      UPDATE sessions SET expires_at = ?
      WHERE rowid = (SELECT MAX(rowid) FROM sessions WHERE user_id = ?)
    `).run(Math.floor(Date.now() / 1000) - 1, expiringSession.account.id);
  } finally {
    writer.close();
  }
  expectError(await request('/auth/me', { token: expiringSession.token }), 401);
  const active = await request('/auth/me', { token: user.token });
  assert.equal(active.status, 200);
});

test('Ny produksjonsdatabase har ingen demokontoer når de er slått av', async () => {
  await stopServer();
  await startServer({
    ...testEnv,
    HELPDESK_DB_PATH: join(tempFolder, 'production.sqlite'),
    HELPDESK_DEMO_ACCOUNTS: '0'
  });
  expectError(await request('/auth/login', {
    method: 'POST',
    body: { username: 'admin', password: 'Admin123!' }
  }), 401);
  expectError(await request('/auth/login', {
    method: 'POST',
    body: { username: 'user', password: 'User123!' }
  }), 401);
  const response = await request('/health');
  assert.equal(response.status, 200);
});

test('Produksjonsmodus krever en JWT-hemmelighet før SQLite åpnes', () => {
  const unopenedPath = join(tempFolder, 'without-secret.sqlite');
  for (const configuredSecret of ['', 'for-kort']) {
    const environment = { ...testEnv, HELPDESK_DB_PATH: unopenedPath };
    if (configuredSecret) environment.JWT_SECRET = configuredSecret;
    else delete environment.JWT_SECRET;

    const startup = spawnSync(process.execPath, ['--input-type=module', '-e', "import './src/app.js'"], {
      cwd: serverFolder,
      env: environment,
      encoding: 'utf8',
      timeout: 10_000
    });
    assert.equal(startup.error, undefined);
    assert.equal(startup.status, 1, startup.stderr);
    assert.match(startup.stderr, /JWT_SECRET/);
    assert.equal(existsSync(unopenedPath), false);
  }
});
