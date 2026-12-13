import { useState, type SubmitEvent } from 'react';
import { Link } from 'react-router-dom';
import { forgotPasswordRequest } from '../services/user.service';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Introduce tu correo electrónico.');
      return;
    }

    setLoading(true);
    try {
      const response = await forgotPasswordRequest({ email: trimmedEmail });
      setSuccessMessage(
        response.message ||
          `Si existe una cuenta asociada a ${trimmedEmail}, hemos enviado un enlace para restablecer la contraseña.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo procesar la solicitud. Inténtalo de nuevo.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-card" aria-labelledby="forgot-password-title">
        <div className="auth-brand">
          <img className="brand-mark" src="/favicon.svg" alt="" />
          <span>Rendimium</span>
        </div>
        <p className="page-eyebrow">Seguridad de la cuenta</p>
        <h1 className="page-title" id="forgot-password-title">Recuperar contraseña</h1>
        <p className="auth-copy">
          Introduce tu correo electrónico y te enviaremos un enlace para restablecer tu acceso.
        </p>

        {successMessage ? (
          <div className="form-stack">
            <p className="feedback feedback-success" role="status">{successMessage}</p>
            <Link to="/login" className="button button-secondary">
              Volver a iniciar sesión
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="form-stack">
            <label className="form-field" htmlFor="forgot-email">
              Correo electrónico
              <input
                className="form-input"
                id="forgot-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
              />
            </label>

            {error && <p className="feedback feedback-error" role="alert">{error}</p>}

            <button type="submit" disabled={loading} className="button button-primary">
              {loading ? 'Enviando…' : 'Enviar enlace'}
            </button>

            <p className="auth-footer">
              <Link to="/login">
                Volver a iniciar sesión
              </Link>
            </p>
          </form>
        )}
      </section>
    </div>
  );
}
