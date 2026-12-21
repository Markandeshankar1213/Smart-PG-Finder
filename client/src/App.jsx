import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { useAuthStore } from './store/useAuthStore.js';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import UpdatePrompt from './components/UpdatePrompt.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

const HomePage = lazy(() => import('./pages/HomePage.jsx'));
const DiscoverPage = lazy(() => import('./pages/DiscoverPage.jsx'));
const PropertyDetailPage = lazy(() => import('./pages/PropertyDetailPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage.jsx'));
const TenantDashboard = lazy(() => import('./pages/TenantDashboard.jsx'));
const OwnerDashboard = lazy(() => import('./pages/OwnerDashboard.jsx'));
const OwnerAddPropertyPage = lazy(() => import('./pages/OwnerAddPropertyPage.jsx'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard.jsx'));
const MessagesPage = lazy(() => import('./pages/MessagesPage.jsx'));
const RoommatesPage = lazy(() => import('./pages/RoommatesPage.jsx'));
const LegalPage = lazy(() => import('./pages/LegalPage.jsx'));

function PageLoader() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function App() {
  const fetchMe = useAuthStore((s) => s.fetchMe);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col bg-slate-50 pt-16">
        <Navbar />
        <main className="flex-1">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/roommates" element={<RoommatesPage />} />
              <Route path="/properties/:id" element={<PropertyDetailPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/privacy-policy" element={<LegalPage section="privacy" />} />
              <Route path="/terms" element={<LegalPage section="terms" />} />
              <Route path="/refund-policy" element={<LegalPage section="refund" />} />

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
          </Suspense>
        </main>
        <Footer />
        <UpdatePrompt />
      </div>
    </BrowserRouter>
  );
}
