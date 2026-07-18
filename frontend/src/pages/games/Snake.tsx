import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ArrowLeft, RefreshCw, Trophy, Zap, Play } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../../utils/audio';
import { GameLoader } from '../../components/GameLoader';

type Position = { x: number; y: number };

export const Snake: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [loadingComplete, setLoadingComplete] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);

  // Rewards state
  const [payout, setPayout] = useState<{ coins: number; xp: number } | null>(null);

  // Snake grid parameters
  const GRID_SIZE = 20;
  const CANVAS_SIZE = 400;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const snakeRef = useRef<Position[]>([{ x: 10, y: 10 }]);
  const foodRef = useRef<Position>({ x: 5, y: 5 });
  const directionRef = useRef<Position>({ x: 1, y: 0 }); // Moving right
  const gameIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const speedRef = useRef(150); // Speed in ms

  useEffect(() => {
    // Handle keyboard arrow directions controls mapping
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!playing || gameOver) return;
      const { x, y } = directionRef.current;

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          if (y === 0) directionRef.current = { x: 0, y: -1 };
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          if (y === 0) directionRef.current = { x: 0, y: 1 };
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          if (x === 0) directionRef.current = { x: -1, y: 0 };
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          if (x === 0) directionRef.current = { x: 1, y: 0 };
          break;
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

    // Clear board
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Draw snake body segments
    snakeRef.current.forEach((segment, idx) => {
      ctx.fillStyle = idx === 0 ? '#22d3ee' : '#6366f1';
      ctx.fillRect(segment.x * GRID_SIZE, segment.y * GRID_SIZE, GRID_SIZE - 1, GRID_SIZE - 1);
    });

    // Draw glowing coin food
    ctx.fillStyle = '#fbbf24';
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#fbbf24';
    ctx.fillRect(foodRef.current.x * GRID_SIZE, foodRef.current.y * GRID_SIZE, GRID_SIZE - 1, GRID_SIZE - 1);
    ctx.shadowBlur = 0; // reset shadow
  }, [score, playing, gameOver]);

  if (!user) return null;

  if (!loadingComplete) {
    return (
      <GameLoader 
        gameName="Snake Classic" 
        gameId="snake" 
        onComplete={() => setLoadingComplete(true)} 
      />
    );
  }

  const generateFoodPos = (): Position => {
    const max = CANVAS_SIZE / GRID_SIZE;
    let newFood: Position;
    do {
      newFood = {
        x: Math.floor(Math.random() * max),
        y: Math.floor(Math.random() * max)
      };
    } while (snakeRef.current.some(s => s.x === newFood.x && s.y === newFood.y));
    return newFood;
  };

  const startGame = () => {
    audioEngine.playClick();
    setScore(0);
    setGameOver(false);
    setPlaying(true);
    setPayout(null);

    snakeRef.current = [{ x: 10, y: 10 }];
    directionRef.current = { x: 1, y: 0 };
    foodRef.current = generateFoodPos();
    speedRef.current = 150;

    runGameLoop();
  };

  const runGameLoop = () => {
    if (gameIntervalRef.current) clearInterval(gameIntervalRef.current);
    
    gameIntervalRef.current = setInterval(() => {
      moveSnake();
    }, speedRef.current);
  };

  const moveSnake = () => {
    const snake = [...snakeRef.current];
    const head = snake[0];
    const dir = directionRef.current;

    const newHead = { x: head.x + dir.x, y: head.y + dir.y };
    const max = CANVAS_SIZE / GRID_SIZE;

    // Border Collision validation check
    if (newHead.x < 0 || newHead.x >= max || newHead.y < 0 || newHead.y >= max) {
      handleGameOver();
      return;
    }

    // Tail Collision validation check
    if (snake.some(s => s.x === newHead.x && s.y === newHead.y)) {
      handleGameOver();
      return;
    }

    snake.unshift(newHead); // Add new head

    // Food collision eating check
    if (newHead.x === foodRef.current.x && newHead.y === foodRef.current.y) {
      setScore(s => {
        const nextScore = s + 10;
        // Increase speed progressively as score grows
        if (nextScore % 50 === 0 && speedRef.current > 60) {
          speedRef.current = Math.max(speedRef.current - 15, 60);
          runGameLoop(); // Hot-reload loop with updated speed
        }
        return nextScore;
      });
      foodRef.current = generateFoodPos();
    } else {
      snake.pop(); // Remove tail segment
    }

    snakeRef.current = snake;
    setScore(s => s); // trigger re-render trigger hook
  };

  const handleGameOver = async () => {
    setGameOver(true);
    setPlaying(false);
    if (gameIntervalRef.current) clearInterval(gameIntervalRef.current);

    // Call dynamic reward payouts API
    try {
      const difficulty = score >= 150 ? 'extreme' : score >= 80 ? 'hard' : score >= 30 ? 'medium' : 'easy';
      const res = await axios.post('/api/games/session/finish', {
        gameId: 'snake',
        result: score >= 50 ? 'win' : 'loss',
        difficulty,
        duration: Math.floor(score * 1.5),
        score
      });
      setPayout(res.data.payout);
      refreshProfile();
      toast.success(score >= 50 ? 'Arcade goal cleared! Payout awarded! 🎉' : 'Participation coins awarded.');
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
            🐍 Snake Classic Arcade 🐍
          </span>

          <div className="w-4" />
        </div>
      </header>

      <main className="max-w-xl w-full mx-auto px-6 mt-8 flex flex-col gap-6 text-center">
        
        {/* Score indicator panel */}
        <div className="flex justify-between items-center bg-slate-900/40 border border-slate-900 p-4 px-6 rounded-2xl text-xs font-black">
          <span className="text-slate-400">Target goal: 50 points</span>
          <span className="text-cyan-400 text-sm">Score: {score}</span>
        </div>

        {/* Canvas container */}
        <div className="relative rounded-3xl overflow-hidden border border-slate-900 shadow-2xl mx-auto w-[400px] h-[400px] bg-slate-950">
          <canvas 
            ref={canvasRef} 
            width={CANVAS_SIZE} 
            height={CANVAS_SIZE} 
            className="w-full h-full block"
          />

          {/* Playing overlay startup prompt */}
          {!playing && !gameOver && (
            <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-4 text-center p-6">
              <h3 className="font-black text-xl text-white">Snake Arena</h3>
              <p className="text-xs text-slate-500 max-w-xs leading-normal">
                Use Arrow keys or W/S/A/D to steer. Eat golden coins to score points and speed up.
              </p>
              <button
                onClick={startGame}
                className="py-3 px-6 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black uppercase text-xs flex items-center gap-1.5 shadow-[0_0_12px_rgba(6,182,212,0.25)]"
              >
                <Play className="w-4 h-4 fill-current" /> Start Game
              </button>
            </div>
          )}

          {/* Game Over panel */}
          {gameOver && (
            <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-4 text-center p-6 animate-scale-up">
              <h3 className="font-black text-xl text-rose-500">💥 Game Over!</h3>
              <p className="text-xs text-slate-400">You crashed! Final Score: {score}</p>
              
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
            Use Keyboard controls to navigate
          </span>
        )}

      </main>
    </div>
  );
};
export default Snake;
