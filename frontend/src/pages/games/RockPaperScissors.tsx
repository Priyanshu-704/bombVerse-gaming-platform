import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useGameSocket } from '../../context/SocketContext';
import { ArrowLeft, Award, RefreshCw, Trophy, Users, Shield, Zap } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../../utils/audio';
import { GameLoader } from '../../components/GameLoader';

export const RockPaperScissors: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const { socket, roomState } = useGameSocket();
  const navigate = useNavigate();

  const [loadingComplete, setLoadingComplete] = useState(false);
  const [playMode, setPlayMode] = useState<'single' | 'multi' | null>(null);
  const [gameDifficulty, setGameDifficulty] = useState<'easy' | 'medium' | 'hard' | 'extreme'>('medium');

  const [playerChoice, setPlayerChoice] = useState<string | null>(null);
  const [opponentChoice, setOpponentChoice] = useState<string | null>(null);
  const [result, setResult] = useState<'win' | 'loss' | 'draw' | null>(null);
  const [playing, setPlaying] = useState(false);

  // Rewards states
  const [payout, setPayout] = useState<{ coins: number; xp: number } | null>(null);

  // Socket sync rooms for multiplayer RPS
  useEffect(() => {
    if (playMode === 'multi' && roomState) {
      if (roomState.status === 'gameover') {
        const p = roomState.players.find(x => x.userId === user?.id);
        const opp = roomState.players.find(x => x.userId !== user?.id);
        if (p && opp) {
          // Find choice details inside custom player state
          setOpponentChoice((opp as any).choice || 'rock');
          if (roomState.winnerUserId === user?.id) {
            setResult('win');
          } else if (roomState.winnerUserId === null) {
            setResult('draw');
          } else {
            setResult('loss');
          }
        }
      }
    }
  }, [roomState, playMode, user]);

  if (!user) return null;

  if (!loadingComplete) {
    return (
      <GameLoader 
        gameName="Rock Paper Scissors" 
        gameId="rock-paper-scissors" 
        onComplete={() => setLoadingComplete(true)} 
      />
    );
  }

  const handleSinglePlayerChoice = async (choice: 'rock' | 'paper' | 'scissors') => {
    if (playing) return;
    audioEngine.playClick();
    setPlayerChoice(choice);
    setPlaying(true);
    setPayout(null);

    // AI logic based on difficulty
    const options = ['rock', 'paper', 'scissors'];
    let aiChoice = 'rock';

    if (gameDifficulty === 'easy') {
      // Pick random
      aiChoice = options[Math.floor(Math.random() * options.length)];
    } else {
      // Standard logic: counter player choice with some probability
      const beatsMap: Record<string, string> = { rock: 'paper', paper: 'scissors', scissors: 'rock' };
      const randomWeight = Math.random();
      const triggerExpertCounter = gameDifficulty === 'extreme' ? 0.75 : gameDifficulty === 'hard' ? 0.55 : 0.35;

      if (randomWeight < triggerExpertCounter) {
        aiChoice = beatsMap[choice];
      } else {
        aiChoice = options[Math.floor(Math.random() * options.length)];
      }
    }

    setOpponentChoice(aiChoice);

    // Calculate outcomes
    let outcome: 'win' | 'loss' | 'draw' = 'draw';
    if (choice === aiChoice) {
      outcome = 'draw';
    } else if (
      (choice === 'rock' && aiChoice === 'scissors') ||
      (choice === 'scissors' && aiChoice === 'paper') ||
      (choice === 'paper' && aiChoice === 'rock')
    ) {
      outcome = 'win';
    } else {
      outcome = 'loss';
    }

    setResult(outcome);

    // Send payouts to platform reward server engine
    try {
      const finishRes = await axios.post('/api/games/session/finish', {
        gameId: 'rock-paper-scissors',
        result: outcome,
        difficulty: gameDifficulty,
        duration: 12
      });

      setPayout(finishRes.data.payout);
      refreshProfile();
      toast.success(outcome === 'win' ? 'Victory payout claimed! 🎉' : 'Participation rewards claimed.');
    } catch (err) {
      toast.error('Payout reward calculations failed.');
    } finally {
      setPlaying(false);
    }
  };

  const handleMultiPlayerChoice = (choice: 'rock' | 'paper' | 'scissors') => {
    if (!roomState || !socket) return;
    audioEngine.playClick();
    setPlayerChoice(choice);
    socket.emit('play_rps_choice', { roomCode: roomState.roomCode, choice });
  };

  const resetRpsGame = () => {
    audioEngine.playClick();
    setPlayerChoice(null);
    setOpponentChoice(null);
    setResult(null);
    setPayout(null);
  };

  const choiceIcons: Record<string, string> = {
    rock: '✊',
    paper: '✋',
    scissors: '✌️'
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
            ✊ Rock Paper Scissors ✌️
          </span>

          <div className="w-4" />
        </div>
      </header>

      <main className="max-w-xl w-full mx-auto px-6 mt-8 flex flex-col gap-6 text-center">
        
        {playMode === null ? (
          /* Selection of mode */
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
                  // Direct user to queue page or multiplayer lobby
                  navigate('/queue');
                }}
                className="w-full py-4 bg-slate-900 hover:bg-slate-850 border border-slate-850 text-slate-200 font-black uppercase text-xs rounded-2xl flex items-center justify-center gap-2"
              >
                <Users className="w-4 h-4 text-cyan-400" /> Matchmaker Queue
              </button>
            </div>

            <div className="flex flex-col gap-1.5 text-xs text-left border-t border-slate-900 pt-4">
              <span className="font-black text-slate-300">Bot Difficulty Level</span>
              <select
                value={gameDifficulty}
                onChange={e => setGameDifficulty(e.target.value as any)}
                className="w-full py-2 bg-slate-950 border border-slate-850 rounded-xl px-3 focus:outline-none text-slate-300"
              >
                <option value="easy">Easy Bot (Random)</option>
                <option value="medium">Medium Bot</option>
                <option value="hard">Hard Bot (Minimax Heuristic)</option>
                <option value="extreme">Extreme Bot (Counter Solver)</option>
              </select>
            </div>
          </div>
        ) : (
          /* Playing Arena Screen */
          <div className="flex flex-col gap-6">
            <div className="glass-panel p-8 rounded-3xl flex flex-col gap-6 border-slate-900">
              
              {/* Showdown Hands area */}
              <div className="flex justify-between items-center py-6 border-b border-slate-900">
                <div className="flex flex-col items-center gap-2 w-28">
                  <span className="text-[10px] uppercase font-black text-slate-500">You</span>
                  <div className="w-16 h-16 rounded-2xl bg-slate-950/80 border border-slate-900 flex items-center justify-center text-3xl shadow">
                    {playerChoice ? choiceIcons[playerChoice] : '❓'}
                  </div>
                </div>

                <span className="font-extrabold text-xs text-slate-600">VS</span>

                <div className="flex flex-col items-center gap-2 w-28">
                  <span className="text-[10px] uppercase font-black text-slate-500">Opponent</span>
                  <div className="w-16 h-16 rounded-2xl bg-slate-950/80 border border-slate-900 flex items-center justify-center text-3xl shadow">
                    {opponentChoice ? choiceIcons[opponentChoice] : '❓'}
                  </div>
                </div>
              </div>

              {/* Game Result panel */}
              {result && (
                <div className="flex flex-col gap-4 animate-scale-up">
                  <div className="flex flex-col gap-1">
                    <h3 className={`text-2xl font-black uppercase ${
                      result === 'win' ? 'text-emerald-400' : result === 'draw' ? 'text-amber-400' : 'text-rose-500'
                    }`}>
                      {result === 'win' ? 'Victory!' : result === 'draw' ? 'Draw Match' : 'Defeat'}
                    </h3>
                  </div>

                  {payout && (
                    <div className="flex justify-center gap-6 py-3 bg-slate-950/85 border border-slate-900 rounded-xl max-w-xs mx-auto w-full text-xs font-black">
                      <span className="text-emerald-400">XP +{payout.xp}</span>
                      <span className="text-amber-400">Coins +{payout.coins}</span>
                    </div>
                  )}

                  <button
                    onClick={resetRpsGame}
                    className="mx-auto w-max py-2.5 px-6 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-850 text-xs font-black uppercase flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Rematch
                  </button>
                </div>
              )}

              {/* Hand Choices selectors */}
              {!result && (
                <div className="flex flex-col gap-4">
                  <span className="text-[10px] uppercase font-black text-slate-500">Make your move</span>
                  <div className="flex justify-center gap-4">
                    {['rock', 'paper', 'scissors'].map((choice) => (
                      <button
                        key={choice}
                        disabled={playing || playerChoice !== null}
                        onClick={() => {
                          if (playMode === 'single') {
                            handleSinglePlayerChoice(choice as any);
                          } else {
                            handleMultiPlayerChoice(choice as any);
                          }
                        }}
                        className={`w-16 h-16 rounded-2xl text-2xl border flex items-center justify-center transition-all ${
                          playerChoice === choice
                            ? 'bg-cyan-500/10 border-cyan-500 text-cyan-400 scale-95'
                            : 'bg-slate-900 hover:bg-slate-850 border-slate-800 text-slate-200'
                        }`}
                      >
                        {choiceIcons[choice]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => {
                audioEngine.playClick();
                setPlayMode(null);
                setPlayerChoice(null);
                setOpponentChoice(null);
                setResult(null);
                setPayout(null);
              }}
              className="py-2.5 px-6 border border-slate-900 bg-slate-950 hover:bg-slate-900 rounded-xl text-xs font-black uppercase text-slate-400 hover:text-white transition-colors"
            >
              Exit Arena
            </button>
          </div>
        )}

      </main>
    </div>
  );
};
export default RockPaperScissors;
