import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
    } catch (err: any) {
      setError(err.message);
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
    } catch (err: any) {
      setError(err.message);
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
    return <p style={{ textAlign: 'center', marginTop: '3rem' }}>Cargando administración...</p>;
  }

  return (
    <div style={{ maxWidth: '900px', margin: '3rem auto', fontFamily: 'sans-serif' }}>
      <h2>Administración de usuarios</h2>
      <p style={{ color: '#555' }}>
        El administrador gestiona cuentas y permisos. No accede a trabajos ni ingresos de otros usuarios.
      </p>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '1rem' }}>
        <thead>
          <tr style={{ textAlign: 'left', borderBottom: '1px solid #ccc' }}>
            <th style={{ padding: '0.5rem' }}>
              <button type="button" onClick={() => handleSort('email')}>
                Email{getSortIndicator('email')}
              </button>
            </th>
            <th style={{ padding: '0.5rem' }}>
              <button type="button" onClick={() => handleSort('username')}>
                Usuario{getSortIndicator('username')}
              </button>
            </th>
            <th style={{ padding: '0.5rem' }}>
              <button type="button" onClick={() => handleSort('role')}>
                Rol{getSortIndicator('role')}
              </button>
            </th>
            <th style={{ padding: '0.5rem' }}>
              <button type="button" onClick={() => handleSort('status')}>
                Estado{getSortIndicator('status')}
              </button>
            </th>
            <th style={{ padding: '0.5rem' }}>
              <button type="button" onClick={() => handleSort('lastLogin')}>
                Último acceso{getSortIndicator('lastLogin')}
              </button>
            </th>
            <th style={{ padding: '0.5rem' }}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {sortedUsers.map((u) => {
            const active = u.isActive ?? true;
            const isProtectedAdmin = u.isProtectedAdmin ?? false;
            const isSelf = currentUser?.id === u.id;
            const busy = actionId === u.id;

            return (
              <tr key={u.id} style={{ borderBottom: '1px solid #eee' }}>
                <td style={{ padding: '0.5rem' }}>{u.email}</td>
                <td style={{ padding: '0.5rem' }}>@{u.username}</td>
                <td style={{ padding: '0.5rem' }}>
                  {u.role}{isProtectedAdmin ? ' · Admin protegido' : ''}
                </td>
                <td style={{ padding: '0.5rem' }}>{active ? 'Activo' : 'Inactivo'}</td>
                <td style={{ padding: '0.5rem' }}>
                  {u.lastLogin ? new Date(u.lastLogin).toLocaleDateString() : '-'}
                </td>
                <td style={{ padding: '0.5rem', display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    disabled={busy || isProtectedAdmin}
                    onClick={() => handleToggleRole(u)}
                    title={isProtectedAdmin ? 'Esta cuenta está protegida' : undefined}
                  >
                    {isProtectedAdmin ? 'Rol protegido' : 'Cambiar rol'}
                  </button>
                  <button
                    type="button"
                    disabled={busy || isProtectedAdmin || (isSelf && active)}
                    onClick={() => handleToggleStatus(u)}
                    title={isProtectedAdmin ? 'Esta cuenta no se puede desactivar' : undefined}
                  >
                    {active ? 'Desactivar' : 'Activar'}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <p style={{ marginTop: '1.5rem' }}>
        <Link to="/dashboard">← Volver al Panel Principal</Link>
      </p>
    </div>
  );
}
