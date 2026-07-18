import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Play, Star, Calendar, Zap, Trophy, Timer } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../utils/audio';

interface PlayerStatsData {
  totalGames: number;
  wins: number;
  losses: number;
  winRate: number;
  averageDuration: number;
  fastestWin: number;
  favoriteMode: string;
  averageMoves: number;
  mmr: number;
  casualMmr: number;
  placementGamesPlayed: number;
  rankTier: string;
}

interface ReplayLog {
  _id: string;
  gameId: string;
  gameType: string;
  player: { username: string };
  opponent?: { username: string };
  result: 'win' | 'loss' | 'draw';
  completedAt: string;
}

export const PlayerStats: React.FC = () => {
  const navigate = useNavigate();

  const [stats, setStats] = useState<PlayerStatsData | null>(null);
  const [eloHistory, setEloHistory] = useState<any[]>([]);
  const [replays, setReplays] = useState<ReplayLog[]>([]);
  const [loading, setLoading] = useState(true);

  const loadStatsAndReplays = async () => {
    try {
      const statsRes = await axios.get('/api/stats/player');
      setStats(statsRes.data.playerStats);
      setEloHistory(statsRes.data.eloHistory || []);

      const replaysRes = await axios.get('/api/replays/list');
      setReplays(replaysRes.data || []);
    } catch (err) {
      toast.error('Failed to load performance statistics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatsAndReplays();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Helper to draw lightweight custom SVG line chart for ELO progress
  const renderEloLineChart = () => {
    if (eloHistory.length === 0) return null;

    const width = 450;
    const height = 150;
    const padding = 20;

    const mmrValues = eloHistory.map((h) => h.mmr);
    const minMmr = Math.min(...mmrValues) - 50;
    const maxMmr = Math.max(...mmrValues) + 50;
    const mmrRange = maxMmr - minMmr;

    const points = eloHistory.map((item, index) => {
      const x = padding + (index / (eloHistory.length - 1)) * (width - padding * 2);
      const y = height - padding - ((item.mmr - minMmr) / mmrRange) * (height - padding * 2);
      return `${x},${y}`;
    }).join(' ');

    return (
      <div className="w-full bg-slate-900/40 border border-slate-850 p-5 rounded-2xl">
        <h4 className="font-extrabold text-xs uppercase text-slate-500 tracking-wider mb-4 text-left">MMR Standings Timeline</h4>
        <div className="relative">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible">
            {/* Grid Lines */}
            <line x1={padding} y1={padding} x2={width - padding} y2={padding} stroke="#1e293b" strokeDasharray="3" />
            <line x1={padding} y1={height / 2} x2={width - padding} y2={height / 2} stroke="#1e293b" strokeDasharray="3" />
            <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="#1e293b" strokeDasharray="3" />

            {/* Glowing Neon MMR path */}
            <polyline
              fill="none"
              stroke="#a855f7"
              strokeWidth="3.5"
              points={points}
              className="drop-shadow-[0_0_8px_rgba(168,85,247,0.5)]"
            />

            {/* Dot marker highlights */}
            {eloHistory.map((item, index) => {
              const x = padding + (index / (eloHistory.length - 1)) * (width - padding * 2);
              const y = height - padding - ((item.mmr - minMmr) / mmrRange) * (height - padding * 2);
              return (
                <g key={index} className="group cursor-pointer">
                  <circle cx={x} cy={y} r="5" fill="#a855f7" className="transition-all hover:r-7" />
                  <text x={x} y={y - 8} textAnchor="middle" fill="#f8fafc" fontSize="8" fontWeight="bold">
                    {item.mmr}
                  </text>
                  <text x={x} y={height - 2} textAnchor="middle" fill="#64748b" fontSize="7" fontWeight="bold">
                    {item.date}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    );
  };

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

          <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-cyan-400">
            📊 Player Statistics & Analytics
          </span>

          <div className="w-4" />
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl w-full mx-auto px-6 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 text-left">
        
        {/* Left Side: Stats cards & SVG graph (8 columns) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <h3 className="font-extrabold text-base border-b border-slate-900 pb-2 uppercase text-slate-400">Advanced Metrics</h3>
          
          {stats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Competitive Rank', value: stats.rankTier, icon: Trophy, color: 'text-purple-400 bg-purple-500/5' },
                { label: 'Ranked MMR', value: `${stats.mmr} pts`, icon: Star, color: 'text-cyan-400 bg-cyan-500/5' },
                { label: 'Win Ratio', value: `${stats.winRate}%`, icon: Zap, color: 'text-emerald-400 bg-emerald-500/5' },
                { label: 'Total Matches', value: stats.totalGames, icon: Calendar, color: 'text-indigo-400 bg-indigo-500/5' },
                { label: 'Fastest Victory', value: `${stats.fastestWin || 0}s`, icon: Timer, color: 'text-yellow-500 bg-yellow-500/5' },
                { label: 'Avg Match Length', value: `${stats.averageDuration}s`, icon: Timer, color: 'text-slate-400 bg-slate-500/5' },
                { label: 'Favorite Arena', value: stats.favoriteMode, icon: Trophy, color: 'text-orange-400 bg-orange-500/5' },
                { label: 'Avg Moves Count', value: stats.averageMoves, icon: Zap, color: 'text-rose-400 bg-rose-500/5' }
              ].map((c) => {
                const Icon = c.icon;
                return (
                  <div key={c.label} className={`p-4 border border-slate-900 rounded-2xl flex flex-col gap-2 ${c.color}`}>
                    <div className="flex justify-between items-center text-slate-500">
                      <span className="text-[9px] uppercase font-black tracking-wider">{c.label}</span>
                      <Icon className="w-4 h-4 shrink-0" />
                    </div>
                    <span className="text-lg font-black mt-1 text-white truncate capitalize">{c.value}</span>
                  </div>
                );
              })}
            </div>
          )}

          {renderEloLineChart()}
        </div>

        {/* Right Side: Replays Timeline List (4 columns) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <h3 className="font-extrabold text-base border-b border-slate-900 pb-2 uppercase text-slate-400">Match Replay Logs</h3>
          
          <div className="flex flex-col gap-3 max-h-[460px] overflow-y-auto pr-2 custom-scrollbar">
            {replays.length === 0 ? (
              <p className="text-xs text-slate-500 py-12 text-center font-bold">No replays logged.</p>
            ) : (
              replays.map((rep) => {
                const isWinner = rep.result === 'win';
                return (
                  <div 
                    key={rep._id}
                    className="p-3 bg-slate-900/40 border border-slate-850 rounded-xl flex items-center justify-between text-xs"
                  >
                    <div>
                      <h4 className="font-bold text-slate-200">
                        {rep.player?.username} vs {rep.opponent?.username || 'AI Bot'}
                      </h4>
                      <p className="text-[9px] text-slate-500 uppercase font-black mt-0.5">
                        {rep.gameType.replace(/-/g, ' ')} • {new Date(rep.completedAt).toLocaleDateString()}
                      </p>
                    </div>

                    <button
                      onClick={() => {
                        audioEngine.playClick();
                        navigate(`/replays/${rep.gameId}`);
                      }}
                      className="p-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow hover:scale-105 transition-all"
                      title="Play Replay"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </main>
    </div>
  );
};
export default PlayerStats;
