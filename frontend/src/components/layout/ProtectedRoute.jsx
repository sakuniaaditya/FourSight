import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Spinner } from '../ui';
import { CreateOrganization } from '../../pages/CreateOrganization';

/** Gate for /app: requires a session and at least one organization membership. */
export function ProtectedRoute({ children }) {
  const { token, loading, user, organizations, error } = useAuth();
  const location = useLocation();

  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (loading || (!user && !error)) {
    return (
      <div className="grid min-h-screen place-items-center bg-ink-950">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }
  if (error) return <Navigate to="/login" replace />;
  if (!organizations.length) return <CreateOrganization />;
  return children;
}

/** Hide UI a role cannot use (the API enforces the same rule server-side). */
export function Can({ perm, children, fallback = null }) {
  const { can } = useAuth();
  return can(perm) ? children : fallback;
}
