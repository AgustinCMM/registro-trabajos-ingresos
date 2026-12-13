import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getCurrentUserRequest,
  updateProfileRequest,
  logoutRequest,
} from '../services/user.service';
import type { UpdateProfilePayload } from '../types/auth.types';
import { MIN_PASSWORD_LENGTH, PASSWORD_MIN_LENGTH_MESSAGE } from '../constants/password';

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
      if (password.trim() !== '') payload.password = password;

      const updatedUser = await updateProfileRequest(payload);
      setName(updatedUser.name);
      setUsername(updatedUser.username);
      setEmail(updatedUser.email);
      setPassword('');
      setSuccess('Perfil actualizado correctamente.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el perfil.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="surface-card loading-state" role="status">Cargando los datos del perfil…</div>;
  }

  return (
    <div className="profile-layout">
      <header className="page-heading">
        <p className="page-eyebrow">Cuenta</p>
        <h2 className="page-title">Mi perfil</h2>
        <p className="page-description">Mantén actualizada la información de acceso a Rendimium.</p>
      </header>

      <section className="surface-card section-card">
        <span className="profile-role">Rol de cuenta: {role === 'ADMIN' ? 'Administrador' : 'Usuario'}</span>

        {error && <p className="feedback feedback-error" role="alert">{error}</p>}
        {success && <p className="feedback feedback-success" role="status">{success}</p>}

        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="form-grid">
            <label className="form-field">
              Nombre completo
              <input className="form-input" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label className="form-field">
              Nombre de usuario
              <input className="form-input" type="text" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </label>
          </div>
          <label className="form-field">
            Correo electrónico
            <input className="form-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="form-field">
            Nueva contraseña
            <input
              className="form-input"
              type="password"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              placeholder="Dejar vacío para mantener la actual"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <span className="form-help">{PASSWORD_MIN_LENGTH_MESSAGE}. Dejala vacía para conservar la actual.</span>
          </label>
          <div className="form-actions">
            <button className="button button-primary" type="submit" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
