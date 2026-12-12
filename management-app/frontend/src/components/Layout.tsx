import React, { useRef } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useConfirmDialog } from '../contexts/ConfirmContext';
import { api } from '../services/api';
import { hostPrefix } from '../utils/host';
import { ConfirmModal } from './ConfirmModal';
import { Icon } from './Icon';
import './Layout.css';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { dialog, handleConfirm, handleCancel } = useConfirmDialog();
  const navigate = useNavigate();
  const menuRef = useRef<HTMLDivElement>(null);

  if (!isAuthenticated) {
    return <>{children}</>;
  }

  const themeLabel = theme === 'light' ? 'Dark mode' : 'Light mode';

  const handleLogout = () => {
    // Log out here even when the server cannot be reached.
    api.logout().catch(() => {});
    logout();
    navigate('/login');
  };

  return (
    <div className="layout">
      <header className="header">
        <div className="brand">
          <strong>Outline Manager</strong>
          <span className="muted">{hostPrefix}</span>
        </div>

        {/* In the header on wide screens, a floating pill on phones. */}
        <nav className="nav" aria-label="Main">
          <NavLink to="/clients" className="nav-item">
            <Icon name="clients" size={22} />
            <span className="nav-label">Clients</span>
          </NavLink>
          <NavLink to="/usage" className="nav-item">
            <Icon name="usage" size={22} />
            <span className="nav-label">Usage</span>
          </NavLink>
          <button type="button" className="nav-item nav-more" popoverTarget="more-menu" aria-label="More">
            <Icon name="more" size={22} />
          </button>
        </nav>

        <div className="header-actions">
          <button type="button" className="nav-item" onClick={toggleTheme}>
            <Icon name="theme" />
            {themeLabel}
          </button>
          <button type="button" className="nav-item" onClick={handleLogout}>
            <Icon name="logout" />
            Log out
          </button>
        </div>
      </header>

      <div
        ref={menuRef}
        id="more-menu"
        className="more-menu"
        popover="auto"
        onClick={() => menuRef.current?.hidePopover()}
      >
        <button type="button" onClick={toggleTheme}>
          <Icon name="theme" />
          {themeLabel}
        </button>
        <button type="button" onClick={handleLogout}>
          <Icon name="logout" />
          Log out
        </button>
      </div>

      <main className="main-content">{children}</main>

      {dialog.isOpen && (
        <ConfirmModal
          title={dialog.options.title ?? 'Confirm'}
          message={dialog.options.message}
          confirmLabel={dialog.options.confirmLabel}
          cancelLabel={dialog.options.cancelLabel}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      )}
    </div>
  );
};
