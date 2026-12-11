import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getCurrentUserRequest,
  getAllUsersRequest,
  updateUserRoleRequest,
  updateUserStatusRequest,
  logoutRequest,
} from '../services/user.service';
import type { User } from '../types/auth.types';

// Columnas ordenables en la tabla de usuarios
type SortField = 'email' | 'username' | 'role' | 'status' | 'lastLogin';
type SortDirection = 'asc' | 'desc';

export function AdminPage() {
  const navigate = useNavigate();

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Ordenación inicial por email ascendente
  const [sortField, setSortField] = useState<SortField>('email');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Verifica sesión y rol real en el backend antes de consultar todos los usuarios
  useEffect(() => {
    async function loadAdminData() {
      try {
        const me = await getCurrentUserRequest();
        setCurrentUser(me);

        if (me.role !== 'ADMIN') {
          navigate('/dashboard', { replace: true });
          return;
        }

        const list = await getAllUsersRequest();
        setUsers(list);
      } catch {
        logoutRequest();
        navigate('/login', { replace: true });
      } finally {
        setLoading(false);
      }
    }

    loadAdminData();
  }, [navigate]);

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
    const copy = [...users];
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
  }, [users, sortField, sortDirection]);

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

      <section className="surface-card section-card">
        <div className="section-heading">
          <div>
            <h3 className="section-title">Usuarios registrados</h3>
            <p className="section-caption">{users.length} {users.length === 1 ? 'cuenta' : 'cuentas'}</p>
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
                <tr><td className="table-empty" colSpan={6}>Todavía no hay usuarios registrados.</td></tr>
              )}
              {sortedUsers.map((u) => {
                const active = u.isActive ?? true;
                const isProtectedAdmin = u.isProtectedAdmin ?? false;
                const isSelf = currentUser?.id === u.id;
                const busy = actionId === u.id;

                return (
                  <tr key={u.id}>
                    <td>
                      <span className="user-primary">{u.email}</span>
                      {isProtectedAdmin && <span className="status-badge status-protected">Admin protegido</span>}
                    </td>
                    <td>@{u.username}</td>
                    <td>{u.role === 'ADMIN' ? 'Administrador' : 'Usuario'}</td>
                    <td><span className={`status-badge ${active ? 'status-active' : 'status-inactive'}`}>{active ? 'Activo' : 'Inactivo'}</span></td>
                    <td>{u.lastLogin ? new Date(u.lastLogin).toLocaleDateString() : '—'}</td>
                    <td>
                      <div className="table-actions">
                        <button
                          className="button button-secondary button-small"
                          type="button"
                          disabled={busy || isProtectedAdmin}
                          onClick={() => handleToggleRole(u)}
                          title={isProtectedAdmin ? 'Esta cuenta está protegida' : undefined}
                        >
                          {isProtectedAdmin ? 'Rol protegido' : 'Cambiar rol'}
                        </button>
                        <button
                          className={`button button-small ${active ? 'button-danger' : 'button-secondary'}`}
                          type="button"
                          disabled={busy || isProtectedAdmin || (isSelf && active)}
                          onClick={() => handleToggleStatus(u)}
                          title={isProtectedAdmin ? 'Esta cuenta no se puede desactivar' : undefined}
                        >
                          {active ? 'Desactivar' : 'Activar'}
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
