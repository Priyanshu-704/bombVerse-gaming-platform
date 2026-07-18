import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, Coins, Check, Search, Filter, ShieldAlert, Sparkles } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../utils/audio';

interface ShopItem {
  _id: string;
  itemId: string;
  name: string;
  description: string;
  category: 'themes' | 'tiles' | 'bombs' | 'avatars' | 'name_colors' | 'borders' | 'effects' | 'emojis' | 'stickers';
  cost: number;
  currency: 'coins' | 'gems';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  previewUrl: string;
  unlockRequirement: string;
}

export const Store: React.FC = () => {
  const { user, refreshProfile, updateUserStats } = useAuth();
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedRarity, setSelectedRarity] = useState<string>('all');
  const [confirmItem, setConfirmItem] = useState<ShopItem | null>(null);
  const navigate = useNavigate();

  const loadShopData = async () => {
    try {
      const res = await axios.get('/api/shop/items');
      setShopItems(res.data);
    } catch (err) {
      toast.error('Failed to load store items');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShopData();
  }, []);

  if (!user) return null;

  const handlePurchase = async () => {
    if (!confirmItem) return;
    const balance = confirmItem.currency === 'coins' ? user.coins : user.gems;
    if (balance < confirmItem.cost) {
      toast.error(`Insufficient ${confirmItem.currency} balance.`);
      setConfirmItem(null);
      return;
    }

    try {
      audioEngine.playClick();
      const res = await axios.post('/api/shop/purchase', { itemId: confirmItem.itemId });
      audioEngine.playCoin();
      toast.success(res.data.message);
      
      // Update local profile stats
      updateUserStats(res.data.user);
      setConfirmItem(null);
      await refreshProfile();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Purchase failed.');
      setConfirmItem(null);
    }
  };

  const isPurchased = (item: ShopItem): boolean => {
    if (item.category === 'themes') return user.unlockedThemes?.includes(item.itemId) || false;
    if (item.category === 'tiles' || item.category === 'bombs') return user.unlockedSkins?.includes(item.itemId) || false;
    if (item.category === 'avatars') return user.unlockedAvatars?.includes(item.itemId) || false;
    if (item.category === 'borders') return user.unlockedBorders?.includes(item.itemId) || false;
    if (item.category === 'name_colors') return user.unlockedColors?.includes(item.itemId) || false;
    if (item.category === 'effects') return user.unlockedEffects?.includes(item.itemId) || false;
    if (item.category === 'emojis') return user.unlockedEmojis?.includes(item.itemId) || false;
    if (item.category === 'stickers') return user.unlockedStickers?.includes(item.itemId) || false;
    return false;
  };

  const getRarityClass = (rarity: string) => {
    if (rarity === 'legendary') return 'border-amber-500/40 text-amber-400 bg-amber-500/5 shadow-[0_0_12px_rgba(245,158,11,0.15)]';
    if (rarity === 'epic') return 'border-purple-500/40 text-purple-400 bg-purple-500/5 shadow-[0_0_12px_rgba(168,85,247,0.15)]';
    if (rarity === 'rare') return 'border-cyan-500/40 text-cyan-400 bg-cyan-500/5 shadow-[0_0_12px_rgba(6,182,212,0.15)]';
    return 'border-slate-800 text-slate-300 bg-slate-900/30';
  };

  const getRarityBadge = (rarity: string) => {
    if (rarity === 'legendary') return 'bg-amber-500 text-slate-950';
    if (rarity === 'epic') return 'bg-purple-500 text-white';
    if (rarity === 'rare') return 'bg-cyan-500 text-slate-950';
    return 'bg-slate-800 text-slate-400';
  };

  // Filters logic
  const filteredItems = shopItems.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    const matchesRarity = selectedRarity === 'all' || item.rarity === selectedRarity;
    return matchesSearch && matchesCategory && matchesRarity;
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
            <ArrowLeft className="w-4 h-4" /> Back to Lobby
          </button>

          <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-cyan-400">
            🌌 In-Game Shop Catalog
          </span>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 text-xs font-black">
              💰 {user.coins} Coins
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-black">
              💎 {user.gems || 0} Gems
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl w-full mx-auto px-6 mt-8 flex flex-col gap-6">
        {/* Filters bar */}
        <div className="glass-panel p-4 rounded-2xl flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search store catalog..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-850 rounded-xl pl-10 pr-4 py-2 text-xs focus:border-cyan-500 focus:outline-none placeholder-slate-600"
            />
          </div>

          <div className="flex flex-wrap gap-3 w-full md:w-auto">
            {/* Category Select */}
            <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-850 px-3 py-1.5 rounded-xl text-xs">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedCategory}
                onChange={e => setSelectedCategory(e.target.value)}
                className="bg-transparent border-none text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="all">All Categories</option>
                <option value="themes">Board Themes</option>
                <option value="tiles">Tile Skins</option>
                <option value="bombs">Bomb Skins</option>
                <option value="avatars">Avatars</option>
                <option value="borders">Borders</option>
                <option value="effects">Win Effects</option>
                <option value="name_colors">Name Colors</option>
              </select>
            </div>

            {/* Rarity Select */}
            <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-850 px-3 py-1.5 rounded-xl text-xs">
              <Sparkles className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedRarity}
                onChange={e => setSelectedRarity(e.target.value)}
                className="bg-transparent border-none text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="all">All Rarities</option>
                <option value="common">Common</option>
                <option value="rare">Rare</option>
                <option value="epic">Epic</option>
                <option value="legendary">Legendary</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex-grow flex items-center justify-center py-20">
            <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : filteredItems.length === 0 ? (
          <p className="text-center text-xs text-slate-500 py-20 font-bold uppercase tracking-wider">No matching cosmetics cataloged.</p>
        ) : (
          /* Shop Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 text-left">
            {filteredItems.map((item) => {
              const owned = isPurchased(item);
              const cardClass = getRarityClass(item.rarity);
              const badgeClass = getRarityBadge(item.rarity);

              return (
                <div 
                  key={item._id}
                  className={`glass-panel p-5 rounded-2xl flex flex-col justify-between border transition-all relative overflow-hidden ${cardClass}`}
                >
                  <div className="flex flex-col gap-2">
                    {/* Item Preview and Rarity */}
                    <div className="flex justify-between items-start">
                      <div className="w-12 h-12 rounded-xl bg-slate-950 border border-slate-850 flex items-center justify-center text-3xl shadow-inner">
                        {item.previewUrl || '📦'}
                      </div>
                      <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full ${badgeClass}`}>
                        {item.rarity}
                      </span>
                    </div>

                    <h4 className="font-extrabold text-base mt-2 text-white leading-tight">{item.name}</h4>
                    <p className="text-[11px] text-slate-400 font-medium leading-normal mt-1 min-h-[32px]">{item.description}</p>
                    
                    {item.unlockRequirement !== 'None' && (
                      <span className="text-[9px] font-bold text-cyan-400/80 bg-cyan-950/20 border border-cyan-900/30 px-2 py-0.5 rounded max-w-fit mt-1">
                        Requirement: {item.unlockRequirement}
                      </span>
                    )}
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-slate-900 pt-4">
                    {owned ? (
                      <span className="text-[10px] text-emerald-400 font-black uppercase flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Owned
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-xs font-black text-slate-200">
                        {item.currency === 'coins' ? '💰' : '💎'} {item.cost}
                      </span>
                    )}

                    {!owned && (
                      <button
                        onClick={() => {
                          audioEngine.playClick();
                          setConfirmItem(item);
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 font-black text-[10px] uppercase shadow-[0_0_8px_rgba(6,182,212,0.25)] hover:scale-105 transition-all"
                      >
                        Unlock
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Purchase Confirmation Modal */}
      {confirmItem && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel-heavy p-6 rounded-2xl w-full max-w-sm flex flex-col gap-4 text-center relative border border-slate-800">
            <div className="w-16 h-16 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center text-3xl mx-auto shadow-[0_0_15px_rgba(6,182,212,0.15)]">
              {confirmItem.previewUrl || '📦'}
            </div>

            <div>
              <h3 className="font-extrabold text-lg text-slate-200 uppercase tracking-wide">Confirm Purchase</h3>
              <p className="text-xs text-slate-400 leading-normal mt-1.5">
                Unlock **{confirmItem.name}** for <b className="text-white">{confirmItem.cost} {confirmItem.currency}</b>?
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-2">
              <button
                onClick={() => setConfirmItem(null)}
                className="py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold hover:bg-slate-850"
              >
                Cancel
              </button>
              <button
                onClick={handlePurchase}
                className="py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 font-black text-xs uppercase shadow-[0_0_10px_rgba(6,182,212,0.3)] hover:scale-[1.01] transition-all"
              >
                Confirm Buy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default Store;
