import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Trophy, Coins, Star, Flame, Zap } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';

export const Leaderboard: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'wins' | 'xp' | 'winRate'>('wins');
  const [leaderboards, setLeaderboards] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchLeaderboards = async () => {
    try {
      const res = await axios.get('/api/leaderboard');
      setLeaderboards(res.data);
    } catch (err) {
      toast.error('Failed to load leaderboards list');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboards();
  }, []);

  const getActiveList = () => {
    if (!leaderboards) return [];
    if (activeTab === 'wins') return leaderboards.topWins || [];
    if (activeTab === 'xp') return leaderboards.topXP || [];
    if (activeTab === 'winRate') return leaderboards.topWinRate || [];
    return [];
  };

  const list = getActiveList();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col pb-12 matrix-bg">
      {/* Header */}
      <header className="w-full border-b border-slate-900 bg-slate-950/80 backdrop-blur px-6 py-4 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <button 
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Lobby
          </button>

          <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-indigo-500">
            Global High Scores
          </span>

          <div className="w-4" /> {/* spacer */}
        </div>
      </header>

      {loading ? (
        <div className="flex-grow flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <main className="max-w-4xl w-full mx-auto px-6 mt-8 flex flex-col gap-6">
          
          {/* Tab buttons */}
          <div className="glass-panel p-1.5 rounded-xl flex gap-1 w-full">
            {[
              { id: 'wins', label: 'Wins Ranking', icon: Trophy },
              { id: 'xp', label: 'Sapper XP', icon: Star },
              { id: 'winRate', label: 'Win Percentage %', icon: Zap }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex-grow py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    activeTab === tab.id
                      ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-slate-950 shadow-[0_0_10px_rgba(6,182,212,0.2)]'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
                  }`}
                >
                  <Icon className="w-4 h-4" /> {tab.label}
                </button>
              );
            })}
          </div>

          {/* Leaders Board grid */}
          <div className="glass-panel-heavy p-6 rounded-2xl flex flex-col gap-4">
            <h3 className="font-black text-lg text-left border-b border-slate-900 pb-3 flex items-center gap-2">
              🏆 Top 10 Elite Leaderboard
            </h3>

            {list.length === 0 && (
              <p className="text-center text-xs text-slate-500 py-12 font-bold">No ranking records found in this category.</p>
            )}

            {list.length > 0 && (
              <div className="flex flex-col gap-3">
                {list.map((player: any, index: number) => (
                  <div 
                    key={player._id} 
                    className="flex items-center justify-between bg-slate-900/40 p-3.5 border border-slate-900 rounded-xl hover:border-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-4 text-left">
                      {/* Rank Indicator */}
                      <span className={`w-6 text-center font-mono font-black text-base ${
                        index === 0 ? 'text-yellow-500' : index === 1 ? 'text-slate-400' : index === 2 ? 'text-amber-600' : 'text-slate-600'
                      }`}>
                        #{index + 1}
                      </span>

                      <img src={player.avatar} alt={player.username} className="w-10 h-10 rounded-lg bg-slate-850 border border-slate-800" />
                      
                      <div>
                        <span className="font-black text-sm block" style={{ color: player.activeNameColor }}>
                          {player.username}
                        </span>
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Level {player.level} Recruit</span>
                      </div>
                    </div>

                    <div className="text-right">
                      {activeTab === 'wins' && (
                        <span className="text-emerald-400 font-black font-mono text-sm">{player.wins} Wins</span>
                      )}
                      {activeTab === 'xp' && (
                        <span className="text-indigo-400 font-black font-mono text-sm flex items-center gap-1">
                          <Star className="w-4 h-4" /> {player.xp} XP
                        </span>
                      )}
                      {activeTab === 'winRate' && (
                        <span className="text-cyan-400 font-black font-mono text-sm">
                          {player.winRate}% <span className="text-[10px] text-slate-500 font-normal">({player.wins}/{player.totalGames})</span>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </main>
      )}
    </div>
  );
};
export default Leaderboard;
