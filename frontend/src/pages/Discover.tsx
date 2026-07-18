import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, Search, Flame, Star, Shield, UserPlus, Compass } from 'lucide-react';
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
}

interface Player {
  _id: string;
  username: string;
  avatar: string;
  level: number;
  activeNameColor: string;
}

export const Discover: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [games, setGames] = useState<Game[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [trending, setTrending] = useState<Game[]>([]);
  const [recommended, setRecommended] = useState<Game[]>([]);
  const [loading, setLoading] = useState(false);

  const loadDiscoverDefaults = async () => {
    try {
      const res = await axios.get('/api/games/discover');
      setTrending(res.data.trending || []);
      setRecommended(res.data.recommended || []);
    } catch (e) {}
  };

  useEffect(() => {
    loadDiscoverDefaults();
  }, []);

  // Debounced search logic
  useEffect(() => {
    if (!query.trim()) {
      setGames([]);
      setPlayers([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await axios.get(`/api/games/discover?query=${encodeURIComponent(query)}`);
        setGames(res.data.games || []);
        setPlayers(res.data.players || []);
      } catch (err) {
        toast.error('Search query execution failed.');
      } finally {
        setLoading(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [query]);

  if (!user) return null;

  const handleAddFriend = async (friendId: string) => {
    try {
      audioEngine.playClick();
      await axios.post('/api/auth/friends/request', { receiverId: friendId });
      toast.success('Friend invitation dispatched!');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Friend request failed.');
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

          <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-indigo-500">
            🧭 Discover Arena & Search
          </span>

          <div className="w-4" />
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl w-full mx-auto px-6 mt-8 flex flex-col gap-8 text-left">
        
        {/* Centered Search Bar */}
        <div className="relative w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Search Games, Players, Friends..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-slate-900 border border-slate-850 rounded-2xl text-sm focus:outline-none focus:border-cyan-500 shadow-lg text-slate-200"
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-3 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : query.trim() ? (
          /* Search Results state */
          <div className="flex flex-col gap-8">
            
            {/* Matched Games catalog */}
            <div className="flex flex-col gap-4">
              <h3 className="font-extrabold text-base uppercase text-slate-400 tracking-wider">Matched Games</h3>
              {games.length === 0 ? (
                <p className="text-xs text-slate-600 font-bold py-4">No matching games found.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {games.map((g) => (
                    <div
                      key={g.gameId}
                      onClick={() => {
                        audioEngine.playClick();
                        navigate(`/games/${g.slug}`);
                      }}
                      className="p-4 bg-slate-900/40 border border-slate-900 hover:border-slate-800 rounded-2xl cursor-pointer flex gap-4 transition-all"
                    >
                      <img src={g.thumbnail} alt="Thumb" className="w-20 h-20 rounded-xl object-cover shrink-0" />
                      <div>
                        <h4 className="font-black text-sm text-slate-200">{g.name}</h4>
                        <span className="text-[9px] text-slate-500 font-black uppercase tracking-wider block mt-0.5">{g.category}</span>
                        <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed">{g.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Matched Players/Users */}
            <div className="flex flex-col gap-4">
              <h3 className="font-extrabold text-base uppercase text-slate-400 tracking-wider">Matched Players</h3>
              {players.length === 0 ? (
                <p className="text-xs text-slate-600 font-bold py-4">No matching players found.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {players.map((p) => (
                    <div
                      key={p._id}
                      className="p-3 bg-slate-900/40 border border-slate-900 rounded-xl flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <img src={p.avatar} alt="Avatar" className="w-8 h-8 rounded-lg" />
                        <div>
                          <h4 className="font-bold text-slate-200" style={{ color: p.activeNameColor }}>{p.username}</h4>
                          <span className="text-[10px] text-slate-500">Level {p.level}</span>
                        </div>
                      </div>
                      
                      {p._id !== user.id && (
                        <button
                          onClick={() => handleAddFriend(p._id)}
                          className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black uppercase text-[10px] flex items-center gap-1"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> Add Friend
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        ) : (
          /* Defaults Trending and Recommendations panel */
          <div className="flex flex-col gap-8">
            
            {/* Trending Section */}
            <div className="flex flex-col gap-4">
              <h3 className="font-extrabold text-base uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-orange-500" /> Trending Now
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {trending.map((g) => (
                  <div
                    key={g.gameId}
                    onClick={() => {
                      audioEngine.playClick();
                      navigate(`/games/${g.slug}`);
                    }}
                    className="p-4 bg-slate-900/40 border border-slate-900 hover:border-slate-800 rounded-2xl cursor-pointer flex gap-4 transition-all"
                  >
                    <img src={g.thumbnail} alt="Thumb" className="w-20 h-20 rounded-xl object-cover shrink-0" />
                    <div>
                      <h4 className="font-black text-sm text-slate-200">{g.name}</h4>
                      <span className="text-[9px] text-slate-500 font-black uppercase block mt-0.5">{g.category}</span>
                      <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed">{g.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recommended Carousel Section */}
            <div className="flex flex-col gap-4">
              <h3 className="font-extrabold text-base uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                <Star className="w-4 h-4 text-cyan-400" /> Recommended For You
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {recommended.map((g) => (
                  <div
                    key={g.gameId}
                    onClick={() => {
                      audioEngine.playClick();
                      navigate(`/games/${g.slug}`);
                    }}
                    className="p-4 bg-slate-900/40 border border-slate-900 hover:border-slate-800 rounded-2xl cursor-pointer flex gap-4 transition-all"
                  >
                    <img src={g.thumbnail} alt="Thumb" className="w-20 h-20 rounded-xl object-cover shrink-0" />
                    <div>
                      <h4 className="font-black text-sm text-slate-200">{g.name}</h4>
                      <span className="text-[9px] text-slate-500 font-black uppercase block mt-0.5">{g.category}</span>
                      <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed">{g.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

      </main>
    </div>
  );
};
export default Discover;
