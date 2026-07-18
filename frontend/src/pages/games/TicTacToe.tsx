import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useGameSocket } from '../../context/SocketContext';
import { ArrowLeft, RefreshCw, Trophy, Users, Zap } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../../utils/audio';
import { GameLoader } from '../../components/GameLoader';

export const TicTacToe: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const { socket, roomState } = useGameSocket();
  const navigate = useNavigate();

  const [loadingComplete, setLoadingComplete] = useState(false);
  const [playMode, setPlayMode] = useState<'single' | 'multi' | null>(null);

  // Single player states
  const [board, setBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [isXNext, setIsXNext] = useState(true);
  const [singlePlayerResult, setSinglePlayerResult] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  // Rewards state
  const [payout, setPayout] = useState<{ coins: number; xp: number } | null>(null);

  // Sync multiplayer states from Socket io room updates
  useEffect(() => {
    if (playMode === 'multi' && roomState) {
      setBoard(roomState.board || Array(9).fill(null));
      setIsXNext(roomState.turnIndex === 0);

      if (roomState.status === 'gameover') {
        if (roomState.winnerUserId === user?.id) {
          setSinglePlayerResult('You Win! 🎉');
        } else if (roomState.winnerUserId === null) {
          setSinglePlayerResult("It's a Draw!");
        } else {
          setSinglePlayerResult('You Lose 😞');
        }
      } else {
        setSinglePlayerResult(null);
      }
    }
  }, [roomState, playMode, user]);

  if (!user) return null;

  if (!loadingComplete) {
    return (
      <GameLoader 
        gameName="Tic Tac Toe" 
        gameId="tic-tac-toe" 
        onComplete={() => setLoadingComplete(true)} 
      />
    );
  }

  const checkWinner = (squares: (string | null)[]) => {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6]
    ];
    for (let i = 0; i < lines.length; i++) {
      const [a, b, c] = lines[i];
      if (squares[a] && squares[a] === squares[b] && squares[a] === squares[c]) {
        return squares[a];
      }
    }
    if (squares.every(s => s !== null)) return 'draw';
    return null;
  };

  const handleSinglePlayerClick = async (idx: number) => {
    if (board[idx] || checkWinner(board) || playing) return;

    audioEngine.playClick();
    const nextSquares = [...board];
    nextSquares[idx] = 'X';
    setBoard(nextSquares);
    setIsXNext(false);

    const winner = checkWinner(nextSquares);
    if (winner) {
      resolveSinglePlayerOutcome(winner);
      return;
    }

    // AI Opponent plays next
    setPlaying(true);
    setTimeout(async () => {
      const aiSquares = [...nextSquares];
      // Pick random empty square
      const emptyIndices = aiSquares.map((val, i) => val === null ? i : null).filter(val => val !== null) as number[];
      if (emptyIndices.length > 0) {
        const randomIdx = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
        aiSquares[randomIdx] = 'O';
        setBoard(aiSquares);
        setIsXNext(true);

        const nextWinner = checkWinner(aiSquares);
        if (nextWinner) {
          resolveSinglePlayerOutcome(nextWinner);
        }
      }
      setPlaying(false);
    }, 600);
  };

  const resolveSinglePlayerOutcome = async (winner: string) => {
    let outcomeText = '';
    let resultParam: 'win' | 'loss' | 'draw' = 'draw';

    if (winner === 'X') {
      outcomeText = 'You Win! 🎉';
      resultParam = 'win';
    } else if (winner === 'O') {
      outcomeText = 'You Lose 😞';
      resultParam = 'loss';
    } else {
      outcomeText = "It's a Draw!";
      resultParam = 'draw';
    }

    setSinglePlayerResult(outcomeText);

    // Call unified reward payout
    try {
      const res = await axios.post('/api/games/session/finish', {
        gameId: 'tic-tac-toe',
        result: resultParam,
        difficulty: 'medium',
        duration: 18
      });
      setPayout(res.data.payout);
      refreshProfile();
      toast.success(resultParam === 'win' ? 'Victory payout earned! 🏆' : 'Rewards claimed.');
    } catch (e) {}
  };

  const handleMultiPlayerClick = (idx: number) => {
    if (!socket || !roomState) return;
    if (roomState.board[idx] !== null || roomState.status !== 'playing') return;

    const activePlayer = roomState.players[roomState.turnIndex];
    if (activePlayer.userId !== user.id) {
      toast.error("It's not your turn!");
      return;
    }

    audioEngine.playClick();
    socket.emit('make_ttt_move', { roomCode: roomState.roomCode, cellIndex: idx });
  };

  const resetGame = () => {
    audioEngine.playClick();
    setBoard(Array(9).fill(null));
    setIsXNext(true);
    setSinglePlayerResult(null);
    setPayout(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col pb-12 matrix-bg">
      <header className="w-full border-b border-slate-900 bg-slate-950/80 backdrop-blur px-6 py-4 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <button 
            onClick={() => navigate('/dashboard/launcher')}
            className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Hub Catalog
          </button>
          
          <span className="font-extrabold text-sm uppercase text-slate-400">
            ❌ Tic Tac Toe ⭕
          </span>

          <div className="w-4" />
        </div>
      </header>

      <main className="max-w-md w-full mx-auto px-6 mt-8 flex flex-col gap-6 text-center">
        
        {playMode === null ? (
          <div className="glass-panel p-8 rounded-3xl flex flex-col gap-6 border-slate-900">
            <div className="flex flex-col gap-2">
              <h2 className="text-xl font-black text-white">Select Game Mode</h2>
              <p className="text-xs text-slate-400">Play practice match vs AI or join multiplayer lobbies.</p>
            </div>

            <div className="flex flex-col gap-4 mt-2">
              <button
                onClick={() => {
                  audioEngine.playClick();
                  setPlayMode('single');
                }}
                className="w-full py-4 bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 font-black uppercase text-xs rounded-2xl flex items-center justify-center gap-2 shadow"
              >
                <Zap className="w-4 h-4 text-slate-950 fill-current" /> Single Player vs Bot
              </button>

              <button
                onClick={() => {
                  audioEngine.playClick();
                  setPlayMode('multi');
                  navigate('/queue');
                }}
                className="w-full py-4 bg-slate-900 hover:bg-slate-850 border border-slate-850 text-slate-200 font-black uppercase text-xs rounded-2xl flex items-center justify-center gap-2"
              >
                <Users className="w-4 h-4 text-cyan-400" /> Matchmaker Queue
              </button>
            </div>
          </div>
        ) : (
          /* Tic Tac Toe Grid Board Arena */
          <div className="flex flex-col gap-6">
            
            {/* Turn status indicator */}
            {!singlePlayerResult && (
              <div className="p-3 bg-slate-900/40 border border-slate-900 rounded-xl text-xs font-black text-slate-300">
                {isXNext ? "❌ Player X's Turn" : "⭕ Player O's Turn"}
              </div>
            )}

            {/* Grid layout */}
            <div className="grid grid-cols-3 gap-3 p-4 bg-slate-900/25 border border-slate-900 rounded-3xl aspect-square w-full">
              {board.map((cell, idx) => (
                <button
                  key={idx}
                  disabled={cell !== null || singlePlayerResult !== null || playing}
                  onClick={() => {
                    if (playMode === 'single') {
                      handleSinglePlayerClick(idx);
                    } else {
                      handleMultiPlayerClick(idx);
                    }
                  }}
                  className={`rounded-2xl border flex items-center justify-center text-4xl font-black transition-all ${
                    cell === null
                      ? 'bg-slate-900 hover:bg-slate-850 border-slate-800 text-slate-700'
                      : cell === 'X'
                      ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.15)]'
                      : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400 shadow-[0_0_12px_rgba(99,102,241,0.15)]'
                  }`}
                >
                  {cell}
                </button>
              ))}
            </div>

            {/* Outcome overlay panel */}
            {singlePlayerResult && (
              <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4 border-slate-900 animate-scale-up">
                <h3 className="font-black text-lg text-slate-200">{singlePlayerResult}</h3>
                
                {payout && (
                  <div className="flex justify-center gap-6 py-2 bg-slate-950/80 border border-slate-900 rounded-xl max-w-xs mx-auto w-full text-xs font-black">
                    <span className="text-emerald-400">XP +{payout.xp}</span>
                    <span className="text-amber-400">Coins +{payout.coins}</span>
                  </div>
                )}

                {playMode === 'single' && (
                  <button
                    onClick={resetGame}
                    className="mx-auto w-max py-2.5 px-6 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black uppercase text-xs shadow flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Play Again
                  </button>
                )}
              </div>
            )}

            <button
              onClick={() => {
                audioEngine.playClick();
                setPlayMode(null);
                setBoard(Array(9).fill(null));
                setSinglePlayerResult(null);
                setPayout(null);
              }}
              className="py-2.5 px-6 border border-slate-900 bg-slate-950 hover:bg-slate-900 rounded-xl text-xs font-black uppercase text-slate-400 hover:text-white transition-colors self-center"
            >
              Exit Arena
            </button>
          </div>
        )}

      </main>
    </div>
  );
};
export default TicTacToe;
