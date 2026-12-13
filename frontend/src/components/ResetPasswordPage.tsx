import { useState, type SubmitEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { resetPasswordRequest } from '../services/user.service';
import { MIN_PASSWORD_LENGTH, PASSWORD_MIN_LENGTH_MESSAGE } from '../constants/password';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError('El enlace de recuperación no es válido o está incompleto.');
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`${PASSWORD_MIN_LENGTH_MESSAGE}.`);
      return;
    }

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      const response = await resetPasswordRequest({ token, password });
      setSuccessMessage(
        response.message ||
          'Contraseña actualizada correctamente. Redirigiendo al inicio de sesión...'
      );
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'El enlace ha caducado o ya fue utilizado. Solicita uno nuevo.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-card" aria-labelledby="reset-password-title">
        <div className="auth-brand">
          <img className="brand-mark" src="/favicon.svg" alt="" />
          <span>Rendimium</span>
        </div>
        <p className="page-eyebrow">Seguridad de la cuenta</p>
        <h1 className="page-title" id="reset-password-title">Nueva contraseña</h1>
        <p className="auth-copy">
          Elige una contraseña nueva para tu cuenta en Rendimium.
        </p>

        {!token ? (
          <div className="form-stack">
            <p className="feedback feedback-warning" role="alert">
              Falta el token de recuperación en el enlace. Solicita un nuevo correo para restablecer tu contraseña.
            </p>
            <Link to="/forgot-password" className="button button-secondary">
              Solicitar nuevo enlace
            </Link>
          </div>
        ) : successMessage ? (
          <div className="form-stack">
            <p className="feedback feedback-success" role="status">{successMessage}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="form-stack">
            <label className="form-field" htmlFor="new-password">
              Nueva contraseña
              <input
                className="form-input"
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
              />
              <span className="form-help">{PASSWORD_MIN_LENGTH_MESSAGE}.</span>
            </label>

            <label className="form-field" htmlFor="confirm-password">
              Confirmar contraseña
              <input
                className="form-input"
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite la contraseña"
              />
            </label>

            {error && <p className="feedback feedback-error" role="alert">{error}</p>}

            <button type="submit" disabled={loading} className="button button-primary">
              {loading ? 'Guardando…' : 'Guardar contraseña'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
