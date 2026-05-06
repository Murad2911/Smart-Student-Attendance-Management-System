// ===================================================
// App — Router configuration + global Toast container
// ===================================================

import { Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AttendanceCamera from './pages/AttendanceCamera.jsx';
import InstructorPortal from './pages/InstructorPortal.jsx';
import LoginPage from './pages/LoginPage.jsx';
import { getCurrentUser, isAuthenticated } from './services/auth.js';

function RoleHomeRedirect() {
  const user = getCurrentUser();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/professor/attendance'} replace />;
}

export default function App() {
  const loggedIn = isAuthenticated();

  return (
    <>
      {loggedIn && <Navbar />}
      <Routes>
        <Route path="/login" element={loggedIn ? <Navigate to="/" replace /> : <LoginPage />} />
        <Route path="/" element={<RoleHomeRedirect />} />

        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/students" element={<AdminDashboard />} />
          <Route path="/admin/reports" element={<InstructorPortal />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['professor']} />}>
          <Route path="/professor/attendance" element={<AttendanceCamera />} />
          <Route path="/professor/reports" element={<InstructorPortal />} />
        </Route>

        <Route path="/attendance-camera" element={<Navigate to="/professor/attendance" replace />} />
        <Route path="/instructor" element={<Navigate to="/professor/reports" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
