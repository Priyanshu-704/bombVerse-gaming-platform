import React, { useState, useEffect } from 'react';
import { Sparkles, Terminal } from 'lucide-react';

interface GameLoaderProps {
  gameName: string;
  gameId: string;
  onComplete: () => void;
}

const loadingSteps = [
  'Allocating virtual memory partitions...',
  'Pre-caching canvas layout configurations...',
  'Connecting to BombVerse Unified Reward Engine...',
  'Syncing user settings and difficulty profiles...',
  'Syncing asset packages: sprites & audio channels...',
  'Spinning up gameplay socket controllers...',
  'Booting module sandbox layers...'
];

export const GameLoader: React.FC<GameLoaderProps> = ({ gameName, gameId, onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    // Increment progress bar periodically
    const progressTimer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(progressTimer);
          return 100;
        }
        const delta = Math.floor(Math.random() * 8) + 4; // increment randomly
        return Math.min(prev + delta, 100);
      });
    }, 180);

    return () => clearInterval(progressTimer);
  }, []);

  useEffect(() => {
    if (progress >= 100) {
      const completionTimeout = setTimeout(() => {
        onComplete();
      }, 500);
      return () => clearTimeout(completionTimeout);
    }

    // Cycle through console logs text steps based on progress percent
    const targetStep = Math.min(
      Math.floor((progress / 100) * loadingSteps.length),
      loadingSteps.length - 1
    );
    setStepIdx(targetStep);
  }, [progress, onComplete]);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-100 p-6 matrix-bg select-none">
      <div className="max-w-md w-full flex flex-col gap-6 items-center text-center">
        
        {/* Pulsing neon console container */}
        <div className="w-16 h-16 rounded-3xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center animate-pulse shadow-[0_0_20px_rgba(6,182,212,0.2)]">
          <Sparkles className="w-8 h-8 text-cyan-400" />
        </div>

        <div className="flex flex-col gap-1.5">
          <h2 className="text-xl font-black uppercase text-white tracking-widest animate-pulse">
            Booting Game Module
          </h2>
          <span className="text-[10px] font-black tracking-wider text-cyan-400 bg-cyan-400/5 border border-cyan-500/10 px-3 py-1 rounded-full uppercase shadow">
            {gameName}
          </span>
        </div>

        {/* Loading Progress Bar */}
        <div className="w-full bg-slate-900 border border-slate-850 rounded-2xl p-1 h-6 relative overflow-hidden flex items-center">
          <div 
            className="bg-gradient-to-r from-cyan-400 to-indigo-500 h-full rounded-xl transition-all duration-200 ease-out shadow-[0_0_12px_rgba(6,182,212,0.3)]"
            style={{ width: `${progress}%` }}
          />
          <span className="absolute right-3.5 text-[9px] font-black text-slate-400 leading-none">
            {progress}%
          </span>
        </div>

        {/* Console loading logs */}
        <div className="w-full bg-slate-950/80 border border-slate-900 rounded-xl p-4 flex gap-2.5 items-start text-left font-mono min-h-[64px] shadow-inner text-[10px] leading-relaxed">
          <Terminal className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <div className="flex flex-col gap-0.5 text-slate-400">
            <span className="text-cyan-400 font-extrabold">&gt; agy launch --module={gameId}</span>
            <span className="animate-pulse">{loadingSteps[stepIdx]}</span>
          </div>
        </div>

      </div>
    </div>
  );
};
export default GameLoader;
