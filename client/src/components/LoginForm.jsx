import { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { login } from '../api/ticketsApi.js';
import Brand from './Brand.jsx';

export default function LoginForm({ onLogin, notice, isRestoring, restoreError, onRetry, onCancelRestore }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (!username.trim()) {
      setError('Fyll inn brukernavnet ditt.');
      return;
    }
    setIsSubmitting(true);
    try {
      const session = await login(username.trim(), password);
      onLogin(session);
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="login-layout">
      <section className="login-brand" aria-labelledby="login-brand-title">
        <Brand />
        <div className="login-intro">
          <h1 id="login-brand-title">IT-brukerstøtte</h1>
          <p>Meld inn IT-problemer og følg status på sakene dine.</p>
        </div>
        <div className="login-motif" aria-hidden="true" />
      </section>

      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-content">
          {isRestoring ? (
            <>
              <h2 id="login-title">Kontrollerer innlogging</h2>
              {restoreError ? <p className="feedback feedback-error" role="alert">{restoreError}</p>
                : <p className="muted" role="status">Vent mens vi sjekker økten din.</p>}
              <div className="restore-actions">
                {restoreError && <button className="button button-primary" onClick={onRetry}>Prøv igjen</button>}
                <button className="button button-secondary" onClick={onCancelRestore}>Til innlogging</button>
              </div>
            </>
          ) : (
            <>
              <h2 id="login-title">Logg inn</h2>
              <p className="muted">Bruk kontoen du har fått av IT-avdelingen.</p>
              {notice && !error && <p className="feedback feedback-info" role="status">{notice}</p>}
              <form className="login-form" onSubmit={handleSubmit}>
                <label className="field">
                  Brukernavn
                  <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false}
                    value={username} onChange={(event) => setUsername(event.target.value)} required />
                </label>
                <label className="field" htmlFor="login-password">Passord</label>
                <div className="password-field">
                  <input id="login-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password"
                    value={password} onChange={(event) => setPassword(event.target.value)} required />
                  <button
                    className="password-toggle"
                    type="button"
                    aria-label={showPassword ? 'Skjul passord' : 'Vis passord'}
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                  </button>
                </div>
                {error && <p className="feedback feedback-error" role="alert">{error}</p>}
                <button type="submit" className="button button-primary login-submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Logger inn …' : 'Logg inn'}
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
