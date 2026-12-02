import { LogOut } from 'lucide-react';
import Brand from './Brand.jsx';

export default function Header({ user, onLogout, isLoggingOut }) {
  const role = user.role === 'admin' ? 'Administrator' : 'Medarbeider';

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="topbar-product">
          <Brand />
          <span className="topbar-service">IT-brukerstøtte</span>
        </div>
        <div className="topbar-account">
          <div className="account-info">
            <strong>{user.username}</strong>
            <span>{role}</span>
          </div>
          <button className="button button-outline" onClick={onLogout} disabled={isLoggingOut}>
            <LogOut size={17} aria-hidden="true" />
            {isLoggingOut ? 'Logger ut …' : 'Logg ut'}
          </button>
        </div>
      </div>
    </header>
  );
}

// Header viser den innloggede kontoen. App utfører selve utloggingen.
