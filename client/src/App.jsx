import { useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { useAuthStore } from './store/useAuthStore.js';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import HomePage from './pages/HomePage.jsx';
import DiscoverPage from './pages/DiscoverPage.jsx';
import PropertyDetailPage from './pages/PropertyDetailPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import TenantDashboard from './pages/TenantDashboard.jsx';
import OwnerDashboard from './pages/OwnerDashboard.jsx';
import OwnerAddPropertyPage from './pages/OwnerAddPropertyPage.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import MessagesPage from './pages/MessagesPage.jsx';
import RoommatesPage from './pages/RoommatesPage.jsx';

export default function App() {
  const fetchMe = useAuthStore((s) => s.fetchMe);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50 pt-16">
        <Navbar />
        <main>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/discover" element={<DiscoverPage />} />
            <Route path="/roommates" element={<RoommatesPage />} />
            <Route path="/properties/:id" element={<PropertyDetailPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            <Route
              path="/tenant"
              element={
                <ProtectedRoute roles={['tenant']}>
                  <TenantDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/owner"
              element={
                <ProtectedRoute roles={['owner', 'admin']}>
                  <OwnerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/owner/new"
              element={
                <ProtectedRoute roles={['owner', 'admin']}>
                  <OwnerAddPropertyPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/owner/edit/:id"
              element={
                <ProtectedRoute roles={['owner', 'admin']}>
                  <OwnerAddPropertyPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute roles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/messages"
              element={
                <ProtectedRoute roles={['tenant', 'owner']}>
                  <MessagesPage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
