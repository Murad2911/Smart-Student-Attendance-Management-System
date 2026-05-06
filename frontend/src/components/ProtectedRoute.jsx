import { Navigate, Outlet } from 'react-router-dom';
import { getCurrentUser, isAuthenticated } from '../services/auth.js';

export default function ProtectedRoute({ allowedRoles = [] }) {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }

  const user = getCurrentUser();
  if (allowedRoles.length && !allowedRoles.includes(user?.role)) {
    return <Navigate to={user?.role === 'admin' ? '/admin/dashboard' : '/professor/attendance'} replace />;
  }

  return <Outlet />;
}
