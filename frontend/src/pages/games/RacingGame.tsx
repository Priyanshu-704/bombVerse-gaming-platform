import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ArrowLeft, RefreshCw, Trophy, Zap, Play } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../../utils/audio';
import { GameLoader } from '../../components/GameLoader';

type Obstacle = { lane: number; y: number };

export const RacingGame: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [loadingComplete, setLoadingComplete] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);

  // Rewards state
  const [payout, setPayout] = useState<{ coins: number; xp: number } | null>(null);

  // Lanes settings: 3 lanes (0: Left, 1: Center, 2: Right)
  const [playerLane, setPlayerLane] = useState(1);
  const obstaclesRef = useRef<Obstacle[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameIdRef = useRef<number | null>(null);
  const speedRef = useRef(5); // Speed of moving obstacles downward
  const spawnTimerRef = useRef(0);
  const lastScoreTimeRef = useRef(0);

  const CANVAS_WIDTH = 300;
  const CANVAS_HEIGHT = 450;
  const LANE_WIDTH = CANVAS_WIDTH / 3;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!playing || gameOver) return;

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        audioEngine.playClick();
        setPlayerLane(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        audioEngine.playClick();
        setPlayerLane(prev => Math.min(prev + 1, 2));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [playing, gameOver]);

  // Main Canvas render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      // Background Road
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Draw lane divider dash lines
      ctx.strokeStyle = '#334155';
      ctx.setLineDash([15, 15]);
      ctx.lineWidth = 2;

      // Divider 1
      ctx.beginPath();
      ctx.moveTo(LANE_WIDTH, 0);
      ctx.lineTo(LANE_WIDTH, CANVAS_HEIGHT);
      ctx.stroke();

      // Divider 2
      ctx.beginPath();
      ctx.moveTo(LANE_WIDTH * 2, 0);
      ctx.lineTo(LANE_WIDTH * 2, CANVAS_HEIGHT);
      ctx.stroke();

      ctx.setLineDash([]); // Reset line dashes

      // Draw player vehicle block
      const playerX = playerLane * LANE_WIDTH + (LANE_WIDTH - 30) / 2;
      const playerY = CANVAS_HEIGHT - 70;
      ctx.fillStyle = '#22d3ee';
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#22d3ee';
      ctx.fillRect(playerX, playerY, 30, 50);

      // Draw obstacles blocks
      ctx.fillStyle = '#f43f5e';
      ctx.shadowColor = '#f43f5e';
      obstaclesRef.current.forEach((obs) => {
        const obsX = obs.lane * LANE_WIDTH + (LANE_WIDTH - 40) / 2;
        ctx.fillRect(obsX, obs.y, 40, 20);
      });
      ctx.shadowBlur = 0; // Reset blur
    };

    render();
  }, [playerLane, score, playing, gameOver]);

  if (!user) return null;

  if (!loadingComplete) {
    return (
      <GameLoader 
        gameName="Retro Racer" 
        gameId="racing" 
        onComplete={() => setLoadingComplete(true)} 
      />
    );
  }

  const startGame = () => {
    audioEngine.playClick();
    setScore(0);
    setGameOver(false);
    setPlaying(true);
    setPlayerLane(1);
    obstaclesRef.current = [];
    speedRef.current = 5;
    spawnTimerRef.current = 0;
    lastScoreTimeRef.current = Date.now();
    setPayout(null);

    gameLoop();
  };

  const gameLoop = () => {
    const now = Date.now();

    // Increment score based on time elapsed
    if (now - lastScoreTimeRef.current >= 1000) {
      setScore(s => {
        const nextScore = s + 10;
        // Increase speed progressively
        if (nextScore % 50 === 0) {
          speedRef.current += 1;
        }
        return nextScore;
      });
      lastScoreTimeRef.current = now;
    }

    // Spawn obstacles periodically
    spawnTimerRef.current += 1;
    const spawnThreshold = Math.max(50 - speedRef.current, 25);
    if (spawnTimerRef.current >= spawnThreshold) {
      obstaclesRef.current.push({
        lane: Math.floor(Math.random() * 3),
        y: -20
      });
      spawnTimerRef.current = 0;
    }

    // Move obstacles downward and filter out-of-screen obstacles
    obstaclesRef.current = obstaclesRef.current
      .map(o => ({ ...o, y: o.y + speedRef.current }))
      .filter(o => o.y < CANVAS_HEIGHT);

    // Collision detection checks
    const collided = obstaclesRef.current.some(o => 
      o.lane === playerLane && o.y >= CANVAS_HEIGHT - 90 && o.y <= CANVAS_HEIGHT - 20
    );

    if (collided) {
      handleGameOver();
      return;
    }

    animationFrameIdRef.current = requestAnimationFrame(gameLoop);
  };

  const handleGameOver = async () => {
    setGameOver(true);
    setPlaying(false);
    if (animationFrameIdRef.current) cancelAnimationFrame(animationFrameIdRef.current);

    // Save payout rewards to platform servers
    try {
      const difficulty = score >= 120 ? 'extreme' : score >= 70 ? 'hard' : score >= 30 ? 'medium' : 'easy';
      const res = await axios.post('/api/games/session/finish', {
        gameId: 'racing',
        result: score >= 50 ? 'win' : 'loss',
        difficulty,
        duration: Math.floor(score * 1.2),
        score
      });
      setPayout(res.data.payout);
      refreshProfile();
      toast.success(score >= 50 ? 'Race target passed! Payout credited! 🏎️' : 'Race ended. Participation coins earned.');
    } catch (e) {}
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
            🏎️ Retro Lane Racer 🏎️
          </span>

          <div className="w-4" />
        </div>
      </header>

      <main className="max-w-xl w-full mx-auto px-6 mt-8 flex flex-col gap-6 text-center">
        
        <div className="flex justify-between items-center bg-slate-900/40 border border-slate-900 p-4 px-6 rounded-2xl text-xs font-black">
          <span className="text-slate-400">Survival Goal: 50 points</span>
          <span className="text-cyan-400 text-sm">Score: {score}</span>
        </div>

        {/* Canvas container */}
        <div className="relative rounded-3xl overflow-hidden border border-slate-900 shadow-2xl mx-auto w-[300px] h-[450px] bg-slate-950">
          <canvas 
            ref={canvasRef} 
            width={CANVAS_WIDTH} 
            height={CANVAS_HEIGHT} 
            className="w-full h-full block"
          />

          {/* Playing overlay startup prompt */}
          {!playing && !gameOver && (
            <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-4 text-center p-6">
              <h3 className="font-black text-xl text-white">Retro Racer</h3>
              <p className="text-xs text-slate-500 max-w-xs leading-normal">
                Use A/D or Left/Right Arrow keys to switch lanes. Dodge red blocks to survive.
              </p>
              <button
                onClick={startGame}
                className="py-3 px-6 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black uppercase text-xs flex items-center gap-1.5 shadow-[0_0_12px_rgba(6,182,212,0.25)]"
              >
                <Play className="w-4 h-4 fill-current" /> Start Race
              </button>
            </div>
          )}

          {/* Game Over panel */}
          {gameOver && (
            <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-4 text-center p-6 animate-scale-up">
              <h3 className="font-black text-xl text-rose-500">💥 Game Over!</h3>
              <p className="text-xs text-slate-400">Crash detected! Score: {score}</p>
              
              {payout && (
                <div className="flex justify-center gap-6 py-2 bg-slate-900 border border-slate-800 rounded-xl max-w-xs mx-auto w-full text-xs font-black">
                  <span className="text-emerald-400">XP +{payout.xp}</span>
                  <span className="text-amber-400">Coins +{payout.coins}</span>
                </div>
              )}

              <button
                onClick={startGame}
                className="py-2.5 px-6 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black uppercase text-xs flex items-center gap-1.5 shadow"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Play Again
              </button>
            </div>
          )}
        </div>

        {playing && (
          <span className="text-[10px] uppercase font-black text-slate-600 animate-pulse">
            Use Keyboard a/d or arrow keys to steer lanes
          </span>
        )}

      </main>
    </div>
  );
};
export default RacingGame;
