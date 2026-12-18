import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/auth';
import DashboardLayout from './layouts/DashboardLayout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Leads from './pages/Leads';
import Quotations from './pages/Quotations';
import Bookings from './pages/Bookings';
import Events from './pages/Events';
import HotelManagement from './pages/HotelManagement';
import Finance from './pages/Finance';
import AIModule from './pages/AIModule';
import Settings from './pages/Settings';
import Vendors from './pages/Vendors';
import Fleet from './pages/Fleet';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
}

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/leads" element={<Leads />} />
                  <Route path="/quotations" element={<Quotations />} />
                  <Route path="/bookings" element={<Bookings />} />
                  <Route path="/events" element={<Events />} />
                  <Route path="/hotel" element={<HotelManagement />} />
                  <Route path="/vendors" element={<Vendors />} />
                  <Route path="/fleet" element={<Fleet />} />
                  <Route path="/finance" element={<Finance />} />
                  <Route path="/ai" element={<AIModule />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </Router>
  );
}

export default App;
