import database from '../database/database.js';
import { ticketOptions } from '../config/ticketOptions.js';

const findTicket = database.prepare('SELECT * FROM tickets WHERE id = ?');
const ticketOrder = "ORDER BY CASE status WHEN 'Lukket' THEN 1 ELSE 0 END, created_at DESC, id DESC";
const listTickets = database.prepare(`SELECT * FROM tickets ${ticketOrder}`);
const listOwnTickets = database.prepare(`SELECT * FROM tickets WHERE created_by = ? ${ticketOrder}`);
const insertTicket = database.prepare(`
  INSERT INTO tickets (title, description, requester, category, priority, status, created_by)
  VALUES (@title, @description, @requester, @category, @priority, @status, @createdBy)
  RETURNING *
`);
const updateTicket = database.prepare(`
  UPDATE tickets SET
    title = @title, description = @description, requester = @requester,
    category = @category, priority = @priority, status = @status,
    updated_at = datetime('now')
  WHERE id = @id
  RETURNING *
`);
const closeTicket = database.prepare(`
  UPDATE tickets SET status = 'Lukket', updated_at = datetime('now') WHERE id = ? AND status <> 'Lukket'
  RETURNING *
`);
const ticketNotFound = { error: 'Saken ble ikke funnet.' };
const invalidTicketId = { error: 'Ugyldig saksnummer.' };

function validateTicket(body) {
  const { title, requester, category, priority, status, description = '' } = body;
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 120) {
    return { error: 'Tittelen må ha mellom 1 og 120 tegn.' };
  }
  if (typeof requester !== 'string' || !requester.trim() || requester.trim().length > 100) {
    return { error: 'Innmelder må ha mellom 1 og 100 tegn.' };
  }
  if (typeof description !== 'string' || description.trim().length > 2000) {
    return { error: 'Beskrivelsen kan ha maks 2000 tegn.' };
  }
  if (!ticketOptions.categories.includes(category)) return { error: 'Ugyldig kategori.' };
  if (!ticketOptions.priorities.includes(priority)) return { error: 'Ugyldig prioritet.' };
  if (!ticketOptions.statuses.includes(status)) return { error: 'Ugyldig status.' };

  return { ticket: { title: title.trim(), requester: requester.trim(), description: description.trim(), category, priority, status } };
}

function getValidId(value) {
  if (!/^[0-9]+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function getTicketOptions(_request, response) {
  return response.json(ticketOptions);
}

export function getAllTickets(request, response) {
  if (request.user.role === 'admin') return response.json(listTickets.all());
  return response.json(listOwnTickets.all(request.user.id));
}

export function getTicket(request, response) {
  const id = getValidId(request.params.id);
  if (!id) return response.status(400).json(invalidTicketId);
  const ticket = findTicket.get(id);
  if (!ticket || (request.user.role !== 'admin' && ticket.created_by !== request.user.id)) {
    return response.status(404).json(ticketNotFound);
  }
  return response.json(ticket);
}

export function createTicket(request, response) {
  const body = request.body ?? {};
  const { id, role, username } = request.user;
  let requester = username;
  let status = 'Åpen';
  if (role === 'admin') {
    if (body.requester !== undefined) requester = body.requester;
    if (body.status !== undefined) status = body.status;
  }

  const result = validateTicket({ ...body, requester, status });
  if (result.error) return response.status(400).json({ error: result.error });
  const ticket = insertTicket.get({ ...result.ticket, createdBy: id });
  return response.status(201).json(ticket);
}

export function editTicket(request, response) {
  const id = getValidId(request.params.id);
  if (!id) return response.status(400).json(invalidTicketId);
  if (!findTicket.get(id)) return response.status(404).json(ticketNotFound);
  const result = validateTicket(request.body ?? {});
  if (result.error) return response.status(400).json({ error: result.error });
  const ticket = updateTicket.get({ ...result.ticket, id });
  if (!ticket) return response.status(404).json(ticketNotFound);
  return response.json(ticket);
}

export function finishTicket(request, response) {
  const id = getValidId(request.params.id);
  if (!id) return response.status(400).json(invalidTicketId);
  const ticket = closeTicket.get(id) ?? findTicket.get(id);
  if (!ticket) return response.status(404).json(ticketNotFound);
  return response.json(ticket);
}

// listOwnTickets bruker kontoens ID. Feltet requester er navnet som vises i sakslisten.
// createTicket henter eieren fra økten. editTicket lar administratoren endre visningsnavnet.
// closeTicket oppdaterer tidspunktet første gang saken lukkes.
