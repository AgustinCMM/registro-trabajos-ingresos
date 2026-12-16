import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getAllUsersRequest,
  updateUserRoleRequest,
  updateUserStatusRequest,
} from '../services/user.service';
import { useCurrentUser } from '../context/currentUserContext';
import type { User } from '../types/auth.types';
import { UiIcon } from './UiIcon';

// Columnas ordenables en la tabla de usuarios
type SortField = 'email' | 'username' | 'role' | 'status' | 'lastLogin';
type SortDirection = 'asc' | 'desc';

export function AdminPage() {
  const navigate = useNavigate();
  const { currentUser } = useCurrentUser();

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'USER' | 'ADMIN'>('ALL');

  // Ordenación inicial por email ascendente
  const [sortField, setSortField] = useState<SortField>('email');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Verifica rol real recibido del backend antes de consultar todos los usuarios
  useEffect(() => {
    if (!currentUser) return;

    if (currentUser.role !== 'ADMIN') {
      navigate('/dashboard', { replace: true });
      return;
    }

    let isMounted = true;

    getAllUsersRequest()
      .then((list) => {
        if (!isMounted) return;
        setError(null);
        setUsers(list);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : 'No se pudieron obtener los usuarios.');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [currentUser, navigate]);

  // Alterna entre USER y ADMIN en el backend
  const handleToggleRole = async (target: User) => {
    setError(null);
    setActionId(target.id);
    const nextRole: 'USER' | 'ADMIN' = target.role === 'ADMIN' ? 'USER' : 'ADMIN';

    try {
      const updated = await updateUserRoleRequest(target.id, nextRole);
      setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, ...updated } : u)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el rol.');
    } finally {
      setActionId(null);
    }
  };

  // Activa o desactiva la cuenta de un usuario en el backend
  const handleToggleStatus = async (target: User) => {
    setError(null);
    setActionId(target.id);
    const nextStatus = !(target.isActive ?? true);

    try {
      const updated = await updateUserStatusRequest(target.id, nextStatus);
      setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, ...updated } : u)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el estado de la cuenta.');
    } finally {
      setActionId(null);
    }
  };

  // Cambia la columna de ordenación o invierte la dirección si ya está activa
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortField(field);
    setSortDirection('asc');
  };

  // Devuelve el indicador visual de orden para la cabecera seleccionada
  const getSortIndicator = (field: SortField) => {
    if (sortField !== field) return '';
    return sortDirection === 'asc' ? ' ↑' : ' ↓';
  };

  // Ordena la lista según columna y dirección sin mutar el estado original
  const sortedUsers = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
    const copy = users.filter((user) => {
      const matchesRole = roleFilter === 'ALL' || user.role === roleFilter;
      const matchesSearch = !normalizedSearch ||
        user.email.toLocaleLowerCase().includes(normalizedSearch) ||
        user.username.toLocaleLowerCase().includes(normalizedSearch) ||
        user.name.toLocaleLowerCase().includes(normalizedSearch);
      return matchesRole && matchesSearch;
    });
    const directionFactor = sortDirection === 'asc' ? 1 : -1;

    copy.sort((a, b) => {
      let comparison = 0;

      if (sortField === 'email') {
        comparison = a.email.localeCompare(b.email);
      } else if (sortField === 'username') {
        comparison = a.username.localeCompare(b.username);
      } else if (sortField === 'role') {
        comparison = a.role.localeCompare(b.role);
      } else if (sortField === 'status') {
        const statusA = a.isActive ?? true ? 1 : 0;
        const statusB = b.isActive ?? true ? 1 : 0;
        comparison = statusA - statusB;
      } else if (sortField === 'lastLogin') {
        const dateA = a.lastLogin ? new Date(a.lastLogin).getTime() : 0;
        const dateB = b.lastLogin ? new Date(b.lastLogin).getTime() : 0;
        comparison = dateA - dateB;
      }

      return comparison * directionFactor;
    });

    return copy;
  }, [users, sortField, sortDirection, searchQuery, roleFilter]);

  if (loading) {
    return <div className="surface-card loading-state" role="status">Cargando administración…</div>;
  }

  return (
    <div>
      <header className="page-heading">
        <p className="page-eyebrow">Gestión de cuenta</p>
        <h2 className="page-title">Administración de usuarios</h2>
        <p className="page-description">
          Gestioná cuentas y permisos. Esta sección no muestra trabajos ni ingresos de otros usuarios.
        </p>
      </header>

      <section className="surface-card section-card admin-users-card">
        <div className="section-heading admin-users-heading">
          <div>
            <div className="admin-users-title">
              <h3 className="section-title">Usuarios registrados</h3>
              <span className="admin-count-pill">{users.length} {users.length === 1 ? 'cuenta' : 'cuentas'}</span>
            </div>
          </div>
          <div className="admin-user-filters">
            <label className="admin-search-field">
              <UiIcon name="search" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Buscar usuario o email..."
                aria-label="Buscar usuario o email"
              />
            </label>
            <label className="admin-role-filter">
              <UiIcon name="filter" />
              <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value as 'ALL' | 'USER' | 'ADMIN')} aria-label="Filtrar usuarios por rol">
                <option value="ALL">Todos los roles</option>
                <option value="ADMIN">Administradores</option>
                <option value="USER">Usuarios</option>
              </select>
              <UiIcon name="chevronDown" />
            </label>
          </div>
        </div>

        {error && <p className="feedback feedback-error" role="alert">{error}</p>}

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">
                  <button className="sort-button" type="button" onClick={() => handleSort('email')}>
                Email{getSortIndicator('email')}
                  </button>
                </th>
                <th scope="col">
                  <button className="sort-button" type="button" onClick={() => handleSort('username')}>
                Usuario{getSortIndicator('username')}
                  </button>
                </th>
                <th scope="col">
                  <button className="sort-button" type="button" onClick={() => handleSort('role')}>
                Rol{getSortIndicator('role')}
                  </button>
                </th>
                <th scope="col">
                  <button className="sort-button" type="button" onClick={() => handleSort('status')}>
                Estado{getSortIndicator('status')}
                  </button>
                </th>
                <th scope="col">
                  <button className="sort-button" type="button" onClick={() => handleSort('lastLogin')}>
                Último acceso{getSortIndicator('lastLogin')}
                  </button>
                </th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {sortedUsers.length === 0 && (
                <tr><td className="table-empty" colSpan={6}>{users.length === 0 ? 'Todavía no hay usuarios registrados.' : 'No hay usuarios que coincidan con los filtros.'}</td></tr>
              )}
              {sortedUsers.map((u) => {
                const active = u.isActive ?? true;
                const isProtectedAdmin = u.isProtectedAdmin ?? false;
                const isSelf = currentUser?.id === u.id;
                const busy = actionId === u.id;
                const avatarInitials = u.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase() || u.username.slice(0, 2).toLocaleUpperCase();

                return (
                  <tr key={u.id}>
                    <td data-label="Email">
                      <div className="admin-user-identity">
                        <span className="admin-user-avatar" aria-hidden="true">{avatarInitials}</span>
                        <div className="admin-user-email">
                          <span className="user-primary">{u.email}</span>
                          <span className="admin-username-inline">@{u.username}</span>
                          {isProtectedAdmin && <span className="status-badge status-protected"><UiIcon name="lock" /> Admin protegido</span>}
                          <div className="admin-compact-metadata">
                            {u.role === 'ADMIN'
                              ? <span className="admin-role-pill"><UiIcon name="shield" /> Administrador</span>
                              : <span className="admin-user-role">Usuario</span>}
                            <span className={`status-badge ${active ? 'status-active' : 'status-inactive'}`}>{active ? 'Activo' : 'Inactivo'}</span>
                            <span className="admin-last-login-compact">Acceso: {u.lastLogin ? new Date(u.lastLogin).toLocaleDateString('es-ES') : '—'}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td data-label="Usuario"><span className="admin-username">@{u.username}</span></td>
                    <td data-label="Rol">{u.role === 'ADMIN' ? <span className="admin-role-pill"><UiIcon name="shield" /> Administrador</span> : <span className="admin-user-role">Usuario</span>}</td>
                    <td data-label="Estado"><span className={`status-badge ${active ? 'status-active' : 'status-inactive'}`}>{active ? 'Activo' : 'Inactivo'}</span></td>
                    <td data-label="Último acceso">{u.lastLogin ? new Date(u.lastLogin).toLocaleDateString('es-ES') : '—'}</td>
                    <td data-label="Acciones">
                      <div className="table-actions">
                        <button
                          className="button button-secondary button-small"
                          type="button"
                          disabled={busy || isProtectedAdmin}
                          onClick={() => handleToggleRole(u)}
                          title={isProtectedAdmin ? 'Esta cuenta está protegida' : undefined}
                        >
                          {isProtectedAdmin ? <><UiIcon name="lock" /> Rol protegido</> : <><UiIcon name="switch" /> Cambiar rol</>}
                        </button>
                        <button
                          className={`button button-small ${active ? 'button-danger' : 'admin-activate-button'}`}
                          type="button"
                          disabled={busy || isProtectedAdmin || (isSelf && active)}
                          onClick={() => handleToggleStatus(u)}
                          title={isProtectedAdmin ? 'Esta cuenta no se puede desactivar' : undefined}
                        >
                          {active ? 'Desactivar' : <><UiIcon name="play" /> Activar</>}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
