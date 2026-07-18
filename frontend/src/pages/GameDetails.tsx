import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Play, Settings, ShieldAlert, Sparkles, Volume2, VolumeX, Music, Sliders } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../utils/audio';

interface Game {
  gameId: string;
  name: string;
  slug: string;
  description: string;
  thumbnail: string;
  banner: string;
  category: string;
  difficulty: string;
  releaseVersion: string;
  estimatedDuration: number;
  playerCount: string;
  supportedModes: string[];
}

export const GameDetails: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const [game, setGame] = useState<Game | null>(null);
  const [loading, setLoading] = useState(true);

  // Settings states
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [difficulty, setDifficulty] = useState('medium');
  const [graphics, setGraphics] = useState('medium');
  const [savingSettings, setSavingSettings] = useState(false);

  const loadGameDetails = async () => {
    try {
      const catRes = await axios.get('/api/games/catalog');
      const found = catRes.data.find((g: Game) => g.slug === slug);
      
      if (found) {
        setGame(found);
        
        // Fetch saved settings for this game
        const settingsRes = await axios.get(`/api/games/${found.gameId}/settings`);
        setSoundEnabled(settingsRes.data.sound);
        setMusicEnabled(settingsRes.data.music);
        setDifficulty(settingsRes.data.difficulty);
        setGraphics(settingsRes.data.graphics);
      }
    } catch (err) {
      toast.error('Failed to load game profile information.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGameDetails();
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-center gap-4">
        <h2 className="font-black text-lg text-slate-400">Game profile not found.</h2>
        <button onClick={() => navigate('/dashboard/launcher')} className="px-6 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold">
          Return to Hub
        </button>
      </div>
    );
  }

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      audioEngine.playClick();
      await axios.post(`/api/games/${game.gameId}/settings`, {
        sound: soundEnabled,
        music: musicEnabled,
        difficulty,
        graphics
      });
      toast.success('Custom settings profiles updated successfully!');
    } catch (err) {
      toast.error('Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col pb-12 matrix-bg">
      {/* Header */}
      <header className="w-full border-b border-slate-900 bg-slate-950/80 backdrop-blur px-6 py-4 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <button 
            onClick={() => navigate('/dashboard/launcher')}
            className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Launcher
          </button>

          <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-cyan-400">
            {game.name} Details
          </span>

          <div className="w-4" />
        </div>
      </header>

      {/* Main Section */}
      <main className="max-w-5xl w-full mx-auto px-6 mt-8 flex flex-col gap-8">
        
        {/* Banner image wrapper */}
        <div className="relative rounded-3xl overflow-hidden aspect-[21/9] w-full max-h-[300px] border border-slate-900 shadow-2xl">
          <img src={game.banner} alt="Banner" className="w-full h-full object-cover brightness-[0.4]" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
          
          <div className="absolute bottom-6 left-8 flex items-center gap-4">
            <img src={game.thumbnail} alt="Thumb" className="w-16 h-16 rounded-2xl border border-slate-800 object-cover shadow" />
            <div className="text-left">
              <h2 className="text-xl md:text-2xl font-black text-white">{game.name}</h2>
              <span className="text-[10px] text-slate-400 uppercase font-black tracking-wider block mt-0.5">
                {game.category} • v{game.releaseVersion}
              </span>
            </div>
          </div>
        </div>

        {/* Info Grid (2 Columns: 7 Col / 5 Col) */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 text-left">
          
          {/* Left panel: Info & play triggers (7 columns) */}
          <div className="md:col-span-7 flex flex-col gap-6">
            <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4 border-slate-900">
              <div>
                <h3 className="font-extrabold text-sm uppercase text-slate-500 tracking-wider">About the Game</h3>
                <p className="text-sm text-slate-300 mt-2.5 leading-relaxed font-medium">
                  {game.description}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-slate-900 pt-4 mt-2 text-xs">
                <div>
                  <span className="text-slate-500 uppercase font-black text-[9px] block">Player Limit</span>
                  <span className="font-bold text-slate-200 mt-0.5 block">{game.playerCount}</span>
                </div>
                <div>
                  <span className="text-slate-500 uppercase font-black text-[9px] block">Est. Match</span>
                  <span className="font-bold text-slate-200 mt-0.5 block">~{game.estimatedDuration} Minutes</span>
                </div>
                <div>
                  <span className="text-slate-500 uppercase font-black text-[9px] block">Release Tier</span>
                  <span className="font-bold text-slate-200 mt-0.5 block capitalize">{game.difficulty}</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                audioEngine.playClick();
                navigate(`/play/${game.gameId}`);
              }}
              className="w-full py-4 bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 font-black text-sm uppercase rounded-2xl shadow-[0_0_15px_rgba(6,182,212,0.3)] hover:scale-[1.005] transition-all flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" /> Initialize Launcher Module
            </button>
          </div>

          {/* Right panel: Game Settings profile (5 columns) */}
          <div className="md:col-span-5 flex flex-col gap-6">
            <div className="glass-panel p-6 rounded-2xl flex flex-col gap-5 border-slate-900">
              <h3 className="font-extrabold text-sm uppercase text-slate-200 flex items-center gap-2 border-b border-slate-900 pb-2">
                <Settings className="w-4 h-4 text-cyan-400" /> Module Settings
              </h3>

              {/* sound enabled toggle */}
              <div className="flex justify-between items-center text-xs">
                <div>
                  <span className="font-black text-slate-300 block">Game Sound FX</span>
                  <span className="text-[10px] text-slate-500">Enable click and matches audio triggers.</span>
                </div>
                <button
                  onClick={() => {
                    audioEngine.playClick();
                    setSoundEnabled(!soundEnabled);
                  }}
                  className={`p-2 rounded-lg border transition-all ${
                    soundEnabled
                      ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
                      : 'bg-slate-900 border-slate-800 text-slate-500'
                  }`}
                >
                  {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
              </div>

              {/* Music enabled toggle */}
              <div className="flex justify-between items-center text-xs">
                <div>
                  <span className="font-black text-slate-300 block">Background Music</span>
                  <span className="text-[10px] text-slate-500">Mute ambient launcher sound loops.</span>
                </div>
                <button
                  onClick={() => {
                    audioEngine.playClick();
                    setMusicEnabled(!musicEnabled);
                  }}
                  className={`p-2 rounded-lg border transition-all ${
                    musicEnabled
                      ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
                      : 'bg-slate-900 border-slate-800 text-slate-500'
                  }`}
                >
                  <Music className="w-4 h-4" />
                </button>
              </div>

              {/* Difficulty configuration */}
              <div className="flex flex-col gap-1.5 text-xs text-left">
                <span className="font-black text-slate-300 block">Match Difficulty</span>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full py-2 bg-slate-950 border border-slate-850 rounded-xl text-xs text-slate-300 focus:outline-none px-3"
                >
                  <option value="easy">Easy Match</option>
                  <option value="medium">Medium Standard</option>
                  <option value="hard">Hard Mode</option>
                  <option value="extreme">Extreme Master</option>
                </select>
              </div>

              {/* Graphics toggle */}
              <div className="flex flex-col gap-1.5 text-xs text-left">
                <span className="font-black text-slate-300 block">Graphics Optimization</span>
                <select
                  value={graphics}
                  onChange={(e) => setGraphics(e.target.value)}
                  className="w-full py-2 bg-slate-950 border border-slate-850 rounded-xl text-xs text-slate-300 focus:outline-none px-3"
                >
                  <option value="low">Performance (Low)</option>
                  <option value="medium">Standard (Medium)</option>
                  <option value="high">High Quality (HD)</option>
                </select>
              </div>

              <button
                onClick={handleSaveSettings}
                disabled={savingSettings}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-850 hover:border-slate-800 text-xs font-black uppercase text-slate-200 tracking-wider transition-all disabled:opacity-50 mt-1"
              >
                {savingSettings ? 'Saving...' : 'Apply settings profiles'}
              </button>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
};
export default GameDetails;
