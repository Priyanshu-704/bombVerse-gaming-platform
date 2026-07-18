import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, Play, Star, Sparkles, Compass, Search, Trophy, ShoppingBag, Shield } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../utils/audio';

interface Game {
  _id?: string;
  gameId?: string;
  name: string;
  slug: string;
  description: string;
  thumbnail: string;
  banner: string;
  category: string;
  playerCount?: string;
  estimatedDuration?: number;
}

export const GameHub: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [featured, setFeatured] = useState<Game[]>([]);
  const [popular, setPopular] = useState<Game[]>([]);
  const [allGames, setAllGames] = useState<Game[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const [activeCarouselIdx, setActiveCarouselIdx] = useState(0);

  const loadHubData = async () => {
    try {
      const res = await axios.get('/api/games/hub');
      setFeatured(res.data.featured || []);
      setPopular(res.data.popular || []);
      setAllGames(res.data.allGames || []);
      setCategories(res.data.categories || []);
    } catch (err) {
      toast.error('Failed to load Game Hub catalog.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHubData();
  }, []);

  // Carousel auto-slide animation tick (every 6 seconds)
  useEffect(() => {
    if (featured.length === 0) return;
    const interval = setInterval(() => {
      setActiveCarouselIdx(prev => (prev + 1) % featured.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [featured]);

  if (!user) return null;

  const filteredGames = allGames.filter(g => {
    const matchesSearch = g.name.toLowerCase().includes(search.toLowerCase()) || 
                          g.description.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory ? g.category === selectedCategory : true;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col pb-12 matrix-bg">
      {/* Header */}
      <header className="w-full border-b border-slate-900 bg-slate-950/80 backdrop-blur px-6 py-4 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <button 
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Exit Hub
          </button>

          <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-cyan-400">
            🎮 BombVerse Game Launcher
          </span>

          <button 
            onClick={() => navigate('/dashboard/discover')}
            className="flex items-center gap-1.5 text-xs font-black uppercase text-cyan-400 bg-cyan-400/5 border border-cyan-500/20 px-3 py-1.5 rounded-lg hover:bg-cyan-400/10 transition-all"
          >
            <Compass className="w-3.5 h-3.5" /> Discover
          </button>
        </div>
      </header>

      {loading ? (
        <div className="flex-grow flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <main className="max-w-7xl w-full mx-auto px-6 mt-8 flex flex-col gap-8 text-left">
          
          {/* 1. Featured Games Carousel */}
          {featured.length > 0 && (
            <div className="relative rounded-3xl overflow-hidden aspect-[21/9] w-full max-h-[360px] border border-slate-900 shadow-2xl group">
              <img 
                src={featured[activeCarouselIdx].banner} 
                alt="Banner" 
                className="w-full h-full object-cover transform hover:scale-[1.01] transition-transform duration-1000 brightness-[0.4]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
              
              <div className="absolute bottom-0 left-0 p-8 flex flex-col gap-3 max-w-md">
                <span className="text-[10px] font-black uppercase px-2.5 py-1 bg-cyan-400 text-slate-950 rounded-full w-max shadow-[0_0_12px_rgba(6,182,212,0.3)]">
                  ⚡ Featured Arcade
                </span>
                <h2 className="text-2xl md:text-3xl font-black text-white leading-tight">
                  {featured[activeCarouselIdx].name}
                </h2>
                <p className="text-xs text-slate-400 leading-normal font-medium">
                  {featured[activeCarouselIdx].description}
                </p>
                <button
                  onClick={() => {
                    audioEngine.playClick();
                    navigate(`/games/${featured[activeCarouselIdx].slug}`);
                  }}
                  className="mt-2 py-3 px-6 bg-gradient-to-r from-cyan-400 to-indigo-500 hover:from-cyan-300 hover:to-indigo-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-[0_0_15px_rgba(6,182,212,0.35)] flex items-center justify-center gap-1.5 w-max"
                >
                  <Play className="w-4 h-4 fill-current" /> Play Now
                </button>
              </div>

              {/* Carousel Indicators dots */}
              <div className="absolute bottom-6 right-8 flex gap-1.5">
                {featured.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      audioEngine.playClick();
                      setActiveCarouselIdx(idx);
                    }}
                    className={`w-2 h-2 rounded-full transition-all ${
                      idx === activeCarouselIdx ? 'bg-cyan-400 w-5' : 'bg-slate-700 hover:bg-slate-500'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Search and Category Filters */}
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between border-b border-slate-900 pb-6 mt-2">
            <div className="relative w-full md:max-w-xs">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                placeholder="Search games catalog..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-900 border border-slate-850 rounded-xl text-xs focus:outline-none focus:border-cyan-500"
              />
            </div>

            {/* Categories filter list */}
            <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0 custom-scrollbar">
              <button
                onClick={() => {
                  audioEngine.playClick();
                  setSelectedCategory(null);
                }}
                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all shrink-0 border ${
                  selectedCategory === null
                    ? 'bg-cyan-500/5 border-cyan-500/20 text-cyan-400'
                    : 'bg-slate-900/40 border-slate-900 text-slate-500 hover:text-white'
                }`}
              >
                All categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    audioEngine.playClick();
                    setSelectedCategory(cat);
                  }}
                  className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all shrink-0 border ${
                    selectedCategory === cat
                      ? 'bg-cyan-500/5 border-cyan-500/20 text-cyan-400'
                      : 'bg-slate-900/40 border-slate-900 text-slate-500 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Popular & Trending Cards */}
          <div className="flex flex-col gap-4">
            <h3 className="font-extrabold text-base uppercase text-slate-400 tracking-wider">Popular Arena</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {popular.map((game) => (
                <div
                  key={game.slug}
                  onClick={() => {
                    audioEngine.playClick();
                    navigate(`/games/${game.slug}`);
                  }}
                  className="glass-panel p-4 rounded-2xl border-slate-900 hover:border-slate-850 cursor-pointer flex flex-col gap-3 group transition-all duration-300"
                >
                  <div className="relative rounded-xl overflow-hidden aspect-[16/10] w-full">
                    <img 
                      src={game.thumbnail} 
                      alt="Thumbnail" 
                      className="w-full h-full object-cover transform group-hover:scale-[1.03] transition-transform duration-500 brightness-90"
                    />
                    <div className="absolute bottom-2 left-2 p-1.5 px-2.5 bg-slate-950/80 backdrop-blur rounded-lg text-[9px] font-black uppercase text-slate-400">
                      ⏱️ {game.estimatedDuration}m • {game.playerCount}
                    </div>
                  </div>

                  <div className="text-left">
                    <h4 className="font-black text-sm text-slate-200 group-hover:text-cyan-400 transition-colors">
                      {game.name}
                    </h4>
                    <p className="text-[10px] text-slate-500 font-extrabold uppercase mt-0.5">{game.category}</p>
                    <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                      {game.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Catalog Games Grid */}
          <div className="flex flex-col gap-4 mt-4">
            <h3 className="font-extrabold text-base uppercase text-slate-400 tracking-wider">All Games</h3>
            
            {filteredGames.length === 0 ? (
              <p className="text-xs text-slate-600 font-bold py-12 text-center">No games match your search settings.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                {filteredGames.map((game) => (
                  <div
                    key={game.slug}
                    onClick={() => {
                      audioEngine.playClick();
                      navigate(`/games/${game.slug}`);
                    }}
                    className="glass-panel p-3 rounded-2xl border-slate-900 hover:border-slate-850 cursor-pointer flex flex-col gap-3 group transition-all duration-350"
                  >
                    <img 
                      src={game.thumbnail} 
                      alt="Thumb" 
                      className="rounded-xl aspect-[4/3] w-full object-cover transform group-hover:scale-[1.02] transition-transform duration-350"
                    />
                    
                    <div className="text-left flex flex-col justify-between flex-grow">
                      <div>
                        <h4 className="font-black text-xs text-slate-200 group-hover:text-cyan-400 transition-colors">
                          {game.name}
                        </h4>
                        <span className="text-[9px] text-slate-500 font-black uppercase tracking-wider block mt-0.5">
                          {game.category}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </main>
      )}
    </div>
  );
};
export default GameHub;
