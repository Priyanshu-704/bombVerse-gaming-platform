import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ArrowLeft, RefreshCw, Trophy, Zap, Clock, Star } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../../utils/audio';
import { GameLoader } from '../../components/GameLoader';

interface Card {
  id: number;
  emoji: string;
  isFlipped: boolean;
  isMatched: boolean;
}

const emojiList = ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🦁', '🐯', '🐨', '🐷', '🦊', '🐻', '🐼', '🦁', '🐨', '🐷'];

export const MemoryMatch: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [loadingComplete, setLoadingComplete] = useState(false);
  const [gridSize, setGridSize] = useState<16 | 36>(16);
  const [cards, setCards] = useState<Card[]>([]);
  const [selectedCards, setSelectedCards] = useState<number[]>([]);
  
  // Game states
  const [moves, setMoves] = useState(0);
  const [matches, setMatches] = useState(0);
  const [gameStarted, setGameStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [timer, setTimer] = useState(0);

  // Rewards states
  const [payout, setPayout] = useState<{ coins: number; xp: number } | null>(null);

  // Timer loop tick
  useEffect(() => {
    if (!gameStarted || gameOver) return;
    const interval = setInterval(() => {
      setTimer((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [gameStarted, gameOver]);

  if (!user) return null;

  if (!loadingComplete) {
    return (
      <GameLoader 
        gameName="Memory Match" 
        gameId="memory-match" 
        onComplete={() => setLoadingComplete(true)} 
      />
    );
  }

  const initializeGame = () => {
    audioEngine.playClick();
    setPayout(null);
    setMoves(0);
    setMatches(0);
    setTimer(0);
    setGameOver(false);
    setGameStarted(true);

    const count = gridSize === 16 ? 8 : 18;
    const selectedEmojis = emojiList.slice(0, count);
    
    // Duplicate and shuffle
    const combined = [...selectedEmojis, ...selectedEmojis]
      .map((emoji, idx) => ({ id: idx, emoji, isFlipped: false, isMatched: false }))
      .sort(() => Math.random() - 0.5);

    setCards(combined);
  };

  const handleCardClick = (id: number) => {
    if (!gameStarted || gameOver) return;
    const clickedCard = cards.find(c => c.id === id);
    if (!clickedCard || clickedCard.isFlipped || clickedCard.isMatched) return;

    audioEngine.playClick();

    // Flip card
    setCards(prev => prev.map(c => c.id === id ? { ...c, isFlipped: true } : c));
    const newSelected = [...selectedCards, id];
    setSelectedCards(newSelected);

    if (newSelected.length === 2) {
      setMoves(m => m + 1);
      const [firstId, secondId] = newSelected;
      const firstCard = cards.find(c => c.id === firstId);
      const secondCard = cards.find(c => c.id === secondId);

      if (firstCard && secondCard && firstCard.emoji === secondCard.emoji) {
        // Match found!
        setTimeout(() => {
          setCards(prev => prev.map(c => 
            c.id === firstId || c.id === secondId 
              ? { ...c, isMatched: true } 
              : c
          ));
          setMatches(m => {
            const nextMatches = m + 1;
            const targetMatches = gridSize / 2;
            if (nextMatches >= targetMatches) {
              handleGameOver();
            }
            return nextMatches;
          });
          setSelectedCards([]);
        }, 300);
      } else {
        // Reset flips
        setTimeout(() => {
          setCards(prev => prev.map(c => 
            c.id === firstId || c.id === secondId 
              ? { ...c, isFlipped: false } 
              : c
          ));
          setSelectedCards([]);
        }, 800);
      }
    }
  };

  const handleGameOver = async () => {
    setGameOver(true);
    try {
      const difficulty = gridSize === 16 ? 'easy' : 'hard';
      const finishRes = await axios.post('/api/games/session/finish', {
        gameId: 'memory-match',
        result: 'win',
        difficulty,
        duration: timer,
        score: Math.max(1000 - (moves * 10) - (timer * 2), 100)
      });

      setPayout(finishRes.data.payout);
      refreshProfile();
      toast.success('Congratulations! Match completed. Payout awarded! 🎉');
    } catch (err) {
      toast.error('Payout failed.');
    }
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
            🃏 Memory Matching Pairs 🃏
          </span>

          <div className="w-4" />
        </div>
      </header>

      <main className="max-w-2xl w-full mx-auto px-6 mt-8 flex flex-col gap-6 text-center">
        
        {!gameStarted ? (
          /* Game configuration setup state */
          <div className="glass-panel p-8 rounded-3xl flex flex-col gap-6 border-slate-900">
            <div className="flex flex-col gap-2">
              <h2 className="text-xl font-black text-white">Select Grid Size</h2>
              <p className="text-xs text-slate-400">Match card pairs in various grid configurations.</p>
            </div>

            <div className="flex justify-center gap-4">
              <button
                onClick={() => {
                  audioEngine.playClick();
                  setGridSize(16);
                }}
                className={`py-4 px-8 rounded-2xl font-black text-xs uppercase border transition-all ${
                  gridSize === 16
                    ? 'bg-cyan-500/10 border-cyan-500 text-cyan-400'
                    : 'bg-slate-900 border-slate-850 text-slate-400'
                }`}
              >
                4x4 Grid (16 Cards)
              </button>

              <button
                onClick={() => {
                  audioEngine.playClick();
                  setGridSize(36);
                }}
                className={`py-4 px-8 rounded-2xl font-black text-xs uppercase border transition-all ${
                  gridSize === 36
                    ? 'bg-cyan-500/10 border-cyan-500 text-cyan-400'
                    : 'bg-slate-900 border-slate-850 text-slate-400'
                }`}
              >
                6x6 Grid (36 Cards)
              </button>
            </div>

            <button
              onClick={initializeGame}
              className="w-full py-4 bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 font-black uppercase text-xs rounded-2xl"
            >
              Start Game Session
            </button>
          </div>
        ) : (
          /* Arena layout */
          <div className="flex flex-col gap-6">
            
            {/* Live Stats panel */}
            <div className="flex justify-between items-center bg-slate-900/40 border border-slate-900 p-4 px-6 rounded-2xl text-xs font-black">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Clock className="w-4 h-4 text-cyan-400" />
                <span>Timer: {timer}s</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-400">
                <Zap className="w-4 h-4 text-indigo-400" />
                <span>Moves: {moves}</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-400">
                <Star className="w-4 h-4 text-amber-400" />
                <span>Matches: {matches} / {gridSize / 2}</span>
              </div>
            </div>

            {/* Grid Box */}
            <div 
              className={`grid gap-3 mx-auto max-w-md w-full p-4 bg-slate-900/25 border border-slate-900 rounded-3xl ${
                gridSize === 16 ? 'grid-cols-4' : 'grid-cols-6'
              }`}
            >
              {cards.map((card) => (
                <div
                  key={card.id}
                  onClick={() => handleCardClick(card.id)}
                  className={`aspect-square rounded-xl cursor-pointer flex items-center justify-center text-2xl transition-all duration-300 border select-none ${
                    card.isFlipped || card.isMatched
                      ? 'bg-slate-900 border-cyan-500/30 text-white transform rotate-y-180 scale-95 shadow-[0_0_12px_rgba(6,182,212,0.15)]'
                      : 'bg-gradient-to-br from-slate-850 to-slate-900 hover:from-slate-800 hover:to-slate-850 border-slate-800 text-slate-700 hover:border-slate-700'
                  }`}
                >
                  {card.isFlipped || card.isMatched ? card.emoji : '❓'}
                </div>
              ))}
            </div>

            {/* Win Game Payout screen */}
            {gameOver && (
              <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4 border-slate-900 animate-scale-up">
                <h3 className="font-black text-xl text-emerald-400">🎉 Grid cleared successfully!</h3>
                {payout && (
                  <div className="flex justify-center gap-6 py-2 bg-slate-950/80 border border-slate-900 rounded-xl max-w-xs mx-auto w-full text-xs font-black">
                    <span className="text-emerald-400">XP +{payout.xp}</span>
                    <span className="text-amber-400">Coins +{payout.coins}</span>
                  </div>
                )}
                
                <div className="flex gap-4 justify-center">
                  <button
                    onClick={initializeGame}
                    className="py-2.5 px-6 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black uppercase text-xs shadow"
                  >
                    Play Again
                  </button>

                  <button
                    onClick={() => setGameStarted(false)}
                    className="py-2.5 px-6 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-850 text-xs font-black uppercase text-slate-200"
                  >
                    Settings Options
                  </button>
                </div>
              </div>
            )}

            {!gameOver && (
              <button
                onClick={() => {
                  audioEngine.playClick();
                  setGameStarted(false);
                }}
                className="py-2.5 px-6 border border-slate-900 bg-slate-950 hover:bg-slate-900 rounded-xl text-xs font-black uppercase text-slate-400 hover:text-white transition-colors self-center"
              >
                Abort Arena Match
              </button>
            )}

          </div>
        )}

      </main>
    </div>
  );
};
export default MemoryMatch;
