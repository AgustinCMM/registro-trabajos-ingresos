import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getCurrentUserRequest, logoutRequest } from '../services/user.service';
import type { User } from '../types/auth.types';

export function DashboardPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCurrentUserRequest()
      .then((userData) => setUser(userData))
      .catch(() => {
        logoutRequest();
        navigate('/login');
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  if (loading) {
    return <div className="surface-card loading-state" role="status">Cargando tu panel…</div>;
  }

  return (
    <>
      <section className="welcome-panel">
        <div className="welcome-content">
          <p className="page-eyebrow">Tu espacio de trabajo</p>
          <h2 className="page-title">Hola{user?.name ? `, ${user.name}` : ''}</h2>
          <p className="page-description">
            Bienvenido a Rendimium. Desde aquí podrás organizar tu actividad y consultar su rendimiento.
          </p>
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="surface-card section-card dashboard-info">
          <div>
            <div className="section-heading">
              <div>
                <h3 className="section-title">Tu cuenta</h3>
                <p className="section-caption">Datos asociados a tu perfil.</p>
              </div>
              <span className="profile-role">{user?.role === 'ADMIN' ? 'Administrador' : 'Usuario'}</span>
            </div>
            <div className="account-details">
              <div>
                <span className="detail-label">Nombre</span>
                <span className="detail-value">{user?.name ?? '—'}</span>
              </div>
              <div>
                <span className="detail-label">Usuario</span>
                <span className="detail-value">{user?.username ? `@${user.username}` : '—'}</span>
              </div>
              <div>
                <span className="detail-label">Correo electrónico</span>
                <span className="detail-value">{user?.email ?? '—'}</span>
              </div>
              <div>
                <span className="detail-label">Estado</span>
                <span className="status-badge status-active">Cuenta activa</span>
              </div>
            </div>
          </div>
        </section>

        <section className="surface-card section-card">
          <div className="section-heading">
            <div>
              <h3 className="section-title">Accesos rápidos</h3>
              <p className="section-caption">Administrá tu cuenta.</p>
            </div>
          </div>
          <div className="quick-links">
            <Link className="quick-link-card" to="/profile">
              Editar mi perfil <span className="quick-link-arrow" aria-hidden="true">→</span>
            </Link>
            {user?.role === 'ADMIN' && (
              <Link className="quick-link-card" to="/admin">
                Administración de usuarios <span className="quick-link-arrow" aria-hidden="true">→</span>
              </Link>
            )}
          </div>
        </section>
      </div>

      <section className="coming-soon-card" aria-label="Módulos en preparación">
        <div>
          <strong>Estamos preparando tus módulos de trabajo</strong>
          <p>La gestión de trabajos, jornadas y cobros se incorporará en las próximas etapas.</p>
        </div>
        <span className="coming-soon-badge">En desarrollo</span>
      </section>
    </>
  );
}
