const TICKETS_URL = '/api/tickets';

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function sendRequest(url, { token, method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(url, { method, headers, body: JSON.stringify(body), signal });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Ingen kontakt med serveren. Kontroller forbindelsen og prøv igjen.', 0);
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.error || 'Serveren kunne ikke fullføre forespørselen. Prøv igjen.', response.status);
  }
  if (data === null) {
    throw new ApiError('Serveren svarte i et uventet format. Prøv igjen.', response.status);
  }

  return data;
}

export function login(username, password) {
  return sendRequest('/api/auth/login', { method: 'POST', body: { username, password } });
}

export function fetchCurrentUser(token, signal) {
  return sendRequest('/api/auth/me', { token, signal });
}

export function logout(token, signal) {
  return sendRequest('/api/auth/logout', { token, method: 'POST', signal });
}

export function fetchTicketOptions(signal) {
  return sendRequest(`${TICKETS_URL}/options`, { signal });
}

export function fetchTickets(token, signal) {
  return sendRequest(TICKETS_URL, { token, signal });
}

export function addTicket(token, ticket) {
  return sendRequest(TICKETS_URL, { token, method: 'POST', body: ticket });
}

export function saveTicket(token, id, ticket) {
  return sendRequest(`${TICKETS_URL}/${id}`, { token, method: 'PUT', body: ticket });
}

export function closeTicket(token, id) {
  return sendRequest(`${TICKETS_URL}/${id}/close`, { token, method: 'PATCH' });
}

// sendRequest legger JWT i Authorization-headeren for endepunkter som krever innlogging.
// Vite videresender /api under utvikling. Express serverer samme adresse i produksjon.
