import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';
import { SetPassword } from './pages/SetPassword';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardLayout } from './components/DashboardLayout';
import { TournamentLayout } from './components/TournamentLayout';
import { Overview } from './pages/dashboard/Overview';
import { BDSRequests } from './pages/dashboard/BDSRequests';
import { BDSAccounts } from './pages/dashboard/BDSAccounts';
import { Tournaments } from './pages/dashboard/Tournaments';
import { TournamentDetail } from './pages/dashboard/TournamentDetail';
import { Matches } from './pages/dashboard/Matches';
import { MatchCenter } from './pages/dashboard/MatchCenter';
import { Market } from './pages/dashboard/Market';
import { Invites } from './pages/dashboard/Invites';
import { ROLES } from './utils/permissions';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/activate-account" element={<SetPassword />} />
        <Route path="/set-password" element={<SetPassword />} />

        {/* Private role-protected routes */}
        <Route element={<ProtectedRoute />}>
          {/* Independent full-screen Tournament environment (NO DashboardLayout or sidebar) */}
          <Route
            path="/dashboard/tournaments/:tournamentId"
            element={
              <ProtectedRoute allowedRoles={[ROLES.SUPER_USER, ROLES.BDS, ROLES.PLAYER]}>
                <TournamentLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<TournamentDetail />} />
          </Route>

          {/* Standard Dashboard environment */}
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<Overview />} />
            <Route
              path="bds-requests"
              element={
                <ProtectedRoute allowedRoles={[ROLES.SUPER_USER]}>
                  <BDSRequests />
                </ProtectedRoute>
              }
            />
            <Route
              path="bds-accounts"
              element={
                <ProtectedRoute allowedRoles={[ROLES.SUPER_USER]}>
                  <BDSAccounts />
                </ProtectedRoute>
              }
            />
            <Route
              path="tournaments"
              element={
                <ProtectedRoute allowedRoles={[ROLES.SUPER_USER, ROLES.BDS, ROLES.PLAYER]}>
                  <Tournaments />
                </ProtectedRoute>
              }
            />
            <Route
              path="matches"
              element={
                <ProtectedRoute allowedRoles={[ROLES.SUPER_USER, ROLES.BDS, ROLES.PLAYER]}>
                  <Matches />
                </ProtectedRoute>
              }
            />
            <Route
              path="matches/:matchId"
              element={
                <ProtectedRoute allowedRoles={[ROLES.SUPER_USER, ROLES.BDS, ROLES.PLAYER]}>
                  <MatchCenter />
                </ProtectedRoute>
              }
            />
            <Route
              path="market"
              element={
                <ProtectedRoute allowedRoles={[ROLES.SUPER_USER, ROLES.BDS]}>
                  <Market />
                </ProtectedRoute>
              }
            />
            <Route
              path="invites"
              element={
                <ProtectedRoute allowedRoles={[ROLES.PLAYER]}>
                  <Invites />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
