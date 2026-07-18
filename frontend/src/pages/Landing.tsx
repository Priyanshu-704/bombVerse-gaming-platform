import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shield, Trophy, Zap, MessageSquare, ArrowRight, Play, Coins, Award } from 'lucide-react';
import { motion } from 'framer-motion';

export const Landing: React.FC = () => {
  // Interactive mini-grid for preview (3x3)
  const [miniGrid, setMiniGrid] = useState([
    { id: 0, status: 'hidden', isBomb: false },
    { id: 1, status: 'hidden', isBomb: false },
    { id: 2, status: 'hidden', isBomb: true },
    { id: 3, status: 'hidden', isBomb: false },
    { id: 4, status: 'hidden', isBomb: false },
    { id: 5, status: 'hidden', isBomb: false },
    { id: 6, status: 'hidden', isBomb: false },
    { id: 7, status: 'hidden', isBomb: false },
    { id: 8, status: 'hidden', isBomb: false },
  ]);

  const handleMiniClick = (id: number) => {
    setMiniGrid(prev => prev.map(tile => {
      if (tile.id === id) {
        return { ...tile, status: tile.isBomb ? 'bomb' : 'safe' };
      }
      return tile;
    }));

    const clicked = miniGrid.find(t => t.id === id);
    if (clicked?.isBomb) {
      setTimeout(() => {
        // Reset mini-grid
        setMiniGrid([
          { id: 0, status: 'hidden', isBomb: false },
          { id: 1, status: 'hidden', isBomb: false },
          { id: 2, status: 'hidden', isBomb: true },
          { id: 3, status: 'hidden', isBomb: false },
          { id: 4, status: 'hidden', isBomb: false },
          { id: 5, status: 'hidden', isBomb: false },
          { id: 6, status: 'hidden', isBomb: false },
          { id: 7, status: 'hidden', isBomb: false },
          { id: 8, status: 'hidden', isBomb: false },
        ]);
      }, 1500);
    }
  };

  return (
    <div className="matrix-bg min-h-screen relative flex flex-col">
      {/* Navbar */}
      <header className="w-full max-w-7xl mx-auto px-6 py-4 flex items-center justify-between z-10">
        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center font-black text-slate-950 text-xl shadow-[0_0_15px_rgba(6,182,212,0.4)] group-hover:scale-110 transition-transform">
            💣
          </div>
          <span className="font-extrabold text-2xl tracking-wider bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-indigo-500">
            BOMBVERSE
          </span>
        </Link>
        
        <nav className="flex items-center gap-6">
          <Link to="/leaderboard" className="text-sm font-semibold hover:text-cyan-400 transition-colors">
            Leaderboard
          </Link>
          <Link to="/auth" className="btn-secondary py-1.5 px-4 text-sm">
            Sign In
          </Link>
          <Link to="/auth?register=true" className="btn-primary py-1.5 px-4 text-sm">
            Play Now
          </Link>
        </nav>
      </header>

      {/* Hero Section */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center py-12">
        {/* Left Side: Copy */}
        <div className="lg:col-span-7 flex flex-col gap-6 text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-semibold w-fit">
            <Zap className="w-3.5 h-3.5" /> THE ULTIMATE TEST OF NERVES
          </div>
          <h1 className="text-5xl md:text-6xl font-black tracking-tight leading-none">
            Hidden Bomb <br />
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-600">
              Live or Die
            </span>
          </h1>
          <p className="text-slate-400 text-lg max-w-xl">
            Reveal tiles one by one in this high-intensity grid battle. Dodge the bomb, unlock premium custom themes, climb global ranks, and challenge your friends in real-time matches.
          </p>

          <div className="flex flex-wrap gap-4 mt-2">
            <Link to="/auth?register=true" className="btn-primary flex items-center gap-2">
              <Play className="w-4 h-4 fill-current" /> Play Free Now <ArrowRight className="w-4 h-4" />
            </Link>
            <a href="#features" className="btn-secondary flex items-center gap-2">
              Learn More
            </a>
          </div>
        </div>

        {/* Right Side: Interactive Preview Grid */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-[360px] glass-panel-heavy p-6 rounded-2xl flex flex-col items-center gap-6"
          >
            <div className="flex items-center justify-between w-full">
              <div className="text-xs font-bold text-slate-400">TRY IT LIVE:</div>
              <div className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                <Coins className="w-3 h-3" /> Safe Grid Simulator
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 w-full aspect-square">
              {miniGrid.map((tile) => (
                <button
                  key={tile.id}
                  onClick={() => handleMiniClick(tile.id)}
                  className={`w-full aspect-square rounded-xl border flex items-center justify-center font-black text-2xl transition-all duration-300 ${
                    tile.status === 'hidden'
                      ? 'bg-slate-800/80 hover:bg-slate-700/80 border-slate-700 hover:scale-105 active:scale-95'
                      : tile.status === 'safe'
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                      : 'bg-red-500/20 border-red-500/50 text-red-500 animate-bounce'
                  }`}
                >
                  {tile.status === 'safe' && '💎'}
                  {tile.status === 'bomb' && '💥'}
                </button>
              ))}
            </div>

            <p className="text-center text-xs text-slate-500 font-semibold leading-relaxed">
              * Click to reveal tiles. Find safe gems to win. Hitting the bomb triggers immediate game over!
            </p>
          </motion.div>
        </div>
      </main>

      {/* Features Grid */}
      <section id="features" className="w-full bg-slate-950 border-t border-slate-900 py-20 px-6">
        <div className="max-w-7xl mx-auto flex flex-col items-center gap-12">
          <div className="text-center flex flex-col gap-2">
            <h2 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400">
              Why Play Bombverse?
            </h2>
            <p className="text-slate-500 text-sm max-w-md mx-auto">
              Compete, survive, and customize your profile in the grid-sweeping multiplayer arena.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full">
            <div className="glass-panel p-8 rounded-xl flex flex-col items-start gap-4">
              <div className="w-12 h-12 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center">
                <Trophy className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold">Global Leaderboards</h3>
              <p className="text-slate-400 text-sm text-left">
                Compete against players globally. Track daily streaks, high score stats, and climb weekly payout rankings.
              </p>
            </div>

            <div className="glass-panel p-8 rounded-xl flex flex-col items-start gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <Shield className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold">Secure Mechanics</h3>
              <p className="text-slate-400 text-sm text-left">
                Strict anti-cheat board calculations computed entirely on the server. Play with complete safety and trust.
              </p>
            </div>

            <div className="glass-panel p-8 rounded-xl flex flex-col items-start gap-4">
              <div className="w-12 h-12 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
                <MessageSquare className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold">Real-time Match Chat</h3>
              <p className="text-slate-400 text-sm text-left">
                Coordinate and banter with friends during live multiplayer lobbies. Rematch instantly with a single button.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="max-w-4xl mx-auto w-full py-16 px-6 flex flex-col gap-8">
        <h2 className="text-3xl font-extrabold text-center">Frequently Asked Questions</h2>
        <div className="flex flex-col gap-4">
          <div className="glass-panel p-6 rounded-lg text-left">
            <h4 className="font-bold text-lg text-cyan-400">How do I earn coins and XP?</h4>
            <p className="text-slate-400 text-sm mt-2">
              Every completed match rewards coins and XP. Playing on higher difficulty tiers (Hard, Extreme) awards significantly higher payouts, alongside win-streak multipliers.
            </p>
          </div>
          <div className="glass-panel p-6 rounded-lg text-left">
            <h4 className="font-bold text-lg text-cyan-400">What is the Store?</h4>
            <p className="text-slate-400 text-sm mt-2">
              The store allows you to customize your gameplay board theme, bomb styles, profile badge pictures, and custom username glow options.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="w-full border-t border-slate-900 bg-slate-950 py-8 text-center text-xs text-slate-500 z-10 mt-auto">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>&copy; {new Date().getFullYear()} BombVerse Game Studio. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <Link to="/auth" className="hover:text-cyan-400">Terms of Service</Link>
            <Link to="/auth" className="hover:text-cyan-400">Privacy Policy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
export default Landing;
