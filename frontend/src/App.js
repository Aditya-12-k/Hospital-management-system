import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute/ProtectedRoute';
import Login from './pages/Login/Login';
import AdminDashboard from './pages/Admin/AdminDashboard';
import PatientPage from './pages/Patient/PatientPage';
import DoctorPage from './pages/Doctor/DoctorPage';
import AppointmentPage from './pages/Appointment/AppointmentPage';
import BillingPage from './pages/Billing/BillingPage';
import ReportsPage from './pages/Reports/ReportsPage';
import EmergencyPage from './pages/Emergency/EmergencyPage';
import WalkInAppointment from './pages/Admin/WalkInAppointment';
import NotFound from './pages/NotFound/NotFound';
import Navbar from './components/Navbar/Navbar';
import Sidebar from './components/Sidebar/Sidebar';
import './App.css';

const AppLayout = ({ children }) => {
  const { user } = useAuth();
  if (!user) return children;
  return (
    <div className="app-layout">
      <Sidebar />
      <div className="main-content">
        <Navbar />
        <div className="page-content">{children}</div>
      </div>
    </div>
  );
};

function AppRoutes() {
  const { user } = useAuth();
  const home = !user ? '/login' : user.role === 'admin' ? '/dashboard' : '/appointments';

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
      <Route path="/patients" element={<ProtectedRoute roles={['admin', 'doctor', 'patient']}><PatientPage /></ProtectedRoute>} />
      <Route path="/doctors" element={<ProtectedRoute roles={['admin', 'doctor', 'patient']}><DoctorPage /></ProtectedRoute>} />
      <Route path="/appointments" element={<ProtectedRoute roles={['admin', 'doctor', 'patient']}><AppointmentPage /></ProtectedRoute>} />
      <Route path="/billing" element={<ProtectedRoute roles={['admin', 'doctor', 'patient']}><BillingPage /></ProtectedRoute>} />
      <Route path="/reports" element={<ProtectedRoute roles={['admin']}><ReportsPage /></ProtectedRoute>} />
      <Route path="/emergency" element={<ProtectedRoute roles={['admin', 'doctor', 'patient']}><EmergencyPage /></ProtectedRoute>} />
      <Route path="/admin/walk-in" element={<ProtectedRoute roles={['admin']}><WalkInAppointment /></ProtectedRoute>} />
      <Route path="/404" element={<NotFound />} />
      <Route path="/" element={<Navigate to={home} />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Router>
          <AppLayout><AppRoutes /></AppLayout>
        </Router>
      </ToastProvider>
    </AuthProvider>
  );
}