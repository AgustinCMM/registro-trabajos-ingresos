import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getCurrentUserRequest, logoutRequest } from '../services/user.service';
import type { User } from '../types/auth.types';

export function DashboardPage() {
  const navigate = useNavigate();

  // Estado para los datos reales del usuario obtenidos desde el backend
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCurrentUserRequest()
      .then((userData) => setUser(userData))
      .catch(() => {
        // Si el token no es válido o expiró, cierra sesión y redirige al login
        logoutRequest();
        navigate('/login');
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  const handleLogout = () => {
    logoutRequest();
    navigate('/login');
  };

  if (loading) {
    return <p style={{ textAlign: 'center', marginTop: '3rem' }}>Cargando perfil...</p>;
  }

  return (
    <div style={{ maxWidth: '600px', margin: '3rem auto', fontFamily: 'sans-serif' }}>
      <h2>Panel Principal</h2>
      {user && (
        <p>
          Bienvenido, <strong>{user.name}</strong> (@{user.username}) — Rol: <strong>{user.role}</strong>
        </p>
      )}
      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <Link to="/profile">Editar mi perfil</Link>
        {user?.role === 'ADMIN' && <Link to="/admin">Administración</Link>}
        <button onClick={handleLogout}>Cerrar sesión</button>
      </div>
    </div>
  );
}