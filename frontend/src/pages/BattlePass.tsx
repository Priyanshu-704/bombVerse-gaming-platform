import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, Lock, Check, Gift, Star, ShieldAlert } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../utils/audio';

export const BattlePass: React.FC = () => {
  const { user, refreshProfile, updateUserStats } = useAuth();
  const [bpInfo, setBpInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const loadBPData = async () => {
    try {
      const res = await axios.get('/api/battlepass');
      setBpInfo(res.data);
    } catch (err) {
      toast.error('Failed to load Battle Pass info');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBPData();
  }, []);

  if (!user) return null;

  const handlePurchasePremium = async () => {
    if (user.gems < 500) {
      toast.error('Insufficient gems. Premium Battle Pass costs 500 Gems.');
      return;
    }

    try {
      audioEngine.playClick();
      const res = await axios.post('/api/battlepass/purchase-premium');
      audioEngine.playVictory();
      toast.success(res.data.message);
      updateUserStats(res.data.user);
      await loadBPData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to unlock premium.');
    }
  };

  const handleClaimReward = async (tier: number, track: 'free' | 'premium') => {
    try {
      audioEngine.playClick();
      const res = await axios.post('/api/battlepass/claim', { tier, track });
      audioEngine.playVictory();
      toast.success(res.data.message);
      updateUserStats(res.data.user);
      await loadBPData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to claim reward.');
    }
  };

  // Group rewards by tier
  const getRewardsForTier = (tier: number) => {
    if (!bpInfo) return { free: null, premium: null };
    const rewards = bpInfo.rewards || [];
    const free = rewards.find((r: any) => r.tier === tier && r.track === 'free');
    const premium = rewards.find((r: any) => r.tier === tier && r.track === 'premium');
    return { free, premium };
  };

  const getRewardIcon = (type: string) => {
    if (type === 'coins') return '💰';
    if (type === 'gems') return '💎';
    if (type === 'theme') return '🎨';
    if (type === 'avatar') return '👑';
    if (type === 'border') return '⚡';
    if (type === 'title') return '🎖️';
    return '🎁';
  };

  const tiers = Array.from({ length: 20 }, (_, i) => i + 1);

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

          <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-amber-500">
            💥 Season 1 Battle Pass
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

      {loading ? (
        <div className="flex-grow flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <main className="max-w-7xl w-full mx-auto px-6 mt-8 flex flex-col gap-6">
          {/* BP Progress Status card */}
          <div className="glass-panel p-6 rounded-2xl flex flex-col md:flex-row gap-6 items-center justify-between relative overflow-hidden border-purple-500/20">
            <div className="text-left flex-grow">
              <span className="text-[10px] font-black uppercase text-purple-400 tracking-wider">
                {bpInfo?.activeSeason?.name || 'Active Season Pass'}
              </span>
              <h2 className="text-2xl font-black mt-1">Tier level {user.bpLevel || 1}</h2>
              <div className="flex items-center gap-2 mt-2 max-w-md">
                <div className="flex-grow h-3 bg-slate-900 border border-slate-850 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 transition-all duration-300"
                    style={{ width: `${((user.bpXp || 0) / 500) * 100}%` }}
                  />
                </div>
                <span className="text-xs font-mono text-slate-400 font-bold shrink-0">
                  {user.bpXp || 0}/500 BP XP
                </span>
              </div>
            </div>

            {/* Buy premium pass block */}
            <div className="shrink-0 w-full md:w-auto">
              {user.hasPremiumPass ? (
                <div className="px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-500/10 to-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-black uppercase tracking-wider shadow-[0_0_15px_rgba(245,158,11,0.05)]">
                  ⚡ PREMIUM TRACK UNLOCKED ⚡
                </div>
              ) : (
                <button
                  onClick={handlePurchasePremium}
                  className="w-full md:w-auto px-6 py-3.5 rounded-2xl bg-gradient-to-r from-purple-500 to-amber-500 hover:from-purple-400 hover:to-amber-400 text-slate-950 font-black text-xs uppercase shadow-[0_0_15px_rgba(168,85,247,0.3)] hover:scale-[1.01] transition-all flex items-center justify-center gap-2"
                >
                  <Star className="w-4 h-4 fill-current" /> Unlock Premium Pass (500 Gems)
                </button>
              )}
            </div>
          </div>

          {/* Tiers List */}
          <div className="flex flex-col gap-4 text-left">
            <h3 className="font-extrabold text-base uppercase tracking-wider text-slate-400 border-b border-slate-900 pb-2">
              Season Progress Road (Tiers 1 - 20)
            </h3>

            <div className="flex flex-col gap-4 max-h-[calc(100vh-320px)] overflow-y-auto pr-2 custom-scrollbar">
              {tiers.map((tier) => {
                const { free, premium } = getRewardsForTier(tier);
                const isTierUnlocked = (user.bpLevel || 1) >= tier;

                const freeClaimed = user.claimedFreeTiers?.includes(tier);
                const premiumClaimed = user.claimedPremiumTiers?.includes(tier);

                return (
                  <div 
                    key={tier}
                    className={`glass-panel p-4 rounded-2xl border flex flex-col md:flex-row gap-4 items-center justify-between relative overflow-hidden transition-all duration-300 ${
                      isTierUnlocked ? 'border-purple-500/20 bg-purple-500/5' : 'border-slate-900 opacity-60'
                    }`}
                  >
                    {/* Tier marker */}
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="w-12 h-12 rounded-xl bg-slate-950 border border-slate-850 flex flex-col items-center justify-center font-mono font-black text-slate-400 shadow-inner">
                        <span className="text-[9px] uppercase text-slate-500">Tier</span>
                        <span className="text-lg text-white leading-none">{tier}</span>
                      </div>
                      <div className="text-left">
                        <h4 className="font-extrabold text-sm text-slate-200 uppercase tracking-wide">
                          {isTierUnlocked ? 'Unlocked' : 'Locked'}
                        </h4>
                        <p className="text-[10px] text-slate-500">Progress required: {tier * 500} BP XP</p>
                      </div>
                    </div>

                    {/* Free Track Reward Card */}
                    {free && (
                      <div className="flex-grow w-full md:w-auto flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 border border-slate-850 text-left">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xl">{getRewardIcon(free.rewardType)}</span>
                          <div>
                            <span className="text-[8px] font-black uppercase text-slate-500 block">Free Track Reward</span>
                            <span className="text-xs font-bold text-slate-200">{free.rewardLabel}</span>
                          </div>
                        </div>

                        {freeClaimed ? (
                          <span className="text-[9px] text-slate-500 font-extrabold uppercase px-2 py-0.5 rounded border border-transparent">Claimed</span>
                        ) : isTierUnlocked ? (
                          <button
                            onClick={() => handleClaimReward(tier, 'free')}
                            className="px-3 py-1 rounded bg-purple-500 text-slate-950 font-black text-[9px] uppercase"
                          >
                            Claim
                          </button>
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-slate-600 mr-2" />
                        )}
                      </div>
                    )}

                    {/* Premium Track Reward Card */}
                    {premium && (
                      <div className="flex-grow w-full md:w-auto flex items-center justify-between p-2.5 rounded-xl bg-amber-500/5 border border-amber-500/20 text-left">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xl">{getRewardIcon(premium.rewardType)}</span>
                          <div>
                            <span className="text-[8px] font-black uppercase text-amber-500/70 block">Premium Track Reward</span>
                            <span className="text-xs font-bold text-slate-200">{premium.rewardLabel}</span>
                          </div>
                        </div>

                        {premiumClaimed ? (
                          <span className="text-[9px] text-slate-500 font-extrabold uppercase px-2 py-0.5 rounded border border-transparent">Claimed</span>
                        ) : isTierUnlocked && user.hasPremiumPass ? (
                          <button
                            onClick={() => handleClaimReward(tier, 'premium')}
                            className="px-3 py-1 rounded bg-amber-500 text-slate-950 font-black text-[9px] uppercase"
                          >
                            Claim
                          </button>
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-slate-600 mr-2" />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      )}
    </div>
  );
};
export default BattlePass;
