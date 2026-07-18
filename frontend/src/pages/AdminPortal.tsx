import React, { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Shield, Users, Gamepad, AlertTriangle, LogOut, Check, X, RefreshCw, Plus } from 'lucide-react';
import { audioEngine } from '../utils/audio';

export const AdminPortal: React.FC = () => {
  const [token, setToken] = useState<string | null>(localStorage.getItem('admin_token'));
  
  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Active view section
  const [activeTab, setActiveTab] = useState<'stats' | 'users' | 'games' | 'reports'>('stats');

  // Dashboard stats state
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [games, setGames] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);

  // Selected details for editor modals
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [editingGame, setEditingGame] = useState<any | null>(null);

  // Load portal data if authorized
  useEffect(() => {
    if (token) {
      fetchDashboardStats();
      fetchUsers();
      fetchGames();
      fetchReports();
    }
  }, [token]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      audioEngine.playClick();
      const res = await axios.post('/api/admin/portal/login', { email, password });
      localStorage.setItem('admin_token', res.data.token);
      setToken(res.data.token);
      toast.success('Admin login successful! Welcome back.');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    audioEngine.playClick();
    try {
      await axios.post('/api/admin/portal/logout', {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch (e) {}
    localStorage.removeItem('admin_token');
    setToken(null);
    toast.success('Logged out from Admin Console.');
  };

  const fetchDashboardStats = async () => {
    try {
      const res = await axios.get('/api/admin/portal/stats', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(res.data);
    } catch (e) {}
  };

  const fetchUsers = async () => {
    try {
      const res = await axios.get('/api/admin/portal/users', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUsers(res.data);
    } catch (e) {}
  };

  const fetchGames = async () => {
    try {
      const res = await axios.get('/api/admin/portal/games', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setGames(res.data);
    } catch (e) {}
  };

  const fetchReports = async () => {
    try {
      const res = await axios.get('/api/admin/portal/reports', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setReports(res.data);
    } catch (e) {}
  };

  const handleUserUpdate = async (userId: string, updates: any) => {
    try {
      await axios.put(`/api/admin/portal/users/${userId}`, updates, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('User updated.');
      fetchUsers();
      setEditingUser(null);
    } catch (e) {
      toast.error('Update failed.');
    }
  };

  const handleGameUpdate = async (gameId: string, updates: any) => {
    try {
      await axios.put(`/api/admin/portal/games/${gameId}`, updates, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Game configuration saved.');
      fetchGames();
      setEditingGame(null);
    } catch (e) {
      toast.error('Failed to save game settings.');
    }
  };

  const handleResolveReport = async (reportId: string, status: string, resolution: string) => {
    try {
      await axios.put(`/api/admin/portal/reports/${reportId}/resolve`, { status, resolution }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(`Report resolved as ${status}`);
      fetchReports();
    } catch (e) {
      toast.error('Resolution failed.');
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center px-6 matrix-bg">
        <div className="w-full max-w-sm glass-panel p-8 rounded-3xl border-slate-900 flex flex-col gap-6 text-center shadow-2xl">
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Shield className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-black text-white mt-2">Admin Portal</h2>
            <p className="text-xs text-slate-500">BombVerse Platform Authority Login</p>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-4 text-left">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-black tracking-wider text-slate-400">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="admin@bombverse.com"
                className="w-full py-3 px-4 bg-slate-900 border border-slate-850 rounded-xl text-xs text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-black tracking-wider text-slate-400">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full py-3 px-4 bg-slate-900 border border-slate-850 rounded-xl text-xs text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-black uppercase text-xs rounded-xl shadow mt-2"
            >
              {loading ? 'Authenticating...' : 'Secure Authorization'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col pb-12 text-left">
      {/* Header bar */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur px-6 py-4 sticky top-0 z-20 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-cyan-400" />
          <span className="font-extrabold text-sm uppercase tracking-widest text-white">BombVerse Admin Console</span>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white font-bold transition-colors"
        >
          <LogOut className="w-4 h-4" /> Logout
        </button>
      </header>

      {/* Workspace Tabs layout */}
      <main className="max-w-7xl w-full mx-auto px-6 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Sidebar Tabs */}
        <div className="lg:col-span-3 flex flex-col gap-2">
          {[
            { id: 'stats', label: 'Dashboard Stats', icon: Shield },
            { id: 'users', label: 'Manage Users', icon: Users },
            { id: 'games', label: 'Games Registry', icon: Gamepad },
            { id: 'reports', label: 'Reports Queue', icon: AlertTriangle }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                audioEngine.playClick();
                setActiveTab(tab.id as any);
              }}
              className={`w-full py-3 px-4 rounded-xl text-xs font-black uppercase flex items-center gap-2 border transition-all ${
                activeTab === tab.id
                  ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
                  : 'bg-slate-900/30 border-slate-900 hover:bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              <tab.icon className="w-4 h-4" /> {tab.label}
            </button>
          ))}
        </div>

        {/* Workspace panel */}
        <div className="lg:col-span-9 flex flex-col gap-6">
          
          {activeTab === 'stats' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="glass-panel p-6 rounded-2xl border-slate-900">
                <h4 className="text-[10px] uppercase font-black text-slate-500">Total Users Registered</h4>
                <p className="text-3xl font-black text-white mt-2">{stats?.totalUsers || 0}</p>
              </div>

              <div className="glass-panel p-6 rounded-2xl border-slate-900">
                <h4 className="text-[10px] uppercase font-black text-slate-500">Active Game Nodes</h4>
                <p className="text-3xl font-black text-cyan-400 mt-2">{stats?.activeGames || 0}</p>
              </div>

              <div className="glass-panel p-6 rounded-2xl border-slate-900">
                <h4 className="text-[10px] uppercase font-black text-slate-500">Total Play Sessions</h4>
                <p className="text-3xl font-black text-indigo-400 mt-2">{stats?.totalSessions || 0}</p>
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="glass-panel rounded-3xl border-slate-900 overflow-hidden">
              <div className="p-6 border-b border-slate-900">
                <h3 className="font-extrabold text-sm text-white">Registered Users List</h3>
              </div>
              <div className="overflow-x-auto w-full">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-900/40 text-[9px] uppercase font-black text-slate-400 border-b border-slate-900">
                    <tr>
                      <th className="py-3.5 px-6">Username</th>
                      <th className="py-3.5 px-6">Email</th>
                      <th className="py-3.5 px-6">Coins / XP</th>
                      <th className="py-3.5 px-6">Status</th>
                      <th className="py-3.5 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u._id} className="border-b border-slate-900/40 hover:bg-slate-900/10">
                        <td className="py-3 px-6 font-bold text-white">{u.username}</td>
                        <td className="py-3 px-6 text-slate-400">{u.email}</td>
                        <td className="py-3 px-6 font-mono text-cyan-400">💰{u.coins} / ⭐{u.xp}</td>
                        <td className="py-3 px-6">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                            u.isBanned ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-400'
                          }`}>
                            {u.isBanned ? 'Banned' : 'Active'}
                          </span>
                        </td>
                        <td className="py-3 px-6 text-right">
                          <button
                            onClick={() => {
                              audioEngine.playClick();
                              setEditingUser(u);
                            }}
                            className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold rounded-lg border border-slate-800"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'games' && (
            <div className="glass-panel rounded-3xl border-slate-900 overflow-hidden">
              <div className="p-6 border-b border-slate-900 flex justify-between items-center">
                <h3 className="font-extrabold text-sm text-white">Dynamic Games Catalog</h3>
              </div>
              <div className="overflow-x-auto w-full">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-900/40 text-[9px] uppercase font-black text-slate-400 border-b border-slate-900">
                    <tr>
                      <th className="py-3.5 px-6">Game Title</th>
                      <th className="py-3.5 px-6">Category</th>
                      <th className="py-3.5 px-6">Payout (Coins/XP)</th>
                      <th className="py-3.5 px-6">Status</th>
                      <th className="py-3.5 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {games.map(g => (
                      <tr key={g._id} className="border-b border-slate-900/40 hover:bg-slate-900/10">
                        <td className="py-3 px-6 font-bold text-white">{g.name}</td>
                        <td className="py-3 px-6 text-slate-400">{g.category}</td>
                        <td className="py-3 px-6 text-slate-400">💰{g.coinsReward} / ⭐{g.xpReward}</td>
                        <td className="py-3 px-6">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                            g.status === 'active' ? 'bg-cyan-500/10 text-cyan-400' : 'bg-slate-900 text-slate-500'
                          }`}>
                            {g.status}
                          </span>
                        </td>
                        <td className="py-3 px-6 text-right">
                          <button
                            onClick={() => {
                              audioEngine.playClick();
                              setEditingGame(g);
                            }}
                            className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold rounded-lg border border-slate-800"
                          >
                            Configure
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="glass-panel rounded-3xl border-slate-900 overflow-hidden">
              <div className="p-6 border-b border-slate-900">
                <h3 className="font-extrabold text-sm text-white">Active Abuse/Cheating Reports Queue</h3>
              </div>
              <div className="overflow-x-auto w-full">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-900/40 text-[9px] uppercase font-black text-slate-400 border-b border-slate-900">
                    <tr>
                      <th className="py-3.5 px-6">Reporter</th>
                      <th className="py-3.5 px-6">Category</th>
                      <th className="py-3.5 px-6">Description</th>
                      <th className="py-3.5 px-6">Status</th>
                      <th className="py-3.5 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reports.map(r => (
                      <tr key={r._id} className="border-b border-slate-900/40 hover:bg-slate-900/10">
                        <td className="py-3 px-6 text-slate-300 font-bold">{r.reporter?.username}</td>
                        <td className="py-3 px-6 font-bold uppercase text-yellow-500">{r.category}</td>
                        <td className="py-3 px-6 text-slate-400 max-w-xs truncate">{r.description}</td>
                        <td className="py-3 px-6">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                            r.status === 'pending' ? 'bg-amber-500/10 text-amber-500 animate-pulse' : 'bg-slate-900 text-slate-500'
                          }`}>
                            {r.status}
                          </span>
                        </td>
                        <td className="py-3 px-6 text-right flex justify-end gap-1.5">
                          {r.status === 'pending' && (
                            <>
                              <button
                                onClick={() => handleResolveReport(r._id, 'resolved', 'Reviewed by admin')}
                                className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg hover:bg-emerald-500/20"
                                title="Resolve"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleResolveReport(r._id, 'dismissed', 'Dismissed by admin')}
                                className="p-1.5 bg-rose-500/10 text-rose-500 rounded-lg hover:bg-rose-500/20"
                                title="Dismiss"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>

      </main>

      {/* Editor Modal for Users */}
      {editingUser && (
        <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-6 backdrop-blur-sm">
          <div className="w-full max-w-md glass-panel p-8 rounded-3xl border-slate-900 flex flex-col gap-6 shadow-2xl animate-scale-up text-left">
            <h3 className="text-sm font-black text-white uppercase">Edit User: {editingUser.username}</h3>
            
            <div className="flex flex-col gap-4 mt-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase font-black text-slate-400">Modify Coins</label>
                <input
                  type="number"
                  defaultValue={editingUser.coins}
                  onChange={e => editingUser.coins = parseInt(e.target.value)}
                  className="w-full py-2.5 px-4 bg-slate-900 border border-slate-850 rounded-xl text-xs text-white"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase font-black text-slate-400">Modify XP</label>
                <input
                  type="number"
                  defaultValue={editingUser.xp}
                  onChange={e => editingUser.xp = parseInt(e.target.value)}
                  className="w-full py-2.5 px-4 bg-slate-900 border border-slate-850 rounded-xl text-xs text-white"
                />
              </div>

              <div className="flex gap-4 items-center">
                <input
                  type="checkbox"
                  id="banCheck"
                  defaultChecked={editingUser.isBanned}
                  onChange={e => editingUser.isBanned = e.target.checked}
                  className="w-4 h-4 rounded bg-slate-900 border border-slate-800 text-cyan-500 focus:ring-0"
                />
                <label htmlFor="banCheck" className="text-xs font-black uppercase text-slate-400">Suspend / Ban User Account</label>
              </div>
            </div>

            <div className="flex gap-3 justify-end mt-4">
              <button
                onClick={() => setEditingUser(null)}
                className="py-2.5 px-5 bg-slate-900 hover:bg-slate-850 rounded-xl text-xs font-black uppercase text-slate-400"
              >
                Cancel
              </button>
              <button
                onClick={() => handleUserUpdate(editingUser._id, {
                  coins: editingUser.coins,
                  xp: editingUser.xp,
                  isBanned: editingUser.isBanned
                })}
                className="py-2.5 px-5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black uppercase text-xs rounded-xl shadow"
              >
                Save Updates
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Editor Modal for Games */}
      {editingGame && (
        <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-6 backdrop-blur-sm">
          <div className="w-full max-w-md glass-panel p-8 rounded-3xl border-slate-900 flex flex-col gap-6 shadow-2xl animate-scale-up text-left">
            <h3 className="text-sm font-black text-white uppercase">Configure Game: {editingGame.name}</h3>
            
            <div className="flex flex-col gap-4 mt-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase font-black text-slate-400">Visibility Status</label>
                <select
                  defaultValue={editingGame.status}
                  onChange={e => editingGame.status = e.target.value}
                  className="w-full py-2.5 px-4 bg-slate-900 border border-slate-850 rounded-xl text-xs text-white"
                >
                  <option value="active">Active</option>
                  <option value="hidden">Hidden</option>
                  <option value="disabled">Disabled</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase font-black text-slate-400">Coins Payout Payout</label>
                <input
                  type="number"
                  defaultValue={editingGame.coinsReward}
                  onChange={e => editingGame.coinsReward = parseInt(e.target.value)}
                  className="w-full py-2.5 px-4 bg-slate-900 border border-slate-850 rounded-xl text-xs text-white"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase font-black text-slate-400">XP Payout Payout</label>
                <input
                  type="number"
                  defaultValue={editingGame.xpReward}
                  onChange={e => editingGame.xpReward = parseInt(e.target.value)}
                  className="w-full py-2.5 px-4 bg-slate-900 border border-slate-850 rounded-xl text-xs text-white"
                />
              </div>
            </div>

            <div className="flex gap-3 justify-end mt-4">
              <button
                onClick={() => setEditingGame(null)}
                className="py-2.5 px-5 bg-slate-900 hover:bg-slate-850 rounded-xl text-xs font-black uppercase text-slate-400"
              >
                Cancel
              </button>
              <button
                onClick={() => handleGameUpdate(editingGame._id, {
                  status: editingGame.status,
                  coinsReward: editingGame.coinsReward,
                  xpReward: editingGame.xpReward
                })}
                className="py-2.5 px-5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black uppercase text-xs rounded-xl shadow"
              >
                Save Updates
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
export default AdminPortal;
