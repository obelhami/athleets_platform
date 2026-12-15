import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';
import { SetPassword } from './pages/SetPassword';
import { GuestRoute } from './components/GuestRoute';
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
        {/* Public & guest-only auth routes */}
        <Route path="/" element={<Home />} />
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/signin" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
        </Route>
        <Route path="/activate-account" element={<SetPassword />} />
        <Route path="/set-password" element={<SetPassword />} />

        {/* Private role-protected routes */}
        <Route element={<ProtectedRoute />}>
          {/* Independent full-screen Tournament environment (NO DashboardLayout or sidebar) */}
          <Route
            element={
              <ProtectedRoute allowedRoles={[ROLES.SUPER_USER, ROLES.BDS, ROLES.PLAYER]}>
                <TournamentLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/tournaments/:tournamentId" element={<TournamentDetail />} />
            <Route path="/tournaments/:tournamentId/:section" element={<TournamentDetail />} />
            <Route path="/tournaments/:tournamentId/*" element={<TournamentDetail />} />
            {/* Backward-compatible legacy URL redirects -> /tournaments/:tournamentId */}
            <Route path="/tournament/:tournamentId" element={<TournamentDetail />} />
            <Route path="/tournament/:tournamentId/:section" element={<TournamentDetail />} />
            <Route path="/dashboard/tournaments/:tournamentId" element={<TournamentDetail />} />
            <Route path="/dashboard/tournaments/:tournamentId/:section" element={<TournamentDetail />} />
          </Route>

          {/* Clean top-level /tournaments listing inside DashboardLayout */}
          <Route
            path="/tournaments"
            element={
              <ProtectedRoute allowedRoles={[ROLES.SUPER_USER, ROLES.BDS, ROLES.PLAYER]}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Tournaments />} />
          </Route>

          <Route path="/tournament" element={<Navigate to="/tournaments" replace />} />

          {/* Standard Dashboard environment */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={[ROLES.SUPER_USER, ROLES.BDS, ROLES.PLAYER]}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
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
            <Route path="tournaments" element={<Navigate to="/tournaments" replace />} />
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
