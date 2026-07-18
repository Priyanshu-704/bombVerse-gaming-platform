import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, Check, Sparkles } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../utils/audio';

export const Inventory: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const [inventory, setInventory] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'themes' | 'skins' | 'avatars' | 'borders' | 'colors' | 'effects' | 'titles'>('skins');
  const navigate = useNavigate();

  const loadInventory = async () => {
    try {
      const res = await axios.get('/api/inventory');
      setInventory(res.data);
    } catch (err) {
      toast.error('Failed to load inventory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInventory();
  }, []);

  if (!user) return null;

  const handleEquipItem = async (category: string, itemId: string) => {
    try {
      audioEngine.playClick();
      await axios.post('/api/inventory/equip', { category, itemId });
      toast.success('Cosmetic equipped successfully!');
      await refreshProfile();
      await loadInventory();
    } catch (err) {
      toast.error('Failed to equip cosmetic.');
    }
  };

  const getCategoryTitle = (tab: string) => {
    if (tab === 'themes') return '🎨 Board Themes';
    if (tab === 'skins') return '💣 Grid skins';
    if (tab === 'avatars') return '👑 Avatars';
    if (tab === 'borders') return '⚡ Profile Frames';
    if (tab === 'colors') return '🏷️ Name Colors';
    if (tab === 'effects') return '📡 Victory Animations';
    return '🎖️ Player Titles';
  };

  const renderCategoryList = () => {
    if (!inventory) return null;
    let list: string[] = [];
    let activeItem = '';

    if (activeTab === 'themes') {
      list = inventory.themes || [];
      activeItem = inventory.active.theme;
    } else if (activeTab === 'skins') {
      list = inventory.skins || [];
      activeItem = inventory.active.skin;
    } else if (activeTab === 'avatars') {
      list = inventory.avatars || [];
      activeItem = inventory.active.avatar;
    } else if (activeTab === 'borders') {
      list = inventory.borders || [];
      activeItem = inventory.active.border;
    } else if (activeTab === 'colors') {
      list = inventory.colors || [];
      activeItem = inventory.active.color;
    } else if (activeTab === 'effects') {
      list = inventory.effects || [];
      activeItem = inventory.active.effect;
    } else if (activeTab === 'titles') {
      list = inventory.titles || [];
      activeItem = inventory.active.title;
    }

    // Default skin / theme addition if empty
    if (list.length === 0) {
      if (activeTab === 'skins' || activeTab === 'themes' || activeTab === 'borders' || activeTab === 'effects') {
        list = ['default'];
      }
    } else if (!list.includes('default') && (activeTab === 'skins' || activeTab === 'themes' || activeTab === 'borders' || activeTab === 'effects')) {
      list = ['default', ...list];
    }

    if (list.length === 0) {
      return (
        <p className="text-slate-500 py-12 text-center text-xs font-bold uppercase tracking-wider">
          No cosmetics unlocked in this category yet. Visit the Shop to unlock!
        </p>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-left">
        {list.map((itemKey) => {
          const isEquipped = activeItem === itemKey;
          return (
            <div 
              key={itemKey}
              className={`p-4 rounded-2xl glass-panel flex justify-between items-center border transition-all ${
                isEquipped ? 'border-cyan-500/50 bg-cyan-500/5 shadow-[0_0_12px_rgba(6,182,212,0.1)]' : 'border-slate-900 hover:border-slate-800'
              }`}
            >
              <div>
                <h4 className="font-extrabold text-sm text-slate-200 uppercase tracking-wide">
                  {itemKey === 'default' ? 'Default Classic' : itemKey.replace(/_/g, ' ')}
                </h4>
                <p className="text-[10px] text-slate-500 mt-0.5">Key identifier: {itemKey}</p>
              </div>

              {isEquipped ? (
                <span className="text-[10px] text-cyan-400 font-extrabold uppercase flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" /> Equipped
                </span>
              ) : (
                <button
                  onClick={() => handleEquipItem(activeTab, itemKey)}
                  className="px-3 py-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 text-[10px] font-bold uppercase"
                >
                  Equip
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  };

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

          <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-indigo-500">
            🎒 Player Custom Inventory
          </span>

          <span className="text-slate-500 text-xs font-bold uppercase tracking-wider">
            Customize Loadout
          </span>
        </div>
      </header>

      {loading ? (
        <div className="flex-grow flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <main className="max-w-7xl w-full mx-auto px-6 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Side: Avatar Live Preview Frame (4 columns) */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            <div className="glass-panel p-6 rounded-2xl flex flex-col items-center gap-4 text-center border-cyan-500/20 relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-cyan-500 text-slate-950 font-black text-[9px] px-2 py-0.5 uppercase rounded-bl shadow">
                Live Preview
              </div>

              {/* Glowing Avatar border preview */}
              <div className="relative mt-4">
                <img 
                  src={user.avatar} 
                  alt={user.username} 
                  className={`w-24 h-24 rounded-2xl bg-slate-900 border-2 p-1 transition-all duration-300 ${
                    user.activeBorder === 'neon_border' ? 'border-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.6)]' :
                    user.activeBorder === 'gold_border' ? 'border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.6)]' :
                    'border-cyan-500/30'
                  }`}
                />
                <div className="absolute -bottom-2 -right-2 bg-gradient-to-tr from-cyan-500 to-indigo-600 w-8 h-8 rounded-full border-2 border-slate-950 flex items-center justify-center font-bold text-xs text-slate-950">
                  {user.level}
                </div>
              </div>

              <div>
                <h2 className="text-xl font-black flex items-center gap-1.5 justify-center" style={{ color: user.activeNameColor, textShadow: `0 0 10px ${user.activeNameColor}44` }}>
                  {user.username}
                </h2>
                <span className="text-[10px] font-black text-cyan-400 bg-cyan-950/30 border border-cyan-900/50 px-2.5 py-0.5 rounded-full mt-1.5 inline-block uppercase tracking-wider">
                  🎖️ {user.activeTitle || 'Bomb Rookie'}
                </span>
                <p className="text-[10px] text-slate-500 uppercase font-black mt-2">Level {user.level} {user.rankTitle || 'Beginner'}</p>
              </div>

              {/* Equips Status Table */}
              <div className="w-full border-t border-slate-900 pt-4 flex flex-col gap-2 text-xs text-slate-400 text-left">
                <div className="flex justify-between items-center py-1 border-b border-slate-900/50">
                  <span>Equipped Theme:</span>
                  <span className="font-bold text-slate-200 capitalize">{user.activeTheme || 'Default'}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-slate-900/50">
                  <span>Tile Skin:</span>
                  <span className="font-bold text-slate-200 capitalize">{user.activeSkin || 'Default'}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-slate-900/50">
                  <span>Victory Anim:</span>
                  <span className="font-bold text-slate-200 capitalize">{user.activeEffect || 'Default'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side: Tab switcher and Inventory List (8 columns) */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            {/* Category tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-900 pb-3">
              {[
                { id: 'skins', label: 'Skins' },
                { id: 'themes', label: 'Themes' },
                { id: 'borders', label: 'Frames' },
                { id: 'colors', label: 'Glows' },
                { id: 'effects', label: 'Victory' },
                { id: 'titles', label: 'Titles' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    audioEngine.playClick();
                    setActiveTab(tab.id as any);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    activeTab === tab.id
                      ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 font-black shadow-[0_0_8px_rgba(6,182,212,0.25)]'
                      : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Inventory Container */}
            <div className="flex flex-col gap-4 text-left">
              <h3 className="font-extrabold text-base uppercase tracking-wider text-slate-400 border-b border-slate-900 pb-2 flex items-center justify-between">
                <span>{getCategoryTitle(activeTab)}</span>
                <span className="text-[10px] text-slate-500">Equip options</span>
              </h3>

              {renderCategoryList()}
            </div>
          </div>
        </main>
      )}
    </div>
  );
};
export default Inventory;
