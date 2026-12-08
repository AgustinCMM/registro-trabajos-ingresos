import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  getCurrentUserRequest,
  updateProfileRequest,
  logoutRequest,
} from '../services/user.service';
import type { UpdateProfilePayload } from '../types/auth.types';

export function ProfilePage() {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'USER' | 'ADMIN'>('USER');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Carga los datos reales del perfil desde el backend al montar la vista
  useEffect(() => {
    getCurrentUserRequest()
      .then((user) => {
        setName(user.name);
        setUsername(user.username);
        setEmail(user.email);
        setRole(user.role);
      })
      .catch(() => {
        logoutRequest();
        navigate('/login');
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      const payload: UpdateProfilePayload = { name, username, email };
      if (password.trim() !== '') {
        payload.password = password;
      }

      const updatedUser = await updateProfileRequest(payload);
      setName(updatedUser.name);
      setUsername(updatedUser.username);
      setEmail(updatedUser.email);
      setPassword('');
      setSuccess('Perfil actualizado correctamente');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p style={{ textAlign: 'center', marginTop: '3rem' }}>Cargando datos del perfil...</p>;
  }

  return (
    <div style={{ maxWidth: '450px', margin: '3rem auto', fontFamily: 'sans-serif' }}>
      <h2>Mi Perfil</h2>
      <p style={{ color: '#555' }}>Rol de cuenta: <strong>{role}</strong></p>

      {error && <p style={{ color: 'red' }}>{error}</p>}
      {success && <p style={{ color: 'green' }}>{success}</p>}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <label>
          Nombre completo
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            style={{ width: '100%', padding: '0.4rem', marginTop: '0.25rem' }}
          />
        </label>

        <label>
          Nombre de usuario
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            style={{ width: '100%', padding: '0.4rem', marginTop: '0.25rem' }}
          />
        </label>

        <label>
          Correo electrónico
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ width: '100%', padding: '0.4rem', marginTop: '0.25rem' }}
          />
        </label>

        <label>
          Nueva contraseña (dejar vacío para mantener la actual)
          <input
            type="password"
            placeholder="Mínimo 6 caracteres"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ width: '100%', padding: '0.4rem', marginTop: '0.25rem' }}
          />
        </label>

        <button type="submit" disabled={saving}>
          {saving ? 'Guardando...' : 'Guardar cambios'}
        </button>
      </form>

      <p style={{ marginTop: '1.5rem' }}>
        <Link to="/dashboard">← Volver al Panel Principal</Link>
      </p>
    </div>
  );
}