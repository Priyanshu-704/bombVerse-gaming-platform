import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, Users, ShieldAlert, BarChart3, Star, Coins, Sparkles, Filter, Trash2, Database } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../utils/audio';

export const Admin: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [metrics, setMetrics] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<'users' | 'shop' | 'challenges'>('users');

  // Shop items list & creator states
  const [shopItems, setShopItems] = useState<any[]>([]);
  const [shopName, setShopName] = useState('');
  const [shopItemId, setShopItemId] = useState('');
  const [shopDesc, setShopDesc] = useState('');
  const [shopCategory, setShopCategory] = useState<'themes' | 'tiles' | 'bombs' | 'avatars' | 'name_colors' | 'borders' | 'effects' | 'emojis' | 'stickers'>('tiles');
  const [shopCost, setShopCost] = useState(100);
  const [shopCurrency, setShopCurrency] = useState<'coins' | 'gems'>('coins');
  const [shopRarity, setShopRarity] = useState<'common' | 'rare' | 'epic' | 'legendary'>('common');
  const [shopPreview, setShopPreview] = useState('💣');
  const [shopRequirement, setShopRequirement] = useState('None');

  // Challenge list & creator states
  const [challenges, setChallenges] = useState<any[]>([]);
  const [chalTitle, setChalTitle] = useState('');
  const [chalDesc, setChalDesc] = useState('');
  const [chalType, setChalType] = useState<'daily' | 'weekly'>('daily');
  const [chalTargetType, setChalTargetType] = useState<'win_games' | 'play_games' | 'duration' | 'xp_earned' | 'collect_coins' | 'no_mistakes'>('win_games');
  const [chalTargetVal, setChalTargetVal] = useState(3);
  const [chalCoinsReward, setChalCoinsReward] = useState(100);
  const [chalGemsReward, setChalGemsReward] = useState(2);
  const [chalXpReward, setChalXpReward] = useState(100);

  // Protect Admin UI on frontend
  useEffect(() => {
    if (!user || user.role !== 'admin') {
      toast.error('Unauthorized access.');
      navigate('/dashboard');
    }
  }, [user, navigate]);

  const loadAdminMetrics = async () => {
    try {
      const res = await axios.get('/api/admin/metrics');
      setMetrics(res.data.metrics);
    } catch (err) {
      toast.error('Failed to load metrics data');
    }
  };

  const loadUsersList = async () => {
    try {
      const res = await axios.get(`/api/admin/users?search=${search}`);
      setUsers(res.data);
    } catch (err) {
      toast.error('Failed to fetch user directory');
    }
  };

  const loadShopItems = async () => {
    try {
      const res = await axios.get('/api/shop/items');
      setShopItems(res.data);
    } catch (err) {
      console.error('Failed to load shop items');
    }
  };

  const loadChallenges = async () => {
    try {
      const res = await axios.get('/api/challenges');
      setChallenges(res.data);
    } catch (err) {
      console.error('Failed to load challenges');
    }
  };

  const loadAll = async () => {
    setLoading(true);
    await Promise.all([loadAdminMetrics(), loadUsersList(), loadShopItems(), loadChallenges()]);
    setLoading(false);
  };

  useEffect(() => {
    if (user && user.role === 'admin') {
      loadAll();
    }
  }, [search]);

  const toggleBan = async (userId: string) => {
    try {
      const res = await axios.post('/api/admin/users/ban', { userId });
      toast.success(res.data.message);
      loadUsersList();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to toggle ban.');
    }
  };

  const resetStats = async (userId: string) => {
    if (!window.confirm('Are you absolutely sure you want to reset this user\'s statistics and match history? This action is irreversible!')) return;
    try {
      const res = await axios.post('/api/admin/users/reset', { userId });
      toast.success(res.data.message);
      loadUsersList();
    } catch (err) {
      toast.error('Failed to wipe stats.');
    }
  };

  const addCoins = async (userId: string, amount: number) => {
    try {
      const res = await axios.post('/api/admin/users/coins', { userId, amount });
      toast.success(res.data.message);
      loadUsersList();
      loadAdminMetrics();
    } catch (err) {
      toast.error('Failed to modify user balance.');
    }
  };

  const handleCreateShopItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopItemId || !shopName) return;
    try {
      audioEngine.playClick();
      await axios.post('/api/admin/shop/items', {
        itemId: shopItemId,
        name: shopName,
        description: shopDesc,
        category: shopCategory,
        cost: shopCost,
        currency: shopCurrency,
        rarity: shopRarity,
        previewUrl: shopPreview,
        unlockRequirement: shopRequirement
      });
      toast.success('Cosmetic catalog item created!');
      setShopItemId('');
      setShopName('');
      setShopDesc('');
      loadShopItems();
    } catch (err) {
      toast.error('Failed to build shop item.');
    }
  };

  const handleDeleteShopItem = async (itemId: string) => {
    if (!window.confirm(`Delete shop item ${itemId}?`)) return;
    try {
      audioEngine.playClick();
      await axios.delete(`/api/admin/shop/items/${itemId}`);
      toast.success('Shop item deleted');
      loadShopItems();
    } catch (err) {
      toast.error('Deletion failed');
    }
  };

  const handleCreateChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chalTitle || !chalDesc) return;
    try {
      audioEngine.playClick();
      await axios.post('/api/admin/challenges', {
        title: chalTitle,
        description: chalDesc,
        type: chalType,
        targetType: chalTargetType,
        targetValue: chalTargetVal,
        coinsReward: chalCoinsReward,
        gemsReward: chalGemsReward,
        xpReward: chalXpReward
      });
      toast.success('Challenge template published!');
      setChalTitle('');
      setChalDesc('');
      loadChallenges();
    } catch (err) {
      toast.error('Challenge creation failed.');
    }
  };

  const handleDeleteChallenge = async (id: string) => {
    if (!window.confirm('Delete challenge template?')) return;
    try {
      audioEngine.playClick();
      await axios.delete(`/api/admin/challenges/${id}`);
      toast.success('Challenge deleted successfully');
      loadChallenges();
    } catch (err) {
      toast.error('Deletion failed');
    }
  };

  const handleManualSeed = async () => {
    try {
      audioEngine.playClick();
      const res = await axios.post('/api/admin/seed');
      toast.success(res.data.message);
      loadAll();
    } catch (err) {
      toast.error('Database seeding failed.');
    }
  };

  if (!user || user.role !== 'admin') return null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col pb-12 matrix-bg">
      {/* Header */}
      <header className="w-full border-b border-slate-900 bg-slate-950/80 backdrop-blur px-6 py-4 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <button 
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Lobby
          </button>

          <span className="font-extrabold text-sm tracking-wider uppercase text-rose-500 flex items-center gap-1.5 animate-pulse">
            <ShieldAlert className="w-4 h-4" /> Platform Admin Center
          </span>

          <button
            onClick={handleManualSeed}
            className="px-3.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-[10px] font-extrabold flex items-center gap-1 uppercase transition-all"
            title="Seed defaults"
          >
            <Database className="w-3.5 h-3.5" /> Re-seed Database
          </button>
        </div>
      </header>

      {loading && !metrics ? (
        <div className="flex-grow flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <main className="max-w-7xl w-full mx-auto px-6 mt-8 flex flex-col gap-8">
          
          {/* Metrics summary cards */}
          {metrics && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { label: 'Registered Players', value: metrics.totalUsers, icon: Users, color: 'text-cyan-400 border-cyan-500/20' },
                { label: 'Games Played', value: metrics.totalGames, icon: BarChart3, color: 'text-indigo-400 border-indigo-500/20' },
                { label: 'Platform Win-Rate', value: `${metrics.winRate}%`, icon: Star, color: 'text-emerald-400 border-emerald-500/20' },
                { label: 'Economy Coins', value: metrics.coinsInEconomy, icon: Coins, color: 'text-yellow-500 border-yellow-500/20' }
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.label} className={`glass-panel p-6 rounded-2xl flex items-center justify-between border ${card.color}`}>
                    <div className="text-left">
                      <span className="text-xs text-slate-500 font-black uppercase tracking-wider block">{card.label}</span>
                      <span className="text-3xl font-black font-mono block mt-1">{card.value}</span>
                    </div>
                    <div className={`p-3 rounded-xl bg-slate-900 border border-slate-800 ${card.color.split(' ')[0]}`}>
                      <Icon className="w-6 h-6" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Section Selector Tab Buttons */}
          <div className="flex gap-2 border-b border-slate-900 pb-3">
            {[
              { id: 'users', label: 'User Directory' },
              { id: 'shop', label: 'Shop Manager' },
              { id: 'challenges', label: 'Missions Editor' }
            ].map((section) => (
              <button
                key={section.id}
                onClick={() => {
                  audioEngine.playClick();
                  setActiveSection(section.id as any);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  activeSection === section.id
                    ? 'bg-rose-500 text-slate-950 font-black shadow-[0_0_10px_rgba(239,68,68,0.3)]'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                {section.label}
              </button>
            ))}
          </div>

          {/* Section: Users */}
          {activeSection === 'users' && (
            <div className="glass-panel-heavy p-6 rounded-2xl flex flex-col gap-6 text-left">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-900 pb-4">
                <h3 className="font-black text-lg flex items-center gap-2">
                  <span>🛡️</span> Manage Platform Users
                </h3>

                <input
                  type="text"
                  placeholder="Search by username..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full sm:max-w-xs px-4 py-2 rounded-lg glass-input text-xs"
                />
              </div>

              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500 uppercase font-black">
                      <th className="py-2.5">User</th>
                      <th className="py-2.5">Level/XP</th>
                      <th className="py-2.5">Record (W/L)</th>
                      <th className="py-2.5">Balance</th>
                      <th className="py-2.5">Status</th>
                      <th className="py-2.5 text-right">Moderation Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u._id} className="border-b border-slate-900/60 hover:bg-slate-900/10">
                        <td className="py-3">
                          <div className="flex items-center gap-2.5">
                            <img src={u.avatar} alt={u.username} className="w-8 h-8 rounded bg-slate-800" />
                            <div>
                              <span className="font-black text-sm block" style={{ color: u.activeNameColor }}>
                                {u.username} {u.role === 'admin' && '⭐'}
                              </span>
                              <span className="text-[10px] text-slate-500 font-semibold">{u.email}</span>
                            </div>
                          </div>
                        </td>
                        
                        <td className="py-3 font-bold font-mono text-slate-300">Level {u.level} • {u.xp} XP</td>
                        
                        <td className="py-3 font-bold text-slate-400">
                          {u.wins} Wins / {u.losses} Losses
                        </td>

                        <td className="py-3 font-black text-yellow-500 font-mono">{u.coins}c</td>
                        
                        <td className="py-3">
                          {u.isBanned ? (
                            <span className="px-2 py-0.5 rounded font-black text-[9px] uppercase border bg-red-500/10 border-red-500/20 text-red-500">
                              Banned
                            </span>
                          ) : (
                            <span className={`px-2 py-0.5 rounded font-black text-[9px] uppercase border ${
                              u.status === 'online' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-slate-800 border-slate-700 text-slate-400'
                            }`}>
                              {u.status}
                            </span>
                          )}
                        </td>

                        <td className="py-3 text-right">
                          {u.role !== 'admin' && (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => addCoins(u._id, 500)}
                                className="px-2 py-1.5 rounded bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 font-bold text-[10px] hover:bg-yellow-500/20"
                              >
                                +500c
                              </button>
                              <button
                                onClick={() => addCoins(u._id, -500)}
                                className="px-2 py-1.5 rounded bg-amber-700/10 border border-amber-700/20 text-amber-500 font-bold text-[10px] hover:bg-amber-700/20"
                              >
                                -500c
                              </button>
                              <button
                                onClick={() => resetStats(u._id)}
                                className="px-2 py-1.5 rounded bg-slate-900 border border-slate-800 hover:border-slate-600 text-slate-300 font-bold text-[10px]"
                              >
                                Wipe Stats
                              </button>
                              <button
                                onClick={() => toggleBan(u._id)}
                                className={`px-2 py-1.5 rounded font-bold text-[10px] border ${
                                  u.isBanned
                                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20'
                                    : 'bg-red-500/10 border-red-500/20 text-red-500 hover:bg-red-500/20'
                                }`}
                              >
                                {u.isBanned ? 'Unban' : 'Ban Account'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Section: Shop Creator */}
          {activeSection === 'shop' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 text-left">
              {/* Creator Form (5 columns) */}
              <div className="lg:col-span-5 glass-panel-heavy p-6 rounded-2xl flex flex-col gap-4">
                <h3 className="font-extrabold text-base border-b border-slate-900 pb-2">Create Shop Item</h3>
                
                <form onSubmit={handleCreateShopItem} className="flex flex-col gap-3.5 text-xs text-slate-400">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="uppercase font-black text-[10px]">Item Key ID</label>
                      <input
                        type="text"
                        placeholder="e.g. skin_matrix"
                        value={shopItemId}
                        onChange={e => setShopItemId(e.target.value)}
                        className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200"
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="uppercase font-black text-[10px]">Display Name</label>
                      <input
                        type="text"
                        placeholder="e.g. Matrix Bomb"
                        value={shopName}
                        onChange={e => setShopName(e.target.value)}
                        className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200"
                        required
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="uppercase font-black text-[10px]">Description</label>
                    <textarea
                      placeholder="Cosmetic details description..."
                      value={shopDesc}
                      onChange={e => setShopDesc(e.target.value)}
                      className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200 h-16 resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="uppercase font-black text-[10px]">Category</label>
                      <select
                        value={shopCategory}
                        onChange={e => setShopCategory(e.target.value as any)}
                        className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200 focus:outline-none"
                      >
                        <option value="tiles">Tile Skins</option>
                        <option value="bombs">Bomb Skins</option>
                        <option value="themes">Board Themes</option>
                        <option value="borders">Profile Borders</option>
                        <option value="name_colors">Name Colors</option>
                        <option value="effects">Win Effects</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="uppercase font-black text-[10px]">Cost</label>
                      <input
                        type="number"
                        value={shopCost}
                        onChange={e => setShopCost(parseInt(e.target.value))}
                        className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="flex flex-col gap-1">
                      <label className="uppercase font-black text-[10px]">Currency</label>
                      <select
                        value={shopCurrency}
                        onChange={e => setShopCurrency(e.target.value as any)}
                        className="bg-slate-950 border border-slate-850 rounded-xl px-2 py-2 text-slate-200"
                      >
                        <option value="coins">Coins</option>
                        <option value="gems">Gems</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="uppercase font-black text-[10px]">Rarity</label>
                      <select
                        value={shopRarity}
                        onChange={e => setShopRarity(e.target.value as any)}
                        className="bg-slate-950 border border-slate-850 rounded-xl px-2 py-2 text-slate-200"
                      >
                        <option value="common">Common</option>
                        <option value="rare">Rare</option>
                        <option value="epic">Epic</option>
                        <option value="legendary">Legendary</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="uppercase font-black text-[10px]">Preview Icon</label>
                      <input
                        type="text"
                        value={shopPreview}
                        onChange={e => setShopPreview(e.target.value)}
                        className="bg-slate-950 border border-slate-850 rounded-xl px-2 py-2 text-slate-200 text-center"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-black uppercase text-xs shadow-[0_0_8px_rgba(239,68,68,0.2)] mt-2"
                  >
                    Add Shop Item
                  </button>
                </form>
              </div>

              {/* Items List (7 columns) */}
              <div className="lg:col-span-7 glass-panel p-6 rounded-2xl flex flex-col gap-4">
                <h3 className="font-extrabold text-base border-b border-slate-900 pb-2">Active Store Items ({shopItems.length})</h3>
                <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto pr-2 custom-scrollbar">
                  {shopItems.map((item) => (
                    <div key={item._id} className="p-3.5 bg-slate-900/40 border border-slate-850 rounded-xl flex items-center justify-between text-xs">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{item.previewUrl || '📦'}</span>
                        <div>
                          <h4 className="font-bold text-slate-200">{item.name}</h4>
                          <p className="text-[10px] text-slate-500 uppercase font-black">{item.category} • {item.rarity}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-slate-300">
                          {item.currency === 'coins' ? '💰' : '💎'} {item.cost}
                        </span>
                        <button
                          onClick={() => handleDeleteShopItem(item.itemId)}
                          className="p-1 rounded hover:bg-red-500/10 text-red-400 border border-transparent hover:border-red-500/20"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Section: Challenges Creator */}
          {activeSection === 'challenges' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 text-left">
              {/* Creator Form (5 columns) */}
              <div className="lg:col-span-5 glass-panel-heavy p-6 rounded-2xl flex flex-col gap-4">
                <h3 className="font-extrabold text-base border-b border-slate-900 pb-2">Create Challenge</h3>
                
                <form onSubmit={handleCreateChallenge} className="flex flex-col gap-3.5 text-xs text-slate-400">
                  <div className="flex flex-col gap-1">
                    <label className="uppercase font-black text-[10px]">Mission Title</label>
                    <input
                      type="text"
                      placeholder="e.g. Speed Master"
                      value={chalTitle}
                      onChange={e => setChalTitle(e.target.value)}
                      className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200"
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="uppercase font-black text-[10px]">Mission Description</label>
                    <textarea
                      placeholder="Clear a game under 30 seconds..."
                      value={chalDesc}
                      onChange={e => setChalDesc(e.target.value)}
                      className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200 h-16 resize-none"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="uppercase font-black text-[10px]">Type</label>
                      <select
                        value={chalType}
                        onChange={e => setChalType(e.target.value as any)}
                        className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200 focus:outline-none"
                      >
                        <option value="daily">Daily Mission</option>
                        <option value="weekly">Weekly Objective</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="uppercase font-black text-[10px]">Target Type</label>
                      <select
                        value={chalTargetType}
                        onChange={e => setChalTargetType(e.target.value as any)}
                        className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200 focus:outline-none"
                      >
                        <option value="win_games">Win Games</option>
                        <option value="play_games">Play Games</option>
                        <option value="duration">Max Duration</option>
                        <option value="xp_earned">XP Earned</option>
                        <option value="collect_coins">Coins Earned</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <div className="flex flex-col gap-1">
                      <label className="uppercase font-black text-[10px]">Target</label>
                      <input
                        type="number"
                        value={chalTargetVal}
                        onChange={e => setChalTargetVal(parseInt(e.target.value))}
                        className="bg-slate-950 border border-slate-850 rounded-xl px-2 py-2 text-slate-200"
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="uppercase font-black text-[10px]">XP Reward</label>
                      <input
                        type="number"
                        value={chalXpReward}
                        onChange={e => setChalXpReward(parseInt(e.target.value))}
                        className="bg-slate-950 border border-slate-850 rounded-xl px-2 py-2 text-slate-200"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="uppercase font-black text-[10px]">Coins</label>
                      <input
                        type="number"
                        value={chalCoinsReward}
                        onChange={e => setChalCoinsReward(parseInt(e.target.value))}
                        className="bg-slate-950 border border-slate-850 rounded-xl px-2 py-2 text-slate-200"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="uppercase font-black text-[10px]">Gems</label>
                      <input
                        type="number"
                        value={chalGemsReward}
                        onChange={e => setChalGemsReward(parseInt(e.target.value))}
                        className="bg-slate-950 border border-slate-850 rounded-xl px-2 py-2 text-slate-200"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-black uppercase text-xs shadow-[0_0_8px_rgba(239,68,68,0.2)] mt-2"
                  >
                    Publish Challenge
                  </button>
                </form>
              </div>

              {/* Challenges list (7 columns) */}
              <div className="lg:col-span-7 glass-panel p-6 rounded-2xl flex flex-col gap-4">
                <h3 className="font-extrabold text-base border-b border-slate-900 pb-2">Active Challenge Missions</h3>
                <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto pr-2 custom-scrollbar">
                  {challenges.map((c) => {
                    const chal = c.challenge || c; // Support direct populate templates or pc mapping
                    if (!chal) return null;
                    return (
                      <div key={chal._id} className="p-3.5 bg-slate-900/40 border border-slate-850 rounded-xl flex items-center justify-between text-xs">
                        <div>
                          <h4 className="font-bold text-slate-200">{chal.title}</h4>
                          <p className="text-[10px] text-slate-500">{chal.description}</p>
                          <span className="text-[9px] font-bold text-cyan-400 uppercase mt-0.5 block">
                            Target: {chal.targetValue} {chal.targetType.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right text-[10px] font-bold text-slate-400">
                            {chal.coinsReward > 0 && <span className="block text-yellow-500">+{chal.coinsReward}c</span>}
                            {chal.gemsReward > 0 && <span className="block text-cyan-400">+{chal.gemsReward}💎</span>}
                            {chal.xpReward > 0 && <span className="block text-indigo-400">+{chal.xpReward}XP</span>}
                          </div>
                          <button
                            onClick={() => handleDeleteChallenge(chal._id)}
                            className="p-1 rounded hover:bg-red-500/10 text-red-400 border border-transparent hover:border-red-500/20"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

        </main>
      )}
    </div>
  );
};
export default Admin;
