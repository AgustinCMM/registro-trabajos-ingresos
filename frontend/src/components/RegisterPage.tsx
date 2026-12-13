import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { registerRequest } from '../services/user.service';
import { MIN_PASSWORD_LENGTH, PASSWORD_MIN_LENGTH_MESSAGE } from '../constants/password';

export function RegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await registerRequest({ name, username, email, password });
      navigate('/login');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la cuenta.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-card" aria-labelledby="register-title">
        <div className="auth-brand">
          <img className="brand-mark" src="/favicon.svg" alt="" />
          <span>Rendimium</span>
        </div>
        <p className="page-eyebrow">Empieza a organizarte</p>
        <h1 className="page-title" id="register-title">Crear cuenta</h1>
        <p className="auth-copy">Completa tus datos para crear tu espacio de trabajo.</p>

        {error && <p className="feedback feedback-error" role="alert">{error}</p>}

        <form className="form-stack" onSubmit={handleSubmit}>
          <label className="form-field">
            Nombre completo
            <input
              className="form-input"
              type="text"
              autoComplete="name"
              placeholder="Tu nombre"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label className="form-field">
            Nombre de usuario
            <input
              className="form-input"
              type="text"
              autoComplete="username"
              placeholder="Elegí un usuario"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </label>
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
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <span className="form-help">{PASSWORD_MIN_LENGTH_MESSAGE}.</span>
          </label>
          <button className="button button-primary" type="submit" disabled={loading}>
            {loading ? 'Creando cuenta…' : 'Crear cuenta'}
          </button>
        </form>

        <p className="auth-footer">
          ¿Ya tienes cuenta? <Link to="/login">Iniciar sesión</Link>
        </p>
      </section>
    </div>
  );
}
