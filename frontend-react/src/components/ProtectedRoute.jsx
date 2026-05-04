import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Wraps a route so only authenticated users with the right role can access it.
 * - allowedRoles: array of roles that are permitted, e.g. ['student'] or ['admin']
 * - Unauthenticated users → /login
 * - Wrong role → /login
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const { token, role } = useAuth();

  if (!token) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(role)) return <Navigate to="/login" replace />;

  return children;
}
