import { useNavigate } from 'react-router-dom';
import { logoutRequest } from '../services/user.service';
import type { User } from '../types/auth.types';

export function DashboardPage() {
  const navigate = useNavigate();

  // Recupera los datos básicos del usuario guardados en localStorage
  const userRaw = localStorage.getItem('user');
  const user: User | null = userRaw ? JSON.parse(userRaw) : null;

  const handleLogout = () => {
    logoutRequest();
    navigate('/login');
  };

  return (
    <div style={{ maxWidth: '600px', margin: '3rem auto', fontFamily: 'sans-serif' }}>
      <h2>Panel Principal</h2>
      {user && (
        <p>
          Bienvenido, <strong>{user.name}</strong> (@{user.username}) — Rol: <strong>{user.role}</strong>
        </p>
      )}
      <button onClick={handleLogout}>Cerrar sesión</button>
    </div>
  );
}