import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { Toaster } from 'react-hot-toast';

// Pages
import Landing from './pages/Landing';
import Auth from './pages/Auth';
// Lazy Loaded Pages & Subcomponents
const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const GameSingle = React.lazy(() => import('./pages/GameSingle'));
const GameMulti = React.lazy(() => import('./pages/GameMulti'));
const Store = React.lazy(() => import('./pages/Store'));
const Leaderboard = React.lazy(() => import('./pages/Leaderboard'));
const Admin = React.lazy(() => import('./pages/Admin'));

const Inventory = React.lazy(() => import('./pages/Inventory').then(m => ({ default: m.Inventory })));
const BattlePass = React.lazy(() => import('./pages/BattlePass').then(m => ({ default: m.BattlePass })));
const QueueScreen = React.lazy(() => import('./pages/QueueScreen').then(m => ({ default: m.QueueScreen })));
const TournamentDashboard = React.lazy(() => import('./pages/TournamentDashboard').then(m => ({ default: m.TournamentDashboard })));
const ReplayViewer = React.lazy(() => import('./pages/ReplayViewer').then(m => ({ default: m.ReplayViewer })));
const PlayerStats = React.lazy(() => import('./pages/PlayerStats').then(m => ({ default: m.PlayerStats })));
const GameHub = React.lazy(() => import('./pages/GameHub').then(m => ({ default: m.GameHub })));
const Discover = React.lazy(() => import('./pages/Discover').then(m => ({ default: m.Discover })));
const GameDetails = React.lazy(() => import('./pages/GameDetails').then(m => ({ default: m.GameDetails })));

const RockPaperScissors = React.lazy(() => import('./pages/games/RockPaperScissors').then(m => ({ default: m.RockPaperScissors })));
const MemoryMatch = React.lazy(() => import('./pages/games/MemoryMatch').then(m => ({ default: m.MemoryMatch })));
const TicTacToe = React.lazy(() => import('./pages/games/TicTacToe').then(m => ({ default: m.TicTacToe })));
const Snake = React.lazy(() => import('./pages/games/Snake').then(m => ({ default: m.Snake })));
const RacingGame = React.lazy(() => import('./pages/games/RacingGame').then(m => ({ default: m.RacingGame })));
const AdminPortal = React.lazy(() => import('./pages/AdminPortal'));

// Route protection component
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!token) {
    return <Navigate to="/auth" replace />;
  }

  return <>{children}</>;
};

const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Public Pages */}
      <Route path="/" element={<Landing />} />
      <Route path="/auth" element={<Auth />} />

      {/* Protected Lobby Pages */}
      <Route path="/dashboard" element={
        <ProtectedRoute>
          <Dashboard />
        </ProtectedRoute>
      } />
      <Route path="/play/:mode" element={
        <ProtectedRoute>
          <GameSingle />
        </ProtectedRoute>
      } />
      <Route path="/multiplayer/:roomCode" element={
        <ProtectedRoute>
          <GameMulti />
        </ProtectedRoute>
      } />
      <Route path="/store" element={
        <ProtectedRoute>
          <Store />
        </ProtectedRoute>
      } />
      <Route path="/inventory" element={
        <ProtectedRoute>
          <Inventory />
        </ProtectedRoute>
      } />
      <Route path="/battlepass" element={
        <ProtectedRoute>
          <BattlePass />
        </ProtectedRoute>
      } />
      <Route path="/leaderboard" element={
        <ProtectedRoute>
          <Leaderboard />
        </ProtectedRoute>
      } />
      <Route path="/admin" element={
        <ProtectedRoute>
          <Admin />
        </ProtectedRoute>
      } />

      {/* Phase 4 Competitive Routes */}
      <Route path="/queue" element={
        <ProtectedRoute>
          <QueueScreen />
        </ProtectedRoute>
      } />
      <Route path="/tournaments" element={
        <ProtectedRoute>
          <TournamentDashboard />
        </ProtectedRoute>
      } />
      <Route path="/replays/:id" element={
        <ProtectedRoute>
          <ReplayViewer />
        </ProtectedRoute>
      } />
      <Route path="/stats" element={
        <ProtectedRoute>
          <PlayerStats />
        </ProtectedRoute>
      } />

      {/* Phase 5 Platform Routes */}
      <Route path="/dashboard/launcher" element={
        <ProtectedRoute>
          <GameHub />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/discover" element={
        <ProtectedRoute>
          <Discover />
        </ProtectedRoute>
      } />
      <Route path="/games/:slug" element={
        <ProtectedRoute>
          <GameDetails />
        </ProtectedRoute>
      } />
      <Route path="/play/rock-paper-scissors" element={
        <ProtectedRoute>
          <RockPaperScissors />
        </ProtectedRoute>
      } />
      <Route path="/play/memory-match" element={
        <ProtectedRoute>
          <MemoryMatch />
        </ProtectedRoute>
      } />
      <Route path="/play/tic-tac-toe" element={
        <ProtectedRoute>
          <TicTacToe />
        </ProtectedRoute>
      } />
      <Route path="/play/snake" element={
        <ProtectedRoute>
          <Snake />
        </ProtectedRoute>
      } />
      <Route path="/play/racing" element={
        <ProtectedRoute>
          <RacingGame />
        </ProtectedRoute>
      } />

      {/* Phase 7 Admin Portal Route */}
      <Route path="/admin" element={<AdminPortal />} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <React.Suspense fallback={
            <div className="min-h-screen bg-slate-950 flex items-center justify-center">
              <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
          }>
            <AppRoutes />
          </React.Suspense>
          <Toaster 
            position="top-center" 
            toastOptions={{
              duration: 4000,
              style: {
                background: '#0f172a',
                color: '#f8fafc',
                border: '1px solid rgba(255,255,255,0.08)'
              }
            }} 
          />
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};
export default App;
