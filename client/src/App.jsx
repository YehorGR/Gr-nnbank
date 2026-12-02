import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchCurrentUser, logout } from './api/ticketsApi.js';
import LoginForm from './components/LoginForm.jsx';
import TicketWorkspace from './components/TicketWorkspace.jsx';

const SESSION_KEY = 'gronnbank.helpdesk.token';

function readToken() {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function storeToken(token) {
  try {
    if (token) sessionStorage.setItem(SESSION_KEY, token);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Innlogging fungerer i minnet selv om nettleseren har sperret øktlagring.
  }
}

export default function App() {
  const [session, setSession] = useState(() => {
    const token = readToken();
    return token ? { token, user: null } : null;
  });
  const activeToken = useRef(session?.token);
  const [notice, setNotice] = useState('');
  const [restoreError, setRestoreError] = useState('');
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const endSession = useCallback((message = '') => {
    activeToken.current = null;
    storeToken(null);
    setSession(null);
    setRestoreError('');
    setNotice(message);
  }, []);

  useEffect(() => {
    if (!session || session.user) return;

    const { token } = session;
    const controller = new AbortController();
    fetchCurrentUser(token, controller.signal)
      .then(({ user }) => {
        if (!controller.signal.aborted) setSession({ token, user });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error.status === 401) {
          endSession('Økten er utløpt. Logg inn igjen.');
        } else {
          setRestoreError(error.message);
        }
      });

    return () => controller.abort();
  }, [session, restoreAttempt, endSession]);

  function handleLogin(result) {
    activeToken.current = result.token;
    storeToken(result.token);
    setNotice('');
    setSession(result);
  }

  const handleExpired = useCallback((token) => {
    if (activeToken.current === token) endSession('Økten er utløpt. Logg inn igjen.');
  }, [endSession]);

  async function handleLogout() {
    const token = session.token;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    setIsLoggingOut(true);
    let message = 'Du er logget ut.';

    try {
      await logout(token, controller.signal);
    } catch (error) {
      if (error.status !== 401) message = 'Du er logget ut her, men serveren kunne ikke bekrefte utloggingen.';
    } finally {
      clearTimeout(timeout);
      setIsLoggingOut(false);
      if (activeToken.current === token) endSession(message);
    }
  }

  if (!session?.user) {
    return (
      <LoginForm
        onLogin={handleLogin}
        notice={notice}
        isRestoring={Boolean(session)}
        restoreError={restoreError}
        onRetry={() => {
          setRestoreError('');
          setRestoreAttempt((attempt) => attempt + 1);
        }}
        onCancelRestore={() => endSession()}
      />
    );
  }

  return (
    <TicketWorkspace
      key={session.token}
      session={session}
      onExpired={handleExpired}
      onLogout={handleLogout}
      isLoggingOut={isLoggingOut}
    />
  );
}

// sessionStorage husker tokenet ved oppdatering i samme fane. /api/auth/me kontrollerer
// økten og rollen før saksoversikten vises. En ny økt får sin egen TicketWorkspace.
