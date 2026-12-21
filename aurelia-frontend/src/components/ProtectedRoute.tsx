import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useUserAuth } from '@/contexts/UserAuthContext';

export default function ProtectedRoute({ children }: { children: React.ReactElement }) {
  const { isAuthenticated, isLoading } = useUserAuth();
  const { pathname, search } = useLocation();

  if (isLoading) {
    return (
      <section className="auth-page" style={{ minHeight: '60vh' }}>
        <div className="auth-card-wrap">
          <div className="auth-card" style={{ textAlign: 'center', padding: '48px 32px' }}>
            <small style={{ color: 'var(--gold)', letterSpacing: '0.18em', textTransform: 'uppercase' }}>
              Aurelia Membership
            </small>
            <h2 style={{ marginTop: '10px', color: 'var(--bur)' }}>Verifying your session…</h2>
          </div>
        </div>
      </section>
    );
  }

  if (!isAuthenticated) {
    const target = `${pathname}${search || ''}`;
    return <Navigate to={`/login?next=${encodeURIComponent(target)}`} replace />;
  }

  return children;
}
