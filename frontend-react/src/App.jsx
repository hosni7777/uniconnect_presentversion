import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute  from './components/ProtectedRoute';

import AuthPage          from './pages/AuthPage';
import AdminLoginPage    from './pages/AdminLoginPage';
import StudentDashboard  from './pages/StudentDashboard';
import CompanyDashboard  from './pages/CompanyDashboard';
import AdminDashboard    from './pages/AdminDashboard';
import ResetPasswordPage from './pages/ResetPasswordPage';
import CompanyProfilePage from './pages/CompanyProfilePage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<AuthPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          {/* Secret admin portal — not linked anywhere in the UI */}
          <Route path="/uc-staff/auth-9x4k" element={<AdminLoginPage />} />

          {/* Protected — student */}
          <Route
            path="/dashboard/student"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/:companyId"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <CompanyProfilePage />
              </ProtectedRoute>
            }
          />

          {/* Protected — company */}
          <Route
            path="/dashboard/company"
            element={
              <ProtectedRoute allowedRoles={['company']}>
                <CompanyDashboard />
              </ProtectedRoute>
            }
          />

          {/* Protected — admin */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
