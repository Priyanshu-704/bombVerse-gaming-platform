import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Volume2, VolumeX, Shield, Timer, Award, Zap, Coins, Star, Sparkles, Trophy } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../utils/audio';

interface Cell {
  row: number;
  col: number;
  isBomb: boolean;
  revealed: boolean;
  adjacentBombs: number;
}

export const GameSingle: React.FC = () => {
  const { mode } = useParams<{ mode: string }>();
  const { user, refreshProfile, updateUserStats } = useAuth();
  const navigate = useNavigate();

  // Settings
  const [soundEnabled, setSoundEnabled] = useState(audioEngine.isEnabled());
  
  // Game states
  const [gameId, setGameId] = useState<string | null>(null);
  const [openedTiles, setOpenedTiles] = useState<{ row: number; col: number }[]>([]);
  const [gridSize, setGridSize] = useState(5);
  const [bombsCount, setBombsCount] = useState(1);
  const [board, setBoard] = useState<Cell[][]>([]);
  const [gameStatus, setGameStatus] = useState<'waiting' | 'playing' | 'won' | 'lost'>('waiting');
  const [score, setScore] = useState(0);
  const [safeRemaining, setSafeRemaining] = useState(0);
  const [movesCount, setMovesCount] = useState(0);
  
  // Timer states
  const [timer, setTimer] = useState(0);
  const timerIntervalRef = useRef<any>(null);

  // Shake & visual effects states
  const [screenShake, setScreenShake] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const explosionParticles = useRef<any[]>([]);

  // Results Modal payout states
  const [payoutResult, setPayoutResult] = useState<any>(null);

  // Setup difficulty config
  const difficultyConfig = {
    easy: { size: 5, bombs: 1 },
    medium: { size: 7, bombs: 3 },
    hard: { size: 10, bombs: 8 },
    extreme: { size: 15, bombs: 20 }
  };

  const activeMode = (mode || 'easy') as keyof typeof difficultyConfig;
  const config = difficultyConfig[activeMode] || difficultyConfig.easy;

  // Initialize board from server
  const initGame = async () => {
    // Clear intervals and logs
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    setTimer(0);
    setScore(0);
    setMovesCount(0);
    setGameStatus('waiting');
    setPayoutResult(null);
    setScreenShake(false);
    setOpenedTiles([]);

    try {
      const res = await axios.post('/api/game/start', { difficulty: activeMode });
      const { gameId: serverGameId, grid, safeTiles, bombsCount: serverBombsCount } = res.data;

      setGameId(serverGameId);
      setGridSize(config.size);
      setBombsCount(serverBombsCount);
      setSafeRemaining(safeTiles);

      const size = config.size;
      const tempBoard: Cell[][] = Array(size).fill(null).map((_, r) =>
        Array(size).fill(null).map((_, c) => {
          const cellData = grid.find((cell: any) => cell.row === r && cell.col === c);
          return {
            row: r,
            col: c,
            isBomb: cellData?.isBomb || false,
            revealed: false,
            adjacentBombs: cellData?.adjacentBombs || 0
          };
        })
      );
      setBoard(tempBoard);
    } catch (err) {
      toast.error('Failed to initialize game from server.');
    }
  };

  useEffect(() => {
    initGame();
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [mode]);

  // Audio Toggle
  const toggleSound = () => {
    const nextVal = !soundEnabled;
    setSoundEnabled(nextVal);
    audioEngine.setEnabled(nextVal);
  };

  // Timer Tick Trigger
  const startTimer = () => {
    setGameStatus('playing');
    timerIntervalRef.current = setInterval(() => {
      setTimer(prev => {
        if (prev % 10 === 0 && prev > 0) {
          audioEngine.playTick();
        }
        return prev + 1;
      });
    }, 1000);
  };

  // Canvas particle looping animations
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Update particles
      explosionParticles.current.forEach((p, idx) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity || 0;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          explosionParticles.current.splice(idx, 1);
        } else {
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      });

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [gameStatus]);

  // Trigger explosion details
  const triggerExplosionEffects = (cellX: number, cellY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if ('vibrate' in navigator) {
      navigator.vibrate([200, 100, 200]);
    }

    audioEngine.playExplosion();
    setScreenShake(true);

    const colors = ['#ef4444', '#f97316', '#eab308', '#ffffff', '#22c55e'];
    for (let i = 0; i < 60; i++) {
      explosionParticles.current.push({
        x: cellX,
        y: cellY,
        vx: (Math.random() - 0.5) * 12,
        vy: (Math.random() - 0.5) * 12 - 4,
        size: Math.random() * 5 + 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1.0,
        decay: Math.random() * 0.02 + 0.015,
        gravity: 0.15
      });
    }

    setTimeout(() => {
      setScreenShake(false);
    }, 600);
  };

  // Trigger confetti details
  const triggerConfettiEffects = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if ('vibrate' in navigator) {
      navigator.vibrate(100);
    }

    audioEngine.playVictory();

    const colors = ['#06b6d4', '#10b981', '#6366f1', '#f43f5e', '#f59e0b'];
    for (let i = 0; i < 80; i++) {
      explosionParticles.current.push({
        x: canvas.width / 2 + (Math.random() - 0.5) * 100,
        y: canvas.height / 3,
        vx: (Math.random() - 0.5) * 15,
        vy: -Math.random() * 12 - 4,
        size: Math.random() * 4 + 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1.0,
        decay: Math.random() * 0.01 + 0.01,
        gravity: 0.25
      });
    }
  };

  const handleCellClick = async (r: number, c: number, e: React.MouseEvent) => {
    if (gameStatus === 'won' || gameStatus === 'lost') return;

    if (gameStatus === 'waiting') {
      startTimer();
    }

    const cell = board[r][c];
    if (cell.revealed) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const parentRect = canvasRef.current?.getBoundingClientRect();
    const cellX = rect.left + rect.width / 2 - (parentRect?.left || 0);
    const cellY = rect.top + rect.height / 2 - (parentRect?.top || 0);

    const nextBoard = [...board];
    nextBoard[r][c].revealed = true;
    setBoard(nextBoard);
    setMovesCount(prev => prev + 1);

    const nextOpened = [...openedTiles, { row: r, col: c }];
    setOpenedTiles(nextOpened);

    if (cell.isBomb) {
      setGameStatus('lost');
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      triggerExplosionEffects(cellX, cellY);
      revealAllBombs();
      await submitGameOutcome('loss', nextOpened);
    } else {
      audioEngine.playClick();
      const currentScore = score + 10;
      setScore(currentScore);
      const remaining = safeRemaining - 1;
      setSafeRemaining(remaining);

      if (remaining === 0) {
        setGameStatus('won');
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
        triggerConfettiEffects();
        await submitGameOutcome('win', nextOpened, currentScore);
      }
    }
  };

  const revealAllBombs = () => {
    setBoard(prev => prev.map(row => 
      row.map(cell => {
        if (cell.isBomb) {
          return { ...cell, revealed: true };
        }
        return cell;
      })
    ));
  };

  // Submit outcome to backend REST API
  const submitGameOutcome = async (result: 'win' | 'loss', finalOpenedTiles: { row: number; col: number }[], finalScore: number = score) => {
    if (!gameId) return;
    try {
      const res = await axios.post('/api/game/complete', {
        mode: activeMode,
        type: 'single',
        result,
        score: finalScore,
        duration: timer,
        boardSize: gridSize,
        bombsCount: bombsCount,
        movesCount: finalOpenedTiles.length
      });

      setPayoutResult(res.data);
      updateUserStats(res.data.user);
      await refreshProfile();
    } catch (err) {
      toast.error('Failed to calculate game rewards.');
    }
  };

  // Apply cosmetics selected styles
  const getThemeClass = () => {
    if (!user) return 'bg-slate-950';
    if (user.activeTheme === 'theme_candy') return 'bg-rose-950/20 shadow-[inset_0_0_40px_rgba(244,63,94,0.1)]';
    if (user.activeTheme === 'theme_matrix') return 'bg-emerald-950/20 shadow-[inset_0_0_40px_rgba(16,185,129,0.1)] font-mono';
    if (user.activeTheme === 'theme_lava') return 'bg-orange-950/20 shadow-[inset_0_0_40px_rgba(249,115,22,0.1)]';
    return 'bg-slate-950';
  };

  const getTileClass = (cell: Cell) => {
    if (cell.revealed) {
      if (cell.isBomb) {
        if (user?.activeSkin === 'bomb_toxic') return 'bg-emerald-500/20 border-emerald-500 text-emerald-400 scale-95 shadow-[0_0_15px_rgba(16,185,129,0.4)]';
        if (user?.activeSkin === 'bomb_nuke') return 'bg-purple-500/20 border-purple-500 text-purple-400 scale-95 shadow-[0_0_15px_rgba(168,85,247,0.4)]';
        return 'bg-red-500/20 border-red-500 text-red-500 scale-95 shadow-[0_0_15px_rgba(239,68,68,0.4)]';
      }
      return 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 scale-95';
    }

    // Unrevealed state skins
    if (user?.activeSkin === 'skin_neon') {
      return 'bg-slate-900 border-cyan-500/30 hover:border-cyan-400 hover:scale-105 active:scale-95 shadow-[0_0_8px_rgba(6,182,212,0.1)] text-cyan-400';
    }
    if (user?.activeSkin === 'skin_gold') {
      return 'bg-slate-900 border-yellow-600/30 hover:border-yellow-400 hover:scale-105 active:scale-95 shadow-[0_0_8px_rgba(245,158,11,0.1)] text-yellow-400';
    }
    return 'bg-slate-900 border-slate-800 hover:border-slate-600 hover:scale-105 active:scale-95 text-slate-500';
  };

  const renderBombEmoji = () => {
    if (user?.activeSkin === 'bomb_toxic') return '☣️';
    if (user?.activeSkin === 'bomb_nuke') return '🚀';
    return '💥';
  };

  return (
    <div className={`min-h-screen text-slate-100 flex flex-col pb-12 overflow-hidden relative ${getThemeClass()} ${screenShake ? 'animate-shake' : ''}`}>
      {/* Particle Canvas Layer */}
      <canvas 
        ref={canvasRef} 
        className="absolute inset-0 w-full h-full pointer-events-none z-10"
        width={window.innerWidth}
        height={window.innerHeight}
      />

      {/* Game Header */}
      <header className="w-full border-b border-slate-900 bg-slate-950/80 backdrop-blur px-6 py-4 z-20">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-bold">
            <ArrowLeft className="w-4 h-4" /> Back to Lobby
          </Link>

          <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-indigo-500">
            {activeMode} Mission
          </span>

          <button 
            onClick={toggleSound}
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-cyan-400" /> : <VolumeX className="w-4 h-4 text-slate-600" />}
          </button>
        </div>
      </header>

      {/* Main Board Arena */}
      <main className="flex-grow max-w-5xl w-full mx-auto px-6 flex flex-col items-center justify-center gap-6 mt-6 z-20">
        
        {/* Statistics panel */}
        <div className="w-full max-w-[480px] glass-panel p-4 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Timer className="w-4 h-4 text-cyan-400" />
            <span className="font-mono text-sm font-black">{timer}s</span>
          </div>

          <div className="flex items-center gap-1.5">
            <Award className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold text-slate-400">Score:</span>
            <span className="font-mono text-sm font-black text-emerald-400">{score}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-yellow-500 animate-pulse" />
            <span className="text-xs font-bold text-slate-400">Safe Left:</span>
            <span className="font-mono text-sm font-black text-yellow-400">{safeRemaining}</span>
          </div>
        </div>

        {/* Board container */}
        <div className="glass-panel-heavy p-6 rounded-2xl flex items-center justify-center shadow-2xl relative border border-slate-800">
          {/* Confetti / victory effect overlay wrapper */}
          {gameStatus === 'won' && user?.activeEffect === 'effect_laser' && (
            <div className="absolute inset-0 bg-cyan-500/10 border-2 border-cyan-400 pointer-events-none animate-pulse rounded-2xl z-30" />
          )}

          <div 
            className="grid gap-2"
            style={{
              gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
              width: gridSize > 10 ? 'min(90vw, 550px)' : 'min(90vw, 420px)',
              aspectRatio: '1 / 1'
            }}
          >
            {board.map((row, rIdx) =>
              row.map((cell, cIdx) => (
                <button
                  key={`${rIdx}-${cIdx}`}
                  onClick={(e) => handleCellClick(rIdx, cIdx, e)}
                  disabled={cell.revealed && gameStatus === 'playing'}
                  className={`w-full h-full rounded-lg border text-sm font-black flex items-center justify-center transition-all duration-300 relative overflow-hidden select-none ${getTileClass(cell)}`}
                >
                  <AnimatePresence>
                    {!cell.revealed ? (
                      <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="w-full h-full absolute inset-0 bg-slate-900 border border-slate-800 flex items-center justify-center hover:bg-slate-800/80 transition-colors"
                      >
                        <span className="text-xs text-slate-700">?</span>
                      </motion.div>
                    ) : (
                      <motion.span
                        initial={{ scale: 0, rotate: -45 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                      >
                        {cell.isBomb ? renderBombEmoji() : cell.adjacentBombs > 0 ? cell.adjacentBombs : '💎'}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Action triggers */}
        {gameStatus !== 'playing' && gameStatus !== 'waiting' && (
          <button 
            onClick={initGame}
            className="btn-primary py-2.5 px-8 text-sm flex items-center gap-2 mt-2"
          >
            Play Again
          </button>
        )}
      </main>

      {/* Outcome Payout Overlay Modal */}
      <AnimatePresence>
        {gameStatus !== 'playing' && gameStatus !== 'waiting' && payoutResult && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-slate-950/85 backdrop-blur-md flex items-center justify-center z-50 p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-[420px] glass-panel-heavy p-8 rounded-3xl flex flex-col items-center gap-5 shadow-2xl relative border border-slate-800"
            >
              {/* Flashing Level Up Banner */}
              {payoutResult.levelUp && (
                <div className="absolute -top-5 bg-gradient-to-r from-yellow-500 to-amber-500 text-slate-950 font-black text-xs uppercase px-4 py-1.5 rounded-full shadow-[0_0_15px_rgba(245,158,11,0.5)] border border-yellow-300 animate-bounce">
                  ⭐ LEVEL UP! LEVEL {payoutResult.newLevel || user.level} ⭐
                </div>
              )}

              {/* Splash status icon */}
              <div className={`w-16 h-16 rounded-full flex items-center justify-center text-3xl shadow-inner ${
                gameStatus === 'won' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border border-red-500/20 text-red-500'
              }`}>
                {gameStatus === 'won' ? '🏆' : '💀'}
              </div>

              <div className="text-center flex flex-col gap-1">
                <h2 className="text-2xl font-black tracking-wider uppercase">
                  {gameStatus === 'won' ? 'Victory Secured' : 'Explosion Logged'}
                </h2>
                <p className="text-slate-400 text-[10px] font-semibold uppercase tracking-widest mt-1">
                  {gameStatus === 'won' ? 'All safe sectors mapped successfully' : 'You triggered a secret bomb'}
                </p>
              </div>

              {/* Earnings payouts details Grid (Phase 3 Reward Engine output) */}
              <div className="w-full border-y border-slate-900 py-4 grid grid-cols-4 gap-2 text-center bg-slate-950/40 rounded-xl px-2">
                <div className="flex flex-col items-center">
                  <span className="text-[9px] text-slate-500 uppercase font-black">Coins</span>
                  <span className="text-yellow-500 font-extrabold text-sm mt-1">
                    💰+{payoutResult.rewards?.totalCoins || 0}
                  </span>
                </div>
                <div className="flex flex-col items-center border-l border-slate-900">
                  <span className="text-[9px] text-slate-500 uppercase font-black">Gems</span>
                  <span className="text-cyan-400 font-extrabold text-sm mt-1">
                    💎+{payoutResult.rewards?.baseGems || 0}
                  </span>
                </div>
                <div className="flex flex-col items-center border-l border-slate-900">
                  <span className="text-[9px] text-slate-500 uppercase font-black">XP</span>
                  <span className="text-indigo-400 font-extrabold text-sm mt-1">
                    ⭐+{payoutResult.rewards?.totalXP || 0}
                  </span>
                </div>
                <div className="flex flex-col items-center border-l border-slate-900">
                  <span className="text-[9px] text-slate-500 uppercase font-black">BP XP</span>
                  <span className="text-purple-400 font-extrabold text-sm mt-1">
                    ⚡+{payoutResult.rewards?.bpXp || 30}
                  </span>
                </div>
              </div>

              {/* Challenges Completed / Achievements Unlocked Section */}
              {((payoutResult.unlockedAchievements && payoutResult.unlockedAchievements.length > 0) || 
                (payoutResult.unlockedChallenges && payoutResult.unlockedChallenges.length > 0)) && (
                <div className="w-full flex flex-col gap-2 text-left bg-slate-900/50 p-3.5 rounded-2xl border border-slate-850">
                  <span className="text-[10px] font-black text-slate-500 uppercase block tracking-wider">Unlocks & Achievements</span>
                  
                  {payoutResult.unlockedAchievements?.map((title: string) => (
                    <div key={title} className="text-xs text-yellow-500 font-bold flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
                      <span>Unlocked: {title}</span>
                    </div>
                  ))}

                  {payoutResult.unlockedChallenges?.map((title: string) => (
                    <div key={title} className="text-xs text-cyan-400 font-bold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>Completed: {title}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Action buttons */}
              <div className="flex gap-3 w-full mt-2">
                <button
                  onClick={() => navigate('/dashboard')}
                  className="flex-grow py-3 border border-slate-800 hover:border-slate-700 bg-slate-900/60 rounded-xl font-bold text-xs hover:text-white transition-all uppercase"
                >
                  Back to Lobby
                </button>
                <button
                  onClick={initGame}
                  className="flex-grow py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 font-black text-xs uppercase shadow-[0_0_12px_rgba(6,182,212,0.3)] hover:scale-[1.01] transition-all"
                >
                  Play Again
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
export default GameSingle;
