import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { getCurrentUserRequest, logoutRequest } from '../services/user.service';
import type { User } from '../types/auth.types';
import { CurrentUserContext } from '../context/currentUserContext';

type AppShellProps = {
  children: ReactNode;
};

function NavIcon({ kind }: { kind: 'panel' | 'work' | 'clients' | 'payments' | 'admin' | 'assistant' }) {
  const paths = {
    panel: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    work: <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18" /></>,
    clients: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    payments: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h3" /></>,
    admin: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.5-.9l.3-1.8H16l.3 1.8a8 8 0 0 1 1.5.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.8Z" transform="translate(-1 -1) scale(.98)" /></>,
    assistant: <><path d="m12 3 1.4 5.6L19 10l-5.6 1.4L12 17l-1.4-5.6L5 10l5.6-1.4L12 3Z" /><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16ZM5 2l.6 2.4L8 5l-2.4.6L5 8l-.6-2.4L2 5l2.4-.6L5 2Z" /></>,
  };

  return (
    <span className="sidebar-link-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24">{paths[kind]}</svg>
    </span>
  );
}

export function AppShell({ children }: AppShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const isMenuOpen = menuOpenPath === location.pathname;
  const username = currentUser?.username ?? '';
  const isAdmin = currentUser?.role === 'ADMIN';
  const pageTitles: Record<string, string> = {
    '/dashboard': 'Panel',
    '/assistant': 'Asistente IA',
    '/profile': 'Mi perfil',
    '/admin': 'Administración',
  };
  const pageTitle = location.pathname.startsWith('/jobs/')
    ? 'Trabajos'
    : location.pathname === '/jobs'
      ? 'Trabajos'
      : pageTitles[location.pathname] ?? 'Rendimium';

  useEffect(() => {
    let isMounted = true;

    getCurrentUserRequest()
      .then((user) => {
        if (!isMounted) return;
        setCurrentUser(user);
      })
      .catch(() => {
        if (!isMounted) return;
        logoutRequest();
        navigate('/login', { replace: true });
      });

    return () => {
      isMounted = false;
    };
  }, [navigate]);

  const userContextValue = useMemo(
    () => ({ currentUser, setCurrentUser }),
    [currentUser]
  );

  const handleLogout = () => {
    logoutRequest();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <aside className="app-sidebar" aria-label="Navegación principal">
        <div className="sidebar-header">
          <Link className="brand-lockup" to="/dashboard" aria-label="Rendimium, ir al panel">
            <img className="brand-logo" src="/logo-rendimium.svg" alt="Rendimium" />
          </Link>
          <button
            type="button"
            className="mobile-menu-toggle"
            aria-expanded={isMenuOpen}
            aria-controls="sidebar-navigation"
            aria-label={isMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
            onClick={() =>
              setMenuOpenPath((prev) => (prev === location.pathname ? null : location.pathname))
            }
          >
            {isMenuOpen ? (
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            )}
          </button>
        </div>
        <div className="sidebar-divider" />

        <nav id="sidebar-navigation" className={`sidebar-nav${isMenuOpen ? ' is-open' : ''}`}>
          <NavLink
            to="/dashboard"
            onClick={() => setMenuOpenPath(null)}
            className={({ isActive }) =>
              `sidebar-link${isActive && location.hash !== '#trabajos' ? ' active' : ''}`
            }
          >
            <NavIcon kind="panel" />Panel
          </NavLink>
          <NavLink
            to="/jobs"
            onClick={() => setMenuOpenPath(null)}
            className={({ isActive }) => `sidebar-link${isActive || location.pathname.startsWith('/jobs/') ? ' active' : ''}`}
          >
            <NavIcon kind="work" />Trabajos
          </NavLink>
          {/* <span className="sidebar-disabled" aria-disabled="true" title="Disponible más adelante">
            <NavIcon kind="clients" />Clientes<span className="sidebar-soon">Próximo</span>
          </span>
          <span className="sidebar-disabled" aria-disabled="true" title="Disponible más adelante">
            <NavIcon kind="payments" />Cobros<span className="sidebar-soon">Próximo</span>
          </span> */}
          {isAdmin && (
            <NavLink to="/admin" onClick={() => setMenuOpenPath(null)} className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
              <NavIcon kind="admin" />Administración
            </NavLink>
          )}
          <NavLink
            to="/assistant"
            onClick={() => setMenuOpenPath(null)}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
          >
            <NavIcon kind="assistant" />Asistente IA
          </NavLink>
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-bottom">
          <NavLink to="/profile" onClick={() => setMenuOpenPath(null)} className={({ isActive }) => `sidebar-bottom-link${isActive ? ' active' : ''}`}>
            <NavIcon kind="clients" />Mi perfil
          </NavLink>
          <button type="button" className="sidebar-logout" onClick={handleLogout}>
            <span className="sidebar-link-icon" aria-hidden="true">↪</span>Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <h1 className="topbar-title">{pageTitle}</h1>
          <Link className="topbar-account" to="/profile">
            <span className="account-avatar" aria-hidden="true">{username.trim().charAt(0).toLocaleUpperCase('es') || '·'}</span>
            Mi perfil
          </Link>
        </header>
        <main className="app-content">
          <CurrentUserContext.Provider value={userContextValue}>
            {children}
          </CurrentUserContext.Provider>
        </main>
      </div>
    </div>
  );
}