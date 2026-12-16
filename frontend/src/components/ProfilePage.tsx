import { useState } from 'react';
import { updateProfileRequest } from '../services/user.service';
import { useCurrentUser } from '../context/currentUserContext';
import type { UpdateProfilePayload, User } from '../types/auth.types';
import { MIN_PASSWORD_LENGTH, PASSWORD_MIN_LENGTH_MESSAGE } from '../constants/password';

function ProfileForm({
  user,
  onUpdated,
}: {
  user: User;
  onUpdated: (updated: User) => void;
}) {
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      const payload: UpdateProfilePayload = { name, username, email };
      if (password.trim() !== '') payload.password = password;

      const updatedUser = await updateProfileRequest(payload);
      onUpdated(updatedUser);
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

  return (
    <div className="profile-layout">
      <header className="page-heading">
        <p className="page-eyebrow">Cuenta</p>
        <h2 className="page-title">Mi perfil</h2>
        <p className="page-description">Mantén actualizada la información de acceso a Rendimium.</p>
      </header>

      <section className="surface-card section-card">
        <span className="profile-role">Rol de cuenta: {user.role === 'ADMIN' ? 'Administrador' : 'Usuario'}</span>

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

export function ProfilePage() {
  const { currentUser, setCurrentUser } = useCurrentUser();

  if (!currentUser) {
    return <div className="surface-card loading-state" role="status">Cargando los datos del perfil…</div>;
  }

  return <ProfileForm key={currentUser.id} user={currentUser} onUpdated={setCurrentUser} />;
}
