import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth, UserProfile } from '../context/AuthContext';
import { useGameSocket } from '../context/SocketContext';
import { 
  Trophy, Coins, LogOut, Play, Compass, ShoppingBag, 
  UserPlus, Check, X, Shield, Star, RotateCw, Calendar, ArrowRight,
  Bell, Trash2, MessageSquare, Send, Globe, MessageCircle, Info, Backpack, Gift
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../utils/audio';

export const Dashboard: React.FC = () => {
  const { user, logout, refreshProfile, updateUserStats } = useAuth();
  const { socket, createRoom, joinRoom, roomState } = useGameSocket();
  const navigate = useNavigate();

  const [lobbyCode, setLobbyCode] = useState('');
  const [dailyCheckinClaimed, setDailyCheckinClaimed] = useState(false);
  const [consecutiveLogins, setConsecutiveLogins] = useState(0);
  const [calendar, setCalendar] = useState<any[]>([]);
  const [luckySpinClaimable, setLuckySpinClaimable] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [spinResult, setSpinResult] = useState<string | null>(null);
  const [friends, setFriends] = useState<any[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [recentMatches, setRecentMatches] = useState<any[]>([]);
  const [achievements, setAchievements] = useState<any[]>([]);

  // Phase 2 Notification & Chat states
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [chatText, setChatText] = useState('');
  const [activePrivateRecipient, setActivePrivateRecipient] = useState<any | null>(null);

  // Profile Edit modal states
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [bioInput, setBioInput] = useState(user?.bio || '');
  const [countryInput, setCountryInput] = useState(user?.country || '');
  const [favGameInput, setFavGameInput] = useState(user?.favoriteGame || 'Hidden Bomb');
  const [avatarInput, setAvatarInput] = useState(user?.avatar || '');
  const [activeBorderInput, setActiveBorderInput] = useState(user?.activeBorder || 'default');
  const [pendingInviteFriendId, setPendingInviteFriendId] = useState<string | null>(null);
  const [playerChallenges, setPlayerChallenges] = useState<any[]>([]);
  const [party, setParty] = useState<any>(null);
  const [partyCodeInput, setPartyCodeInput] = useState('');

  useEffect(() => {
    if (user) {
      setBioInput(user.bio || '');
      setCountryInput(user.country || '');
      setFavGameInput(user.favoriteGame || 'Hidden Bomb');
      setAvatarInput(user.avatar || '');
      setActiveBorderInput(user.activeBorder || 'default');
    }
  }, [user]);

  useEffect(() => {
    if (roomState) {
      navigate(`/multiplayer/${roomState.roomCode}`);
    }
  }, [roomState, navigate]);

  useEffect(() => {
    if (roomState && pendingInviteFriendId && socket && user) {
      socket.emit('send_game_invite', {
        senderId: user.id,
        receiverId: pendingInviteFriendId,
        roomCode: roomState.roomCode
      });
      toast.success('Match invitation dispatched!');
      setPendingInviteFriendId(null);
    }
  }, [roomState, pendingInviteFriendId, socket, user]);

  const loadDashboardData = async () => {
    try {
      // 1. Fetch Profile Extras
      const profileRes = await axios.get('/api/auth/profile');
      setAchievements(profileRes.data.achievements || []);

      const historyRes = await axios.get('/api/game/history');
      const historyData = historyRes.data.history || historyRes.data;
      setRecentMatches(Array.isArray(historyData) ? historyData : []);

      // 2. Fetch Checkin/Spin status
      const dailyRes = await axios.get('/api/game/daily-checkin');
      setDailyCheckinClaimed(!dailyRes.data.claimable);
      setConsecutiveLogins(dailyRes.data.consecutiveLogins || 0);
      setCalendar(dailyRes.data.calendar || []);

      const spinRes = await axios.get('/api/game/lucky-spin');
      setLuckySpinClaimable(spinRes.data.claimable);

      // 3. Fetch Friends
      const friendsRes = await axios.get('/api/auth/friends');
      setFriends(friendsRes.data.friends || []);
      setPendingRequests(friendsRes.data.pending || []);

      // 4. Fetch Notifications
      const notifRes = await axios.get('/api/notifications');
      setNotifications(notifRes.data || []);

      // 5. Fetch Challenges
      const chalRes = await axios.get('/api/challenges');
      setPlayerChallenges(chalRes.data || []);
    } catch (err) {
      console.error('Failed to load dashboard statistics');
    }
  };

  useEffect(() => {
    if (user) {
      loadDashboardData();
    }
  }, [user]);

  // Real-Time Socket binding
  useEffect(() => {
    if (socket && user) {
      socket.emit('register_user', { userId: user.id });

      socket.on('new_notification', (notif: any) => {
        setNotifications(prev => [notif, ...prev]);
        toast.success(`Notification: ${notif.title}`);
        refreshProfile();
      });

      socket.on('party_state', (state: any) => {
        setParty(state);
      });

      socket.on('party_invite', ({ partyCode, leaderName }: any) => {
        toast((t) => (
          <div className="flex flex-col gap-2 p-1 text-slate-100 text-left">
            <p className="text-xs font-bold">Party Invite from {leaderName}!</p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => toast.dismiss(t.id)}
                className="text-[10px] bg-slate-800 px-2 py-1 rounded"
              >
                Decline
              </button>
              <button
                onClick={() => {
                  toast.dismiss(t.id);
                  socket.emit('join_party', { partyCode, userId: user.id });
                }}
                className="bg-purple-500 text-white font-extrabold text-[10px] py-1 px-2.5 rounded shadow-[0_0_8px_rgba(168,85,247,0.4)]"
              >
                Join
              </button>
            </div>
          </div>
        ), { duration: 8000 });
      });

      socket.on('receive_global_msg', (msg: any) => {
        setChatMessages(prev => [...prev, msg]);
      });

      socket.on('receive_private_msg', (msg: any) => {
        setChatMessages(prev => [...prev, msg]);
      });

      socket.on('user_status_changed', ({ userId, status }: any) => {
        setFriends(prev => prev.map(f => f._id === userId ? { ...f, status } : f));
      });

      socket.on('receive_game_invite', (invite: any) => {
        toast((t) => (
          <div className="flex flex-col gap-2 p-1 text-slate-100 text-left">
            <p className="text-xs font-bold">{invite.senderUsername} invited you to play!</p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => toast.dismiss(t.id)}
                className="text-[10px] bg-slate-800 px-2 py-1 rounded"
              >
                Decline
              </button>
              <button
                onClick={() => {
                  toast.dismiss(t.id);
                  joinRoom(invite.roomCode, false);
                }}
                className="bg-cyan-500 text-slate-950 font-extrabold text-[10px] py-1 px-2.5 rounded shadow-[0_0_8px_rgba(6,182,212,0.4)]"
              >
                Accept
              </button>
            </div>
          </div>
        ), { duration: 8000 });
      });

      return () => {
        socket.off('new_notification');
        socket.off('receive_global_msg');
        socket.off('receive_private_msg');
        socket.off('user_status_changed');
        socket.off('receive_game_invite');
        socket.off('party_state');
        socket.off('party_invite');
      };
    }
  }, [socket, user]);

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await axios.put(`/api/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, read: true } : n));
    } catch (err) {}
  };

  const handleClearNotifications = async () => {
    try {
      await axios.delete('/api/notifications');
      setNotifications([]);
    } catch (err) {}
  };

  // Audio trigger on button hover
  const handleHover = () => {
    audioEngine.playHover();
  };

  // Auth logout
  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await axios.put('/api/auth/profile/update', {
        bio: bioInput.trim(),
        country: countryInput.trim(),
        favoriteGame: favGameInput,
        avatar: avatarInput.trim(),
        activeBorder: activeBorderInput
      });
      toast.success(res.data.message);
      setShowProfileModal(false);
      refreshProfile();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update profile.');
    }
  };

  // Launch Single Player
  const startSinglePlayer = (mode: string) => {
    audioEngine.playClick();
    navigate(`/play/${mode}`);
  };

  // Lobby Creators
  const handleCreateMultiplayer = (mode: string) => {
    audioEngine.playClick();
    createRoom(mode);
  };

  const handleJoinMultiplayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lobbyCode.trim()) return;
    audioEngine.playClick();
    joinRoom(lobbyCode.trim(), false);
  };

  // Daily checkin handler
  const handleDailyCheckin = async () => {
    try {
      audioEngine.playClick();
      const res = await axios.post('/api/game/daily-checkin');
      audioEngine.playCoin();
      toast.success(res.data.message);
      setDailyCheckinClaimed(true);
      updateUserStats(res.data.user);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to claim daily reward.');
    }
  };

  // Lucky Spin handler
  const handleLuckySpin = async () => {
    if (spinning) return;
    try {
      audioEngine.playClick();
      setSpinning(true);
      
      const res = await axios.post('/api/game/lucky-spin');
      
      // Simulate spinning rotation
      setTimeout(() => {
        audioEngine.playVictory();
        setSpinResult(res.data.message);
        setLuckySpinClaimable(false);
        setSpinning(false);
        updateUserStats(res.data.user);
        toast.success(res.data.message);
      }, 3000);
    } catch (err: any) {
      setSpinning(false);
      toast.error(err.response?.data?.message || 'Failed to trigger lucky spin.');
    }
  };

  // Friends search
  const handleSearchUsers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery) return;
    try {
      const res = await axios.get(`/api/auth/search?q=${searchQuery}`);
      setSearchResults(res.data);
    } catch (err) {
      toast.error('Search failed.');
    }
  };

  const sendFriendRequest = async (receiverId: string) => {
    try {
      await axios.post('/api/auth/friend-request', { receiverId });
      toast.success('Friend request sent!');
      setSearchResults(prev => prev.filter(u => u._id !== receiverId));
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Request failed.');
    }
  };

  const respondFriendRequest = async (requestId: string, status: 'accepted' | 'declined') => {
    try {
      await axios.post('/api/auth/friend-request/respond', { requestId, status });
      toast.success(`Friend request ${status}`);
      setPendingRequests(prev => prev.filter(r => r._id !== requestId));
      // Refresh friends
      const friendsRes = await axios.get('/api/auth/friends');
      setFriends(friendsRes.data.friends || []);
    } catch (err) {
      toast.error('Operation failed.');
    }
  };

  const handleInviteFriend = (friendId: string) => {
    audioEngine.playClick();
    setPendingInviteFriendId(friendId);
    createRoom('medium'); // automatically generates room and triggers useEffect
  };

  const handleRemoveFriend = async (friendId: string) => {
    audioEngine.playClick();
    try {
      await axios.post('/api/auth/friends/remove', { friendId });
      toast.success('Friend removed');
      setFriends(prev => prev.filter(f => f._id !== friendId));
    } catch (err) {
      toast.error('Failed to remove friend.');
    }
  };

  if (!user) return null;

  // Level progress bar percentage
  const nextLevelXP = 1000;
  const currentXP = user.xp % 1000;
  const levelProgress = (currentXP / nextLevelXP) * 100;

  return (
    <div className="min-h-screen bg-slate-950 matrix-bg text-slate-100 flex flex-col pb-12">
      {/* Top Header */}
      <header className="w-full border-b border-slate-900 bg-slate-950/80 backdrop-blur px-6 py-4 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2">
            <div className="w-9 h-9 rounded bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center font-black text-slate-950 text-lg shadow-[0_0_10px_rgba(6,182,212,0.4)]">
              💣
            </div>
            <span className="font-extrabold text-lg tracking-wider bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-indigo-500">
              BOMBVERSE
            </span>
          </Link>

          <div className="flex items-center gap-4">
            <Link 
              to="/store" 
              onMouseEnter={handleHover}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 hover:bg-yellow-500/20 text-xs font-bold transition-all"
            >
              <ShoppingBag className="w-3.5 h-3.5" /> Shop
            </Link>

            <Link 
              to="/inventory" 
              onMouseEnter={handleHover}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 hover:bg-indigo-500/20 text-xs font-bold transition-all"
            >
              <Backpack className="w-3.5 h-3.5" /> Inventory
            </Link>

            <Link 
              to="/battlepass" 
              onMouseEnter={handleHover}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-400 hover:bg-purple-500/20 text-xs font-bold transition-all"
            >
              <Gift className="w-3.5 h-3.5" /> Pass
            </Link>

            <Link 
              to="/leaderboard" 
              onMouseEnter={handleHover}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 hover:bg-cyan-500/20 text-xs font-bold transition-all"
            >
              <Trophy className="w-3.5 h-3.5" /> Leaderboard
            </Link>

            {user.role === 'admin' && (
              <Link 
                to="/admin" 
                onMouseEnter={handleHover}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 hover:bg-rose-500/20 text-xs font-bold transition-all"
              >
                <Shield className="w-3.5 h-3.5" /> Admin
              </Link>
            )}

            {/* Notification Center Trigger */}
            <div className="relative">
              <button 
                onClick={() => {
                  audioEngine.playClick();
                  setShowNotifications(!showNotifications);
                }}
                className={`p-2 rounded-lg bg-slate-900 border transition-colors relative ${
                  showNotifications ? 'border-cyan-500 text-cyan-400 font-bold' : 'border-slate-800 text-slate-400 hover:text-white'
                }`}
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {notifications.some(n => !n.read) && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.8)] animate-pulse" />
                )}
              </button>

              {/* Notifications Dropdown Panel */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 bg-slate-950/95 border border-slate-850 rounded-xl shadow-2xl p-4 z-50 backdrop-blur-md flex flex-col gap-3">
                  <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                    <span className="font-extrabold text-xs text-slate-400 uppercase tracking-wider">Notifications</span>
                    {notifications.length > 0 && (
                      <button 
                        onClick={handleClearNotifications}
                        className="text-[10px] text-rose-400 hover:text-rose-300 font-bold flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> Clear All
                      </button>
                    )}
                  </div>
                  <div className="flex flex-col gap-2 max-h-64 overflow-y-auto custom-scrollbar">
                    {notifications.length === 0 ? (
                      <p className="text-center text-[10px] text-slate-600 py-6 font-bold">All caught up!</p>
                    ) : (
                      notifications.map((n) => (
                        <div 
                          key={n._id}
                          className={`p-2.5 rounded-lg border text-left text-xs transition-all relative ${
                            n.read 
                              ? 'bg-slate-900/20 border-slate-900 text-slate-400' 
                              : 'bg-slate-900/60 border-cyan-500/30 text-slate-100 shadow-[0_0_8px_rgba(6,182,212,0.05)]'
                          }`}
                        >
                          <div className="flex justify-between items-start mb-0.5">
                            <span className="font-black text-[8px] uppercase text-cyan-400 tracking-wider">
                              {n.type.replace('_', ' ')}
                            </span>
                            {!n.read && (
                              <button 
                                onClick={() => handleMarkNotificationRead(n._id)}
                                className="text-[10px] text-cyan-500 hover:text-cyan-400 font-bold"
                                title="Mark read"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <h4 className="font-bold text-slate-200">{n.title}</h4>
                          <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">{n.message}</p>
                          
                          {n.type === 'match_invite' && (
                            <button
                              onClick={() => {
                                const match = n.message.match(/room (\w+)/);
                                if (match && match[1]) {
                                  joinRoom(match[1], false);
                                  setShowNotifications(false);
                                }
                              }}
                              className="mt-2 w-full py-1 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black rounded text-[10px] uppercase transition-all shadow-[0_0_6px_rgba(6,182,212,0.3)]"
                            >
                              Join Match Room
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button 
              onClick={handleLogout}
              className="p-2 rounded-lg bg-slate-900 hover:bg-red-500/20 hover:text-red-500 transition-colors border border-slate-800"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Grid Wrapper */}
      <main className="max-w-7xl w-full mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8">
        
        {/* Left Side: Profile Stats & Rewards (4 Cols) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          {/* Profile Card */}
          <div className="glass-panel-heavy p-6 rounded-2xl flex flex-col items-center gap-4 relative">
            <div className="relative">
              <img 
                src={user.avatar} 
                alt={user.username} 
                className={`w-24 h-24 rounded-2xl bg-slate-900 border-2 p-1 transition-all duration-300 ${
                  user.activeBorder === 'neon_border' ? 'border-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.6)]' :
                  user.activeBorder === 'gold_border' ? 'border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.6)]' :
                  'border-cyan-500/30'
                }`}
              />
              <div className="absolute -bottom-2 -right-2 bg-gradient-to-tr from-cyan-500 to-indigo-600 w-8 h-8 rounded-full border-2 border-slate-950 flex items-center justify-center font-bold text-xs text-slate-950 shadow-[0_0_8px_rgba(6,182,212,0.4)]">
                {user.level}
              </div>
            </div>

            <div className="text-center relative w-full flex flex-col items-center">
              <h2 className="text-2xl font-black tracking-wide flex items-center gap-1.5 justify-center" style={{ color: user.activeNameColor, textShadow: `0 0 10px ${user.activeNameColor}44` }}>
                {user.username}
                <button 
                  onClick={() => {
                    audioEngine.playClick();
                    setShowProfileModal(true);
                  }}
                  className="p-1 rounded text-slate-500 hover:text-white hover:bg-slate-900 border border-transparent hover:border-slate-800 transition-all text-xs"
                  title="Edit Profile"
                >
                  ⚙️
                </button>
              </h2>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-0.5">Level {user.level} {user.rankTitle || 'Beginner'}</p>
              
              {user.bio && (
                <p className="text-[10px] text-slate-500 italic mt-2 max-w-[80%] truncate" title={user.bio}>
                  "{user.bio}"
                </p>
              )}
              {user.country && (
                <span className="text-[9px] font-black text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-850 mt-1.5">
                  📍 {user.country}
                </span>
              )}
            </div>

            {/* Level XP Bar */}
            <div className="w-full flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                <span>XP Progress</span>
                <span>{currentXP} / {nextLevelXP} XP</span>
              </div>
              <div className="w-full h-3 bg-slate-900 border border-slate-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all duration-500" 
                  style={{ width: `${levelProgress}%` }}
                ></div>
              </div>
            </div>

            {/* Coins & XP Details */}
            <div className="grid grid-cols-3 gap-2 w-full border-t border-slate-800 pt-4 mt-2">
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1 text-yellow-500 font-black text-sm">
                  💰 {user.coins}
                </div>
                <span className="text-[9px] text-slate-500 uppercase font-black mt-0.5">Coins</span>
              </div>
              <div className="flex flex-col items-center border-x border-slate-900">
                <div className="flex items-center gap-1 text-cyan-400 font-black text-sm">
                  💎 {user.gems || 0}
                </div>
                <span className="text-[9px] text-slate-500 uppercase font-black mt-0.5">Gems</span>
              </div>
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1 text-indigo-400 font-black text-sm">
                  ⭐ {user.xp}
                </div>
                <span className="text-[9px] text-slate-500 uppercase font-black mt-0.5">Total XP</span>
              </div>
            </div>

            {/* Games Played & Win Percentage */}
            <div className="grid grid-cols-2 gap-4 w-full border-t border-slate-800 pt-4">
              <div className="flex flex-col items-center">
                <span className="text-white font-black text-xl">{user.totalGames}</span>
                <span className="text-[10px] text-slate-500 uppercase font-black">Games Played</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-cyan-400 font-black text-xl">
                  {user.totalGames > 0 ? Math.round((user.wins / user.totalGames) * 100) : 0}%
                </span>
                <span className="text-[10px] text-slate-500 uppercase font-black">Win Rate</span>
              </div>
            </div>

            {/* Wins & Losses */}
            <div className="grid grid-cols-2 gap-4 w-full border-t border-slate-800 pt-4">
              <div className="flex flex-col items-center">
                <span className="text-emerald-400 font-black text-xl">{user.wins}</span>
                <span className="text-[10px] text-slate-500 uppercase font-black">Wins</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-rose-400 font-black text-xl">{user.losses}</span>
                <span className="text-[10px] text-slate-500 uppercase font-black">Losses</span>
              </div>
            </div>

            {/* Streaks */}
            <div className="grid grid-cols-2 gap-4 w-full border-t border-slate-800 pt-4">
              <div className="flex flex-col items-center">
                <span className="text-emerald-400 font-black text-lg">{user.currentStreak} 🔥</span>
                <span className="text-[10px] text-slate-500 uppercase font-black">Current Streak</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-indigo-400 font-black text-lg">{user.highestStreak} 🏆</span>
                <span className="text-[10px] text-slate-500 uppercase font-black">Highest Streak</span>
              </div>
            </div>
          </div>

          {/* Daily reward & Lucky Spin widget */}
          <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4">
            <h3 className="font-extrabold text-base border-b border-slate-800 pb-2">Lobby Rewards</h3>
            
            {/* Daily 7-Day Calendar Reward Widget */}
            <div className="flex flex-col gap-3 bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-emerald-400" />
                  <div className="text-left">
                    <h4 className="font-bold text-sm">7-Day Reward Calendar</h4>
                    <p className="text-[10px] text-slate-500 font-semibold">Streak: {consecutiveLogins} Days</p>
                  </div>
                </div>
                <button
                  disabled={dailyCheckinClaimed}
                  onClick={handleDailyCheckin}
                  className={`text-xs px-4 py-1.5 rounded-lg font-bold transition-all ${
                    dailyCheckinClaimed
                      ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                      : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                  }`}
                >
                  {dailyCheckinClaimed ? 'Claimed' : 'Check In'}
                </button>
              </div>

              {/* 7 Days Cards Grid */}
              <div className="grid grid-cols-7 gap-1.5 w-full">
                {(calendar.length > 0 ? calendar : [
                  { day: 1, coins: 100, xp: 50 },
                  { day: 2, coins: 150, xp: 75 },
                  { day: 3, coins: 200, xp: 100 },
                  { day: 4, coins: 250, xp: 125 },
                  { day: 5, coins: 300, xp: 150 },
                  { day: 6, coins: 400, xp: 200 },
                  { day: 7, coins: 600, xp: 300 }
                ]).map((dayReward: any) => {
                  const isCurrent = dayReward.day === consecutiveLogins + (dailyCheckinClaimed ? 0 : 1);
                  const isCompleted = dayReward.day <= consecutiveLogins;
                  return (
                    <div
                      key={dayReward.day}
                      className={`flex flex-col items-center justify-center p-2 rounded-lg border transition-all ${
                        isCurrent && !dailyCheckinClaimed
                          ? 'bg-emerald-500/10 border-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.15)] animate-pulse'
                          : isCompleted
                          ? 'bg-slate-950/60 border-slate-850 text-slate-500'
                          : 'bg-slate-950/20 border-slate-900/60 text-slate-400'
                      }`}
                    >
                      <span className="text-[8px] uppercase font-black block">Day {dayReward.day}</span>
                      <span className="text-xs my-0.5 block">💎</span>
                      <span className="text-[9px] font-bold text-yellow-500">+{dayReward.coins}c</span>
                      <span className="text-[8px] font-bold text-indigo-400">+{dayReward.xp}XP</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Lucky Spin Wheel Widget */}
            <div className="flex flex-col items-center gap-4 bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
              <div className="flex items-center gap-3 w-full border-b border-slate-800 pb-3">
                <div className="p-2.5 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-400">
                  <RotateCw className={`w-5 h-5 ${spinning ? 'animate-spin' : ''}`} />
                </div>
                <div className="text-left flex-grow">
                  <h4 className="font-bold text-sm">Lucky Spin</h4>
                  <p className="text-[10px] text-slate-500 font-semibold">Try your luck every 24 hours</p>
                </div>
              </div>

              {/* Graphical spin representation */}
              <div className="relative w-28 h-28 rounded-full border-4 border-purple-500/40 flex items-center justify-center overflow-hidden">
                <div 
                  className={`w-full h-full absolute transition-all duration-[3000ms] ease-out rounded-full`}
                  style={{
                    transform: spinning ? 'rotate(1440deg)' : 'rotate(0deg)',
                    background: 'conic-gradient(from 0deg, #3b82f6 0%, #10b981 25%, #ef4444 50%, #f59e0b 75%, #3b82f6 100%)'
                  }}
                ></div>
                <div className="w-16 h-16 rounded-full bg-slate-950 border border-slate-800 z-10 flex items-center justify-center font-black text-lg">
                  💎
                </div>
              </div>

              <button
                disabled={!luckySpinClaimable || spinning}
                onClick={handleLuckySpin}
                className={`w-full py-2.5 rounded-lg font-bold transition-all text-xs ${
                  !luckySpinClaimable || spinning
                    ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                    : 'bg-purple-500 text-white hover:bg-purple-400 shadow-[0_0_12px_rgba(168,85,247,0.3)]'
                }`}
              >
                {spinning ? 'Spinning...' : 'Spin the Wheel'}
              </button>

              {spinResult && (
                <p className="text-xs text-purple-400 font-bold text-center mt-1 animate-pulse">
                  {spinResult}
                </p>
              )}
            </div>
          </div>

          {/* Active Missions Card */}
          <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4 text-left">
            <h3 className="font-extrabold text-base border-b border-slate-800 pb-2 flex items-center justify-between">
              <span>🎯 Combat Missions</span>
              <span className="text-[9px] font-black text-slate-500 uppercase">Claims rewards</span>
            </h3>

            <div className="flex flex-col gap-3">
              {playerChallenges.length === 0 ? (
                <p className="text-center text-[10px] text-slate-600 py-6 font-bold">No active missions today.</p>
              ) : (
                playerChallenges.map((pc: any) => {
                  const chal = pc.challenge;
                  if (!chal) return null;
                  const ratio = Math.min((pc.progress / chal.targetValue) * 100, 100);

                  return (
                    <div key={pc._id} className="p-3 bg-slate-900/40 border border-slate-850 rounded-xl relative overflow-hidden flex flex-col gap-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full ${
                            chal.type === 'daily' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                          }`}>
                            {chal.type}
                          </span>
                          <h4 className="font-bold text-xs mt-1 text-slate-200">{chal.title}</h4>
                          <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">{chal.description}</p>
                        </div>

                        {pc.claimed ? (
                          <span className="text-[9px] text-slate-600 font-extrabold uppercase mt-1">Claimed</span>
                        ) : pc.completed ? (
                          <button
                            onClick={async () => {
                              try {
                                audioEngine.playClick();
                                const res = await axios.post('/api/challenges/claim', { playerChallengeId: pc._id });
                                toast.success(res.data.message);
                                // Refresh stats
                                refreshProfile();
                                loadDashboardData();
                              } catch (err) {
                                toast.error('Failed to claim rewards.');
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[9px] font-black uppercase animate-pulse shrink-0"
                          >
                            Claim
                          </button>
                        ) : (
                          <span className="text-[9px] text-slate-500 font-extrabold mt-1">
                            {pc.progress}/{chal.targetValue}
                          </span>
                        )}
                      </div>

                      {/* Progress bar */}
                      <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-850">
                        <div 
                          className={`h-full transition-all duration-300 ${pc.completed ? 'bg-emerald-400' : chal.type === 'daily' ? 'bg-cyan-400' : 'bg-purple-400'}`}
                          style={{ width: `${ratio}%` }}
                        />
                      </div>

                      {/* Rewards label */}
                      <div className="flex gap-2 text-[9px] text-slate-400 font-bold justify-end mt-0.5">
                        {chal.coinsReward > 0 && <span className="text-yellow-500">💰+{chal.coinsReward}</span>}
                        {chal.gemsReward > 0 && <span className="text-cyan-400">💎+{chal.gemsReward}</span>}
                        {chal.xpReward > 0 && <span className="text-indigo-400">⭐+{chal.xpReward}</span>}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Game Modes & Multiplayer Setup (8 Cols) */}
        <div className="lg:col-span-8 flex flex-col gap-6 text-left">
          
          {/* Game Launcher Banner */}
          <div className="relative rounded-2xl overflow-hidden border border-cyan-500/20 bg-gradient-to-r from-cyan-950/45 to-indigo-950/45 p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
            <div className="flex flex-col gap-1 text-center sm:text-left">
              <span className="text-[9px] font-black uppercase text-cyan-400 tracking-wider">New Features Released</span>
              <h3 className="text-lg font-black text-white">BombVerse Game Hub</h3>
              <p className="text-xs text-slate-400 max-w-md font-medium leading-tight">
                Play Rock Paper Scissors, Snake, Memory Match, Tic Tac Toe, or lane racers. Fully integrated with shared XP and coins.
              </p>
            </div>
            <button
              onClick={() => {
                audioEngine.playClick();
                navigate('/dashboard/launcher');
              }}
              className="py-3 px-6 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black uppercase text-xs rounded-xl shadow-[0_0_12px_rgba(6,182,212,0.3)] shrink-0 flex items-center gap-1.5"
            >
              Open Game Launcher
            </button>
          </div>

          {/* Game Modes Section */}
          <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4">
            <h3 className="font-extrabold text-xl bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
              Single-Player Missions
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { name: 'Easy', size: '5x5', bombs: 1, desc: 'Ideal for training.', color: 'from-emerald-500/10 to-teal-500/10 border-emerald-500/20 text-emerald-400' },
                { name: 'Medium', size: '7x7', bombs: 3, desc: 'Balanced risk layout.', color: 'from-blue-500/10 to-cyan-500/10 border-blue-500/20 text-cyan-400' },
                { name: 'Hard', size: '10x10', bombs: 8, desc: 'Sappers only.', color: 'from-orange-500/10 to-yellow-500/10 border-orange-500/20 text-orange-400' },
                { name: 'Extreme', size: '15x15', bombs: 20, desc: 'Pure tactical chaos.', color: 'from-red-500/10 to-rose-500/10 border-red-500/20 text-red-500' }
              ].map((tier) => (
                <div 
                  key={tier.name}
                  className={`border rounded-xl p-4 flex flex-col gap-3 justify-between bg-gradient-to-br ${tier.color}`}
                >
                  <div>
                    <h4 className="font-black text-lg">{tier.name}</h4>
                    <p className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">{tier.size} • {tier.bombs} Bomb{tier.bombs > 1 && 's'}</p>
                    <p className="text-xs text-slate-400 mt-2 font-medium leading-tight">{tier.desc}</p>
                  </div>
                  <button
                    onClick={() => startSinglePlayer(tier.name.toLowerCase())}
                    className="w-full py-2 bg-slate-900/80 hover:bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Start
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Competitive Arena Section */}
          <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4">
            <h3 className="font-extrabold text-xl bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
              Competitive Arena & Tournaments
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {/* Card 1: Ranked Search */}
              <div className="border border-purple-500/20 rounded-xl p-4 flex flex-col gap-3 justify-between bg-purple-500/5">
                <div>
                  <h4 className="font-black text-sm text-purple-400 uppercase tracking-wider">Ranked Queue</h4>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">MMR Matchmaking</p>
                  <p className="text-xs text-slate-400 mt-2 font-medium leading-tight">Climb standings tiers from Bronze up to Champion.</p>
                </div>
                <button
                  onClick={() => {
                    audioEngine.playClick();
                    navigate('/queue');
                  }}
                  className="w-full py-2 bg-purple-500 hover:bg-purple-400 text-slate-950 rounded-lg text-xs font-black uppercase text-center"
                >
                  Enter Queue
                </button>
              </div>

              {/* Card 2: AI Practice */}
              <div className="border border-cyan-500/20 rounded-xl p-4 flex flex-col gap-3 justify-between bg-cyan-500/5">
                <div>
                  <h4 className="font-black text-sm text-cyan-400 uppercase tracking-wider">AI Practice Bot</h4>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">Practice Mode</p>
                  <p className="text-xs text-slate-400 mt-2 font-medium leading-tight">Train offline or online against simulated bots.</p>
                </div>
                <div className="flex flex-col gap-1">
                  <select
                    id="ai-diff-select"
                    defaultValue="medium"
                    className="w-full py-1 bg-slate-950 border border-slate-850 rounded text-[10px] text-slate-300 focus:outline-none"
                  >
                    <option value="easy">Easy Bot</option>
                    <option value="medium">Medium Bot</option>
                    <option value="hard">Hard Bot</option>
                    <option value="expert">Expert Solver</option>
                  </select>
                  <button
                    onClick={() => {
                      audioEngine.playClick();
                      const select = document.getElementById('ai-diff-select') as HTMLSelectElement;
                      const diff = select?.value || 'medium';
                      socket?.emit('create_ai_room', { userId: user.id, difficulty: diff, mode: 'medium' });
                    }}
                    className="w-full py-2 mt-1 bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-lg text-xs font-black uppercase text-center"
                  >
                    Match Bot
                  </button>
                </div>
              </div>

              {/* Card 3: Tournaments */}
              <div className="border border-yellow-500/20 rounded-xl p-4 flex flex-col gap-3 justify-between bg-yellow-500/5">
                <div>
                  <h4 className="font-black text-sm text-yellow-500 uppercase tracking-wider">Tournaments</h4>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">Bracket Elimination</p>
                  <p className="text-xs text-slate-400 mt-2 font-medium leading-tight">Compete in 8-player bracket championships for gems.</p>
                </div>
                <button
                  onClick={() => {
                    audioEngine.playClick();
                    navigate('/tournaments');
                  }}
                  className="w-full py-2 bg-yellow-500 hover:bg-yellow-400 text-slate-950 rounded-lg text-xs font-black uppercase text-center"
                >
                  View Brackets
                </button>
              </div>

              {/* Card 4: Performance Statistics */}
              <div className="border border-indigo-500/20 rounded-xl p-4 flex flex-col gap-3 justify-between bg-indigo-500/5">
                <div>
                  <h4 className="font-black text-sm text-indigo-400 uppercase tracking-wider">Analytics</h4>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">Player Statistics</p>
                  <p className="text-xs text-slate-400 mt-2 font-medium leading-tight">Check ELO graphs, win ratios, and matches replays.</p>
                </div>
                <button
                  onClick={() => {
                    audioEngine.playClick();
                    navigate('/stats');
                  }}
                  className="w-full py-2 bg-indigo-500 hover:bg-indigo-400 text-slate-950 rounded-lg text-xs font-black uppercase text-center"
                >
                  View Analytics
                </button>
              </div>
            </div>
          </div>

          {/* Multiplayer lobby creation and join */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Create Lobby widget */}
            <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4">
              <h3 className="font-extrabold text-lg flex items-center gap-2">
                <span>⚔️</span> Custom Match
              </h3>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Generate an online game room and share the invite code with a friend. Take turns clicking tiles.
              </p>
              
              <div className="grid grid-cols-2 gap-2 mt-auto pt-2">
                {['Easy', 'Medium', 'Hard', 'Extreme'].map((tier) => (
                  <button
                    key={tier}
                    onClick={() => handleCreateMultiplayer(tier.toLowerCase())}
                    className="py-2 rounded bg-slate-900 hover:bg-slate-800 text-[10px] border border-slate-800 font-bold uppercase transition-all"
                  >
                    {tier}
                  </button>
                ))}
              </div>
            </div>

            {/* Join Room widget */}
            <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4 justify-between border-slate-900">
              <div>
                <h3 className="font-extrabold text-lg flex items-center gap-2">
                  <span>🗝️</span> Invite Code
                </h3>
                <p className="text-slate-400 text-[11px] leading-relaxed mt-1">
                  Enter a friend's active invite lobby code to jump straight into their board as player or spectator.
                </p>
              </div>

              <form onSubmit={handleJoinMultiplayer} className="flex gap-2 mt-auto pt-2">
                <input
                  type="text"
                  placeholder="LOBBY CODE"
                  value={lobbyCode}
                  onChange={e => setLobbyCode(e.target.value)}
                  maxLength={6}
                  className="flex-grow px-3 py-2 rounded-lg glass-input text-xs font-mono tracking-widest text-center"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 font-black text-xs uppercase"
                >
                  Join
                </button>
              </form>
            </div>

            {/* Party Hub widget (Phase 4 Addition) */}
            <div className="glass-panel p-6 rounded-2xl flex flex-col justify-between border-purple-500/20">
              <h3 className="font-extrabold text-lg flex items-center gap-2">
                <span>🎉</span> Party Hub
              </h3>
              
              {party ? (
                <div className="flex flex-col gap-2 mt-2 text-xs">
                  <div className="flex justify-between items-center border-b border-slate-900 pb-1.5">
                    <span className="text-[10px] text-slate-500 font-black uppercase">Party Code:</span>
                    <span className="font-mono text-purple-400 font-extrabold tracking-wider">{party.partyCode}</span>
                  </div>
                  
                  <div className="flex flex-col gap-1 max-h-[80px] overflow-y-auto">
                    {party.members?.map((m: any) => (
                      <div key={m.userId} className="flex justify-between items-center py-0.5 text-[10px] text-slate-400">
                        <span>{m.username} {m.userId === party.leader && '👑'}</span>
                        <span className={m.ready ? 'text-emerald-400' : 'text-slate-500'}>
                          {m.ready ? 'Ready' : 'Not Ready'}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-1.5 mt-2">
                    <button
                      onClick={() => {
                        audioEngine.playClick();
                        const isReady = !party.members.find((m: any) => m.userId === user.id)?.ready;
                        socket?.emit('party_ready_status', { partyCode: party.partyCode, userId: user.id, ready: isReady });
                      }}
                      className="flex-grow py-1.5 rounded bg-slate-900 border border-slate-800 text-[9px] font-black uppercase text-slate-300 hover:text-white"
                    >
                      Toggle Ready
                    </button>
                    {party.leader === user.id && (
                      <button
                        onClick={() => {
                          audioEngine.playClick();
                          navigate('/queue');
                        }}
                        disabled={!party.members.every((m: any) => m.ready)}
                        className="flex-grow py-1.5 rounded bg-purple-500 text-slate-950 text-[9px] font-black uppercase disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Queue party
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2 mt-auto pt-2">
                  <p className="text-slate-400 text-[11px] leading-relaxed mb-1">
                    Create a party room to invite friends, chat, and search matchmaking queues together.
                  </p>
                  <button
                    onClick={() => {
                      audioEngine.playClick();
                      socket?.emit('create_party', { userId: user.id });
                    }}
                    className="w-full py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-slate-950 text-xs font-black uppercase shadow-[0_0_10px_rgba(168,85,247,0.25)]"
                  >
                    Create Party
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Friends & Player Finder Section */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            
            {/* Friends list (7 columns) */}
            <div className="md:col-span-7 glass-panel p-6 rounded-2xl flex flex-col gap-4">
              <h3 className="font-extrabold text-base border-b border-slate-800 pb-2">Friends List</h3>
              
              {friends.length === 0 && (
                <p className="text-center text-xs text-slate-500 py-6 font-semibold">You haven't added any friends yet.</p>
              )}

              <div className="flex flex-col gap-2 max-h-56 overflow-y-auto">
                {friends.map((friend) => (
                  <div key={friend._id} className="flex items-center justify-between bg-slate-900/40 p-2.5 border border-slate-800 rounded-xl hover:border-slate-750 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <img src={friend.avatar} alt={friend.username} className={`w-9 h-9 rounded-lg bg-slate-800 border ${
                          friend.activeBorder === 'neon_border' ? 'border-cyan-400' :
                          friend.activeBorder === 'gold_border' ? 'border-amber-400' :
                          'border-transparent'
                        }`} />
                        <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-slate-950 ${
                          friend.status === 'online' ? 'bg-emerald-500' : 'bg-slate-700'
                        }`} />
                      </div>
                      <div className="text-left">
                        <span className="font-bold text-sm block" style={{ color: friend.activeNameColor }}>
                          {friend.username}
                        </span>
                        <span className="text-[10px] text-slate-400 font-semibold">Level {friend.level} • {friend.status}</span>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      {friend.status === 'online' && (
                        <button
                          onClick={() => handleInviteFriend(friend._id)}
                          className="p-1.5 rounded bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/20 text-[10px] font-bold"
                          title="Invite to Custom Match"
                        >
                          ⚔️ Invite
                        </button>
                      )}
                      <button
                        onClick={() => {
                          audioEngine.playClick();
                          setShowChatDrawer(true);
                          setActivePrivateRecipient(friend);
                        }}
                        className="p-1.5 rounded bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/20 text-[10px] font-bold"
                        title="Direct Message"
                      >
                        💬 Chat
                      </button>
                      <button
                        onClick={() => handleRemoveFriend(friend._id)}
                        className="p-1.5 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-[10px] font-bold font-mono"
                        title="Remove Friend"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Friend Finder & Requests (5 columns) */}
            <div className="md:col-span-5 glass-panel p-6 rounded-2xl flex flex-col gap-4">
              <h3 className="font-extrabold text-base border-b border-slate-800 pb-2">Add Players</h3>
              
              {/* Query form */}
              <form onSubmit={handleSearchUsers} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Username..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="flex-grow px-3 py-1.5 rounded-lg glass-input text-xs"
                />
                <button
                  type="submit"
                  className="px-3 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-600 text-xs font-bold"
                >
                  Find
                </button>
              </form>

              {/* Search results */}
              {searchResults.length > 0 && (
                <div className="flex flex-col gap-1 border border-slate-800 p-2 rounded-lg bg-slate-950/60 max-h-36 overflow-y-auto">
                  {searchResults.map(resUser => (
                    <div key={resUser._id} className="flex items-center justify-between p-1 bg-slate-900/30 rounded border border-transparent hover:border-slate-800">
                      <span className="text-xs font-bold truncate text-left" style={{ color: resUser.activeNameColor }}>
                        {resUser.username}
                      </span>
                      <button
                        onClick={() => sendFriendRequest(resUser._id)}
                        className="p-1.5 rounded bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-[10px] font-bold flex items-center gap-1 hover:bg-cyan-500/20"
                      >
                        <UserPlus className="w-3 h-3" /> Add
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Pending Invites / requests */}
              {pendingRequests.length > 0 && (
                <div className="flex flex-col gap-2 border-t border-slate-800 pt-3">
                  <h4 className="text-[10px] uppercase font-black tracking-wider text-slate-500 text-left">Pending Friend Requests ({pendingRequests.length})</h4>
                  {pendingRequests.map(req => (
                    <div key={req._id} className="flex items-center justify-between bg-slate-900/40 p-2 border border-slate-800 rounded-lg">
                      <span className="text-xs font-bold text-left" style={{ color: req.sender.activeNameColor }}>
                        {req.sender.username}
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => respondFriendRequest(req._id, 'accepted')}
                          className="p-1 rounded bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border border-emerald-500/30"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => respondFriendRequest(req._id, 'declined')}
                          className="p-1 rounded bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Achievements Summary & Match Logs */}
          <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="font-extrabold text-base">Achievements Progress</h3>
              <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Milestones unlocked</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {achievements.map((item) => (
                <div key={item._id} className="flex items-start gap-3 p-3.5 bg-slate-900/40 border border-slate-800 rounded-xl relative overflow-hidden">
                  <div className={`p-2 rounded-lg ${item.unlocked ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30' : 'bg-slate-950 text-slate-600 border border-slate-850'}`}>
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div className="text-left flex-grow">
                    <h4 className={`font-black text-sm ${item.unlocked ? 'text-white' : 'text-slate-400'}`}>
                      {item.achievement.title}
                    </h4>
                    <p className="text-[10px] text-slate-500 font-semibold leading-relaxed mt-0.5">
                      {item.achievement.description}
                    </p>
                    
                    {/* Progress slider */}
                    <div className="flex items-center gap-2 mt-2 w-full">
                      <div className="flex-grow h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-850">
                        <div 
                          className={`h-full transition-all duration-300 ${item.unlocked ? 'bg-cyan-400' : 'bg-slate-700'}`} 
                          style={{ width: `${(item.progress / item.achievement.targetValue) * 100}%` }}
                        ></div>
                      </div>
                      <span className="text-[9px] font-bold text-slate-500">
                        {item.progress}/{item.achievement.targetValue}
                      </span>
                    </div>
                  </div>

                  {item.unlocked && (
                    <div className="absolute right-0.5 top-0.5 bg-cyan-500 text-slate-950 font-black text-[8px] uppercase px-1.5 py-0.5 rounded-bl">
                      UNLOCKED
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Match Logs Table */}
          <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4">
            <h3 className="font-extrabold text-base border-b border-slate-800 pb-2">Recent Match History</h3>
            {recentMatches.length === 0 && (
              <p className="text-center text-xs text-slate-500 py-6 font-semibold">No recent games logged.</p>
            )}

            {recentMatches.length > 0 && (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500 uppercase font-black">
                      <th className="py-2.5">Date</th>
                      <th className="py-2.5">Result</th>
                      <th className="py-2.5">Difficulty</th>
                      <th className="py-2.5">Duration</th>
                      <th className="py-2.5 text-right">Payout</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentMatches.map((game) => (
                      <tr key={game._id} className="border-b border-slate-900/60 hover:bg-slate-900/10">
                        <td className="py-3 font-medium text-slate-400">
                          {new Date(game.completedAt || Date.now()).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </td>
                        <td className="py-3">
                          <span className={`font-extrabold ${game.result === 'win' ? 'text-emerald-400' : game.result === 'loss' ? 'text-red-400' : 'text-yellow-400'}`}>
                            {game.result.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3">
                          <span className={`px-2 py-0.5 rounded font-black text-[10px] uppercase border ${
                            game.mode === 'easy' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                            game.mode === 'medium' ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20' :
                            game.mode === 'hard' ? 'bg-orange-500/10 text-orange-400 border-orange-500/20' :
                            'bg-red-500/10 text-red-500 border-red-500/20'
                          }`}>
                            {game.mode}
                          </span>
                        </td>
                        <td className="py-3 font-mono text-slate-300">
                          {game.duration || 0}s
                        </td>
                        <td className="py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <span className="text-yellow-500 font-bold">+{game.coinsEarned}c</span>
                            <span className="text-indigo-400 font-bold">+{game.xpEarned}XP</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      </main>

      {/* Floating Chat Icon */}
      <button 
        onClick={() => {
          audioEngine.playClick();
          setShowChatDrawer(true);
        }}
        className="fixed bottom-6 right-6 w-14 h-14 bg-gradient-to-tr from-cyan-500 to-indigo-600 rounded-full flex items-center justify-center text-slate-950 font-black cursor-pointer shadow-[0_0_20px_rgba(6,182,212,0.4)] hover:scale-105 transition-all z-40 border border-cyan-400"
        title="Open Chat Center"
      >
        <MessageSquare className="w-6 h-6" />
      </button>

      {/* Global & Private Chat Drawer */}
      {showChatDrawer && (
        <div className="fixed top-0 right-0 w-80 h-full bg-slate-950/95 border-l border-slate-900 shadow-2xl p-4 flex flex-col z-50 backdrop-blur-md">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-900 pb-3">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-cyan-400" />
              <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-200">Chat Center</h3>
            </div>
            <button 
              onClick={() => setShowChatDrawer(false)}
              className="p-1 rounded bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Direct / Global Tabs Toggle */}
          <div className="grid grid-cols-2 gap-1 bg-slate-900/60 p-1 rounded-lg border border-slate-850 mt-3">
            <button
              onClick={() => {
                audioEngine.playClick();
                setActivePrivateRecipient(null);
              }}
              className={`py-1 text-[10px] font-extrabold rounded uppercase transition-all ${
                !activePrivateRecipient
                  ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 font-black shadow-[0_0_8px_rgba(6,182,212,0.25)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Global Room
            </button>
            <button
              onClick={() => {
                audioEngine.playClick();
                setActivePrivateRecipient('list');
              }}
              className={`py-1 text-[10px] font-extrabold rounded uppercase transition-all ${
                activePrivateRecipient
                  ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 font-black shadow-[0_0_8px_rgba(6,182,212,0.25)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Direct Message
            </button>
          </div>

          {/* Main chat log body */}
          <div className="flex-grow overflow-y-auto mt-4 pr-1 flex flex-col gap-2 max-h-[calc(100vh-210px)] custom-scrollbar">
            {activePrivateRecipient === 'list' ? (
              // Friends list direct selector
              <div className="flex flex-col gap-2 text-left">
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1 block">Active Direct Chats</span>
                {friends.length === 0 ? (
                  <p className="text-center text-[10px] text-slate-600 py-6 font-bold">No friends added yet.</p>
                ) : (
                  friends.map((friend) => (
                    <div 
                      key={friend._id}
                      onClick={() => setActivePrivateRecipient(friend)}
                      className="flex items-center justify-between p-2 rounded-xl bg-slate-900/40 border border-slate-900 hover:border-slate-800 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <div className="relative">
                          <img src={friend.avatar} alt={friend.username} className="w-8 h-8 rounded-lg bg-slate-950" />
                          <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-slate-950 ${
                            friend.status === 'online' ? 'bg-emerald-500' : 'bg-slate-700'
                          }`} />
                        </div>
                        <div>
                          <span className="font-bold text-xs block text-slate-200" style={{ color: friend.activeNameColor }}>
                            {friend.username}
                          </span>
                          <span className="text-[9px] text-slate-500">Click to send direct message</span>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                    </div>
                  ))
                )}
              </div>
            ) : (
              // Active Message Thread (Global OR Specific Friend)
              <>
                {activePrivateRecipient && (
                  <button
                    onClick={() => setActivePrivateRecipient('list')}
                    className="text-[10px] font-extrabold text-cyan-400 hover:underline text-left mb-2 flex items-center gap-1.5"
                  >
                    ← Back to Active Contacts List
                  </button>
                )}

                {/* Filter and render messages */}
                {chatMessages
                  .filter((msg) => {
                    if (!activePrivateRecipient) {
                      // Global Chat messages
                      return !msg.receiverId;
                    } else {
                      // Private Chat between current user and activePrivateRecipient
                      return (
                        (msg.sender.userId === user.id && msg.receiverId === activePrivateRecipient._id) ||
                        (msg.sender.userId === activePrivateRecipient._id && msg.receiverId === user.id)
                      );
                    }
                  })
                  .map((msg, i) => {
                    const isSelf = msg.sender.userId === user.id;
                    return (
                      <div key={i} className={`flex flex-col gap-1 ${isSelf ? 'items-end' : 'items-start'}`}>
                        <div className="flex items-center gap-1.5">
                          {!isSelf && <img src={msg.sender.avatar} className="w-5 h-5 rounded-md bg-slate-900" />}
                          <span className="text-[9px] font-black text-slate-500" style={{ color: msg.sender.activeNameColor }}>
                            {msg.sender.username}
                          </span>
                        </div>
                        <div 
                          className={`px-3 py-1.5 rounded-xl text-xs max-w-[85%] text-left ${
                            isSelf 
                              ? 'bg-gradient-to-tr from-cyan-500 to-indigo-600 text-slate-950 font-medium'
                              : 'bg-slate-900 border border-slate-800 text-slate-200'
                          }`}
                        >
                          {msg.text}
                        </div>
                      </div>
                    );
                  })}
              </>
            )}
          </div>

          {/* Quick Chat emoji tools & Input box */}
          {activePrivateRecipient !== 'list' && (
            <div className="border-t border-slate-900 pt-3 mt-2 flex flex-col gap-2">
              {/* Emojis list */}
              <div className="flex gap-1.5 justify-center">
                {['💥', '🔥', '🏆', '👑', '😎', '😜', '💣'].map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => {
                      audioEngine.playClick();
                      setChatText(prev => prev + emoji);
                    }}
                    className="text-xs p-1 bg-slate-900 hover:bg-slate-850 rounded border border-slate-850"
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              {/* Chat Input form */}
              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatText.trim()) return;

                  if (!activePrivateRecipient) {
                    // Send global
                    socket?.emit('send_global_msg', {
                      senderId: user.id,
                      text: chatText.trim()
                    });
                  } else {
                    // Send private
                    socket?.emit('send_private_msg', {
                      senderId: user.id,
                      receiverId: activePrivateRecipient._id,
                      text: chatText.trim()
                    });
                  }
                  setChatText('');
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  placeholder="Say something..."
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  className="flex-grow bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs focus:border-cyan-500 focus:outline-none placeholder-slate-600 text-slate-200"
                />
                <button
                  type="submit"
                  className="p-2 rounded-xl bg-cyan-500 text-slate-950 font-bold hover:bg-cyan-400 transition-colors shadow-[0_0_8px_rgba(6,182,212,0.3)]"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Profile Settings Modal Overlay */}
      {showProfileModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel-heavy p-6 rounded-2xl w-full max-w-md flex flex-col gap-4 relative">
            <div className="flex items-center justify-between border-b border-slate-900 pb-3">
              <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-200">Edit Player Profile</h3>
              <button 
                onClick={() => setShowProfileModal(false)}
                className="p-1 rounded bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="flex flex-col gap-4 text-left">
              {/* Bio input */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-black tracking-wider text-slate-400">Profile Bio</label>
                <textarea
                  placeholder="Tell the world who you are..."
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs focus:border-cyan-500 focus:outline-none placeholder-slate-600 text-slate-200 h-16 resize-none"
                />
              </div>

              {/* Country & Fav Game row */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase font-black tracking-wider text-slate-400">Country</label>
                  <input
                    type="text"
                    placeholder="e.g. USA, Canada, Japan"
                    value={countryInput}
                    onChange={(e) => setCountryInput(e.target.value)}
                    className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs focus:border-cyan-500 focus:outline-none text-slate-200"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase font-black tracking-wider text-slate-400">Favorite Game</label>
                  <select
                    value={favGameInput}
                    onChange={(e) => setFavGameInput(e.target.value)}
                    className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs focus:border-cyan-500 focus:outline-none text-slate-200"
                  >
                    <option value="Hidden Bomb">Hidden Bomb</option>
                    <option value="Snake">Snake</option>
                    <option value="Memory Match">Memory Match</option>
                    <option value="Rock Paper Scissors">Rock Paper Scissors</option>
                    <option value="Racing">Racing</option>
                    <option value="Quiz Battle">Quiz Battle</option>
                  </select>
                </div>
              </div>

              {/* Avatar URL seed */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-black tracking-wider text-slate-400">Avatar Image URL</label>
                <input
                  type="text"
                  placeholder="https://api.dicebear.com/7.x/pixel-art/svg?seed=yourname"
                  value={avatarInput}
                  onChange={(e) => setAvatarInput(e.target.value)}
                  className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs focus:border-cyan-500 focus:outline-none text-slate-200"
                />
              </div>

              {/* Active Borders Selection (unlocked borders filter) */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-black tracking-wider text-slate-400">Equip Profile Border</label>
                <select
                  value={activeBorderInput}
                  onChange={(e) => setActiveBorderInput(e.target.value)}
                  className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs focus:border-cyan-500 focus:outline-none text-slate-200"
                >
                  <option value="default">Default (No Border)</option>
                  {user.unlockedBorders?.includes('neon_border') && (
                    <option value="neon_border">Neon Cyberpunk Border ⚡</option>
                  )}
                  {user.unlockedBorders?.includes('gold_border') && (
                    <option value="gold_border">Solid Gold Border 👑</option>
                  )}
                </select>
              </div>

              {/* Level XP Title information banner */}
              <div className="bg-slate-900/60 border border-slate-850 p-3 rounded-xl flex items-start gap-2.5 mt-1">
                <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <div className="text-[10px] text-slate-400 leading-normal">
                  <span className="font-bold text-slate-200 block uppercase mb-0.5">Title Rankings</span>
                  XP title status: <b className="text-cyan-400">0–999</b> Beginner, <b className="text-cyan-400">1K</b> Explorer, <b className="text-cyan-400">3K</b> Survivor, <b className="text-cyan-400">5K</b> Veteran, <b className="text-cyan-400">8K</b> Master, <b className="text-cyan-400">12K+</b> Legend.
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 font-black text-xs uppercase shadow-[0_0_10px_rgba(6,182,212,0.3)] hover:scale-[1.01] transition-all"
              >
                Save Profile Configuration
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default Dashboard;
