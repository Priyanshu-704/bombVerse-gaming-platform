import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useGameSocket } from '../context/SocketContext';
import { ArrowLeft, Trophy, Users, ShieldAlert, Check, Play, UserCheck, Star } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../utils/audio';

interface BracketMatch {
  round: number;
  matchId: string;
  player1?: { _id: string; username: string; avatar: string };
  player2?: { _id: string; username: string; avatar: string };
  winner?: string;
  score1: number;
  score2: number;
  status: 'scheduled' | 'playing' | 'completed';
}

interface Tournament {
  _id: string;
  name: string;
  type: string;
  status: 'waiting' | 'active' | 'completed';
  participants: any[];
  brackets: BracketMatch[];
  rewards: { coins: number; gems: number; title: string };
}

export const TournamentDashboard: React.FC = () => {
  const { user } = useAuth();
  const { joinRoom } = useGameSocket();
  const navigate = useNavigate();

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTournament, setSelectedTournament] = useState<Tournament | null>(null);

  const loadTournaments = async () => {
    try {
      const res = await axios.get('/api/tournaments');
      setTournaments(res.data);
      if (res.data.length > 0 && !selectedTournament) {
        setSelectedTournament(res.data[0]);
      }
    } catch (err) {
      toast.error('Failed to load tournaments list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTournaments();
  }, []);

  if (!user) return null;

  const handleRegister = async (tId: string) => {
    try {
      audioEngine.playClick();
      const res = await axios.post(`/api/tournaments/${tId}/register`);
      toast.success(res.data.message);
      loadTournaments();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Registration failed.');
    }
  };

  const handleSpectateMatch = (roomCode: string) => {
    audioEngine.playClick();
    joinRoom(roomCode, true); // Joins as spectator
    navigate(`/multiplayer/${roomCode}`);
  };

  // Group brackets by Round
  const getRoundMatches = (t: Tournament, roundNum: number) => {
    return t.brackets.filter((b) => b.round === roundNum);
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

          <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-yellow-500 to-amber-500">
            🏆 Tournament Arena Hub
          </span>

          <div className="w-4" />
        </div>
      </header>

      {loading ? (
        <div className="flex-grow flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : tournaments.length === 0 ? (
        <div className="flex-grow flex flex-col items-center justify-center text-center gap-4">
          <Trophy className="w-16 h-16 text-slate-700" />
          <h2 className="font-black text-lg text-slate-400 uppercase tracking-wider">No active tournaments scheduled</h2>
          <p className="text-xs text-slate-600 max-w-xs">Check back later or schedule one via Admin Panel.</p>
        </div>
      ) : (
        <main className="max-w-7xl w-full mx-auto px-6 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 text-left">
          
          {/* Left: Tournament selection list (4 Columns) */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            <h3 className="font-extrabold text-base border-b border-slate-900 pb-2 uppercase text-slate-400">Scheduled Tournaments</h3>
            <div className="flex flex-col gap-4">
              {tournaments.map((t) => {
                const isSelected = selectedTournament?._id === t._id;
                const isRegistered = t.participants.some(p => p._id === user.id || p === user.id);

                return (
                  <div
                    key={t._id}
                    onClick={() => setSelectedTournament(t)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col gap-3 relative overflow-hidden ${
                      isSelected
                        ? 'bg-yellow-500/5 border-yellow-500/40 shadow-[0_0_15px_rgba(245,158,11,0.1)]'
                        : 'bg-slate-900/40 border-slate-900 hover:border-slate-800'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-black text-sm text-slate-200">{t.name}</h4>
                        <span className="text-[10px] text-slate-500 font-black uppercase mt-1 block">
                          Format: {t.type.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                        t.status === 'active' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 animate-pulse' :
                        t.status === 'completed' ? 'bg-slate-800 text-slate-500' : 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/20'
                      }`}>
                        {t.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <div className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        <span>{t.participants.length} joined</span>
                      </div>
                      <div className="flex items-center gap-1 text-yellow-500 font-bold">
                        <span>💰 {t.rewards.coins}c</span>
                      </div>
                    </div>

                    {t.status === 'waiting' && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRegister(t._id);
                        }}
                        disabled={isRegistered}
                        className={`w-full py-2.5 rounded-xl font-black text-xs uppercase flex items-center justify-center gap-1.5 transition-all ${
                          isRegistered
                            ? 'bg-slate-900 border border-slate-850 text-slate-500 cursor-default'
                            : 'bg-gradient-to-r from-yellow-500 to-amber-500 text-slate-950 shadow-[0_0_10px_rgba(245,158,11,0.25)] hover:scale-[1.01]'
                        }`}
                      >
                        {isRegistered ? <UserCheck className="w-4 h-4" /> : 'Register for Open Slot'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Bracket view tree visualization (8 Columns) */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            {selectedTournament && (
              <>
                <div className="flex justify-between items-center border-b border-slate-900 pb-2">
                  <h3 className="font-extrabold text-base uppercase text-slate-200">
                    🏆 Brackets: {selectedTournament.name}
                  </h3>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Single Elimination Bracket</span>
                </div>

                {/* Bracket Rounds flex view */}
                <div className="flex gap-6 overflow-x-auto pb-4 custom-scrollbar">
                  {[1, 2, 3].map((roundNum) => {
                    const roundMatches = getRoundMatches(selectedTournament, roundNum);
                    if (roundMatches.length === 0) return null;

                    const getRoundName = (r: number) => {
                      if (r === 1) return 'Round 1 (Quarter)';
                      if (r === 2) return 'Semifinals';
                      return 'Championship Finals';
                    };

                    return (
                      <div key={roundNum} className="flex flex-col gap-8 min-w-[200px] justify-around">
                        <div className="text-center font-bold text-[10px] uppercase text-slate-500 border-b border-slate-900/60 pb-1 shrink-0">
                          {getRoundName(roundNum)}
                        </div>

                        {roundMatches.map((m) => {
                          const isPlaying = m.status === 'playing';
                          return (
                            <div
                              key={m.matchId}
                              className={`p-3.5 rounded-xl border flex flex-col gap-2 relative bg-slate-900/30 ${
                                isPlaying ? 'border-purple-500 bg-purple-500/5 animate-pulse' : 'border-slate-900'
                              }`}
                            >
                              <div className="flex justify-between items-center text-xs">
                                <span className="font-bold text-slate-500 uppercase text-[9px]">{m.matchId}</span>
                                {isPlaying && (
                                  <button
                                    onClick={() => handleSpectateMatch(m.matchId)}
                                    className="px-2 py-0.5 rounded bg-purple-500 text-slate-950 font-black text-[9px] uppercase hover:scale-105 transition-all"
                                  >
                                    Watch Live
                                  </button>
                                )}
                              </div>

                              <div className="flex flex-col gap-1 text-xs">
                                {/* Player 1 info */}
                                <div className={`flex justify-between items-center py-1 px-1.5 rounded ${
                                  m.winner === (m.player1 as any)?._id ? 'bg-yellow-500/10 font-bold text-yellow-400' : 'text-slate-400'
                                }`}>
                                  <span>{m.player1?.username || 'TBD Winner'}</span>
                                  <span className="font-mono text-[10px]">{m.score1 || 0}</span>
                                </div>
                                {/* Player 2 info */}
                                <div className={`flex justify-between items-center py-1 px-1.5 rounded ${
                                  m.winner === (m.player2 as any)?._id ? 'bg-yellow-500/10 font-bold text-yellow-400' : 'text-slate-400'
                                }`}>
                                  <span>{m.player2?.username || 'TBD Winner'}</span>
                                  <span className="font-mono text-[10px]">{m.score2 || 0}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </main>
      )}
    </div>
  );
};
export default TournamentDashboard;
