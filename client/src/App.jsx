import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { Spinner } from './components/ui.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/Toast.jsx';
import Admin from './pages/Admin.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Home from './pages/Home.jsx';
import MyRequests from './pages/MyRequests.jsx';
import NewRequest from './pages/NewRequest.jsx';
import RequestTracking from './pages/RequestTracking.jsx';
import TechDashboard from './pages/TechDashboard.jsx';
import TechnicianProfile from './pages/TechnicianProfile.jsx';
import TechSetup from './pages/TechSetup.jsx';

/** Requires login (and optionally a role); sends technicians without a profile to setup. */
function Protected({ roles, children }) {
  const { user, checking } = useAuth();
  const loc = useLocation();
  if (checking) return <Spinner />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={user.role === 'technician' ? '/tech' : '/'} replace />;
  if (user.role === 'technician' && !user.hasTechProfile && loc.pathname !== '/tech/setup') return <Navigate to="/tech/setup" replace />;
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="login" element={<AuthPage mode="login" />} />
            <Route path="register" element={<AuthPage mode="register" />} />
            <Route path="technicians/:id" element={<TechnicianProfile />} />
            <Route path="request/new" element={<Protected roles={['customer']}><NewRequest /></Protected>} />
            <Route path="requests" element={<Protected roles={['customer']}><MyRequests /></Protected>} />
            <Route path="requests/:id" element={<Protected><RequestTracking /></Protected>} />
            <Route path="tech" element={<Protected roles={['technician']}><TechDashboard /></Protected>} />
            <Route path="tech/setup" element={<Protected roles={['technician']}><TechSetup /></Protected>} />
            <Route path="admin" element={<Protected roles={['admin']}><Admin /></Protected>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}
