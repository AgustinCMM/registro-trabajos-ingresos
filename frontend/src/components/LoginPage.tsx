import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loginRequest } from '../services/user.service';

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await loginRequest({ email, password });
      navigate('/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="auth-brand">
          <img className="brand-mark" src="/favicon.svg" alt="" />
          <span>Rendimium</span>
        </div>
        <p className="page-eyebrow">Tu espacio de trabajo</p>
        <h1 className="page-title" id="login-title">Iniciar sesión</h1>
        <p className="auth-copy">Ingresa a tu cuenta para continuar.</p>

        {error && <p className="feedback feedback-error" role="alert">{error}</p>}

        <form className="form-stack" onSubmit={handleSubmit}>
          <label className="form-field">
            Correo electrónico
            <input
              className="form-input"
              type="email"
              autoComplete="email"
              placeholder="nombre@correo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="form-field">
            Contraseña
            <input
              className="form-input"
              type="password"
              autoComplete="current-password"
              placeholder="Tu contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <button className="button button-primary" type="submit" disabled={loading}>
            {loading ? 'Ingresando…' : 'Ingresar'}
          </button>
          <p className="auth-footer">
            <Link to="/forgot-password">¿Olvidaste tu contraseña?</Link>
          </p>
        </form>

        <p className="auth-footer">
          ¿Todavía no tienes una cuenta? <Link to="/register">Crear cuenta</Link>
        </p>
      </section>
    </div>
  );
}
