import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useGameSocket } from '../context/SocketContext';
import { ArrowLeft, Timer, ShieldAlert, Check, Star, LogOut } from 'lucide-react';
import toast from 'react-hot-toast';
import { audioEngine } from '../utils/audio';

export const QueueScreen: React.FC = () => {
  const { user } = useAuth();
  const { socket } = useGameSocket();
  const navigate = useNavigate();

  const [queueType, setQueueType] = useState<'casual' | 'ranked'>('casual');
  const [searching, setSearching] = useState(false);
  const [searchTimer, setSearchTimer] = useState(0);
  const [searchIntervalId, setSearchIntervalId] = useState<any>(null);

  // Match Found overlays states
  const [matchFound, setMatchFound] = useState(false);
  const [matchId, setMatchId] = useState('');
  const [opponentName, setOpponentName] = useState('');
  const [acceptTimer, setAcceptTimer] = useState(10);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    if (!socket) return;

    socket.on('match_found', ({ matchId: mId, opponentName: opp, queueType: qType }) => {
      audioEngine.playVictory();
      setSearching(false);
      if (searchIntervalId) clearInterval(searchIntervalId);
      
      setMatchId(mId);
      setOpponentName(opp);
      setMatchFound(true);
      setAcceptTimer(10);
      setAccepted(false);
    });

    socket.on('match_ready', ({ roomCode }) => {
      toast.success('Match ready! Entering arena...');
      setMatchFound(false);
      navigate(`/multiplayer/${roomCode}`);
    });

    socket.on('match_cancelled', (msg: string) => {
      toast.error(msg || 'Opponent declined. Returning to queue.');
      setMatchFound(false);
      handleStartSearch(); // Re-queue
    });

    socket.on('match_declined', () => {
      toast.error('Match expired.');
      setMatchFound(false);
    });

    return () => {
      socket.off('match_found');
      socket.off('match_ready');
      socket.off('match_cancelled');
      socket.off('match_declined');
    };
  }, [socket, searchIntervalId]);

  // Clean timer on unmount
  useEffect(() => {
    return () => {
      if (searchIntervalId) clearInterval(searchIntervalId);
    };
  }, [searchIntervalId]);

  // Handle Match Acceptance countdown ticks
  useEffect(() => {
    if (!matchFound || accepted) return;
    if (acceptTimer === 0) {
      setMatchFound(false);
      return;
    }

    const timerId = setTimeout(() => {
      setAcceptTimer(prev => prev - 1);
    }, 1000);

    return () => clearTimeout(timerId);
  }, [matchFound, acceptTimer, accepted]);

  if (!user) return null;

  const handleStartSearch = () => {
    if (!socket) return;
    audioEngine.playClick();
    setSearching(true);
    setSearchTimer(0);

    socket.emit('join_queue', {
      userId: user.id,
      queueType,
      gameType: 'hidden-bomb'
    });

    const intId = setInterval(() => {
      setSearchTimer(prev => prev + 1);
    }, 1000);
    setSearchIntervalId(intId);
  };

  const handleStopSearch = () => {
    if (!socket) return;
    audioEngine.playClick();
    setSearching(false);
    if (searchIntervalId) clearInterval(searchIntervalId);

    socket.emit('leave_queue', {
      userId: user.id,
      queueType
    });
  };

  const handleAcceptMatch = () => {
    if (!socket || !matchId) return;
    audioEngine.playClick();
    setAccepted(true);
    socket.emit('accept_match', {
      userId: user.id,
      matchId
    });
  };

  const getRankBadgeClass = (tier: string) => {
    const t = tier.toLowerCase();
    if (t === 'champion') return 'text-amber-400 border-amber-500 bg-amber-500/10 shadow-[0_0_12px_rgba(245,158,11,0.25)]';
    if (t === 'grandmaster') return 'text-purple-400 border-purple-500 bg-purple-500/10';
    if (t === 'master') return 'text-rose-400 border-rose-500 bg-rose-500/10';
    if (t === 'diamond') return 'text-cyan-400 border-cyan-500 bg-cyan-500/10';
    if (t === 'platinum') return 'text-blue-400 border-blue-500 bg-blue-500/10';
    if (t === 'gold') return 'text-yellow-500 border-yellow-600 bg-yellow-600/10';
    if (t === 'silver') return 'text-slate-300 border-slate-400 bg-slate-400/10';
    return 'text-amber-700 border-amber-800 bg-amber-800/10'; // Bronze / Placement
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col pb-12 matrix-bg">
      {/* Header */}
      <header className="w-full border-b border-slate-900 bg-slate-950/80 backdrop-blur px-6 py-4 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <button 
            onClick={() => {
              if (searching) handleStopSearch();
              navigate('/dashboard');
            }}
            className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Cancel & Lobby
          </button>

          <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-indigo-500">
            ⚔️ Matchmaking Queue
          </span>

          <div className="w-4" />
        </div>
      </header>

      {/* Content */}
      <main className="max-w-md w-full mx-auto px-6 mt-16 flex flex-col gap-6 justify-center items-center flex-grow">
        
        {/* Profile Standings Card */}
        <div className="glass-panel p-6 rounded-2xl w-full text-center border-slate-900 flex flex-col gap-4 items-center">
          <img src={user.avatar} alt="Avatar" className="w-20 h-20 rounded-2xl border border-slate-800" />
          
          <div>
            <h2 className="text-xl font-black">{user.username}</h2>
            <span className={`text-[10px] font-black uppercase px-3 py-1 rounded-full border mt-2 inline-block ${getRankBadgeClass(user.rankTier || 'Placement')}`}>
              🏆 {user.rankTier || 'Placement'} Tier ({user.rankedMmr || 1200} MMR)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 w-full border-t border-slate-900 pt-4 mt-1 text-xs">
            <div>
              <span className="text-slate-500 uppercase font-black text-[9px] block">Placement Matches</span>
              <span className="font-mono text-slate-300 font-bold block mt-0.5">{user.placementGamesPlayed || 0}/5 played</span>
            </div>
            <div>
              <span className="text-slate-500 uppercase font-black text-[9px] block">Casual MMR Rating</span>
              <span className="font-mono text-slate-300 font-bold block mt-0.5">{user.casualMmr || 1200} MMR</span>
            </div>
          </div>
        </div>

        {/* Searching Status Panel */}
        {searching ? (
          <div className="glass-panel p-6 rounded-2xl w-full text-center flex flex-col items-center gap-4 border-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.05)]">
            {/* Spinning Radar */}
            <div className="relative w-20 h-20 rounded-full border-4 border-cyan-500/10 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-t-cyan-500 animate-spin" />
              <Timer className="w-8 h-8 text-cyan-400 animate-pulse" />
            </div>

            <div>
              <h3 className="font-black text-sm text-slate-200">Finding Opponent...</h3>
              <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">Estimated Wait Time: 0:15s</p>
              <span className="font-mono text-2xl font-black text-cyan-400 block mt-2">{Math.floor(searchTimer / 60)}:{(searchTimer % 60).toString().padStart(2, '0')}</span>
            </div>

            <button
              onClick={handleStopSearch}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-800 text-xs font-bold text-slate-300 hover:text-white uppercase"
            >
              Cancel Matchmaking
            </button>
          </div>
        ) : (
          /* Selection Queue options card */
          <div className="glass-panel p-6 rounded-2xl w-full flex flex-col gap-5 text-left border-slate-900">
            <div>
              <h3 className="font-extrabold text-base text-slate-200">Select Queue Type</h3>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">Casual match does not impact MMR standings. Ranked games determine tiers promotions.</p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  audioEngine.playClick();
                  setQueueType('casual');
                }}
                className={`flex-grow py-3 rounded-xl border text-xs font-bold transition-all ${
                  queueType === 'casual'
                    ? 'bg-slate-900 border-cyan-500/50 text-cyan-400 font-extrabold shadow-[0_0_8px_rgba(6,182,212,0.15)]'
                    : 'bg-slate-900/40 border-slate-850 text-slate-400'
                }`}
              >
                🎮 Casual Queue
              </button>
              <button
                onClick={() => {
                  audioEngine.playClick();
                  setQueueType('ranked');
                }}
                className={`flex-grow py-3 rounded-xl border text-xs font-bold transition-all ${
                  queueType === 'ranked'
                    ? 'bg-slate-900 border-purple-500/50 text-purple-400 font-extrabold shadow-[0_0_8px_rgba(168,85,247,0.15)]'
                    : 'bg-slate-900/40 border-slate-850 text-slate-400'
                }`}
              >
                🏆 Ranked Queue
              </button>
            </div>

            <button
              onClick={handleStartSearch}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 font-black text-xs uppercase shadow-[0_0_12px_rgba(6,182,212,0.3)] hover:scale-[1.01] transition-all text-center"
            >
              Start matchmaking
            </button>
          </div>
        )}
      </main>

      {/* Match Found modal accept overlay */}
      {matchFound && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="glass-panel-heavy p-8 rounded-3xl w-full max-w-sm flex flex-col gap-6 text-center border-purple-500/20 shadow-[0_0_30px_rgba(168,85,247,0.15)] relative overflow-hidden">
            <div className="absolute top-0 inset-x-0 h-1 bg-purple-500 animate-pulse" />

            <div className="w-16 h-16 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center text-3xl mx-auto animate-bounce mt-2 shadow-[0_0_15px_rgba(168,85,247,0.2)]">
              ⚔️
            </div>

            <div>
              <h3 className="font-extrabold text-xl text-white uppercase tracking-wider">Battle Match Found!</h3>
              <p className="text-xs text-slate-400 leading-normal mt-1.5">
                Opponent: <b className="text-slate-200">{opponentName || 'Unknown Player'}</b>
              </p>
            </div>

            <div className="text-4xl font-black font-mono text-purple-400 animate-pulse">
              {acceptTimer}s
            </div>

            <div>
              {accepted ? (
                <div className="py-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5">
                  <Check className="w-4 h-4" /> Match Confirmed
                </div>
              ) : (
                <button
                  onClick={handleAcceptMatch}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 text-slate-950 font-black text-xs uppercase shadow-[0_0_15px_rgba(168,85,247,0.3)] hover:scale-[1.01] transition-all"
                >
                  Accept Match
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default QueueScreen;
