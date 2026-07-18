import { User, Notification } from '../models';

export interface QueueMember {
  socketId: string;
  userId: string;
  username: string;
  mmr: number;
  queuedAt: number;
  range: number; // MMR threshold range
  gameType: string;
}

// In-Memory queues
export const casualQueue: QueueMember[] = [];
export const rankedQueue: QueueMember[] = [];

// Dynamic MMR Ranges expansion rates
const INITIAL_MMR_RANGE = 50;
const MMR_RANGE_GROWTH_PER_TICK = 30; // expands bounds every tick search loop

export const addToQueue = (
  member: Omit<QueueMember, 'queuedAt' | 'range'>,
  queueType: 'casual' | 'ranked'
) => {
  const queue = queueType === 'casual' ? casualQueue : rankedQueue;
  // Prevent duplicate entry
  const exists = queue.find((m) => m.userId === member.userId);
  if (exists) return;

  queue.push({
    ...member,
    queuedAt: Date.now(),
    range: INITIAL_MMR_RANGE
  });
};

export const removeFromQueue = (userId: string, queueType?: 'casual' | 'ranked') => {
  if (queueType) {
    const queue = queueType === 'casual' ? casualQueue : rankedQueue;
    const idx = queue.findIndex((m) => m.userId === userId);
    if (idx !== -1) queue.splice(idx, 1);
  } else {
    // Search both
    const cIdx = casualQueue.findIndex((m) => m.userId === userId);
    if (cIdx !== -1) casualQueue.splice(cIdx, 1);
    const rIdx = rankedQueue.findIndex((m) => m.userId === userId);
    if (rIdx !== -1) rankedQueue.splice(rIdx, 1);
  }
};

/**
 * Skill-Based Matchmaking pairing logic
 * Pairs players whose MMR gap is within their active ranges.
 */
export const findMatches = (queueType: 'casual' | 'ranked'): [QueueMember, QueueMember][] => {
  const queue = queueType === 'casual' ? casualQueue : rankedQueue;
  const matches: [QueueMember, QueueMember][] = [];
  const pairedIds = new Set<string>();

  // Sort queue by wait duration (longest wait has matchmaking priority)
  queue.sort((a, b) => a.queuedAt - b.queuedAt);

  for (let i = 0; i < queue.length; i++) {
    const playerA = queue[i];
    if (pairedIds.has(playerA.userId)) continue;

    for (let j = i + 1; j < queue.length; j++) {
      const playerB = queue[j];
      if (pairedIds.has(playerB.userId)) continue;
      if (playerA.gameType !== playerB.gameType) continue;

      const mmrDifference = Math.abs(playerA.mmr - playerB.mmr);
      const combinedRange = playerA.range + playerB.range;

      if (mmrDifference <= combinedRange) {
        matches.push([playerA, playerB]);
        pairedIds.add(playerA.userId);
        pairedIds.add(playerB.userId);
        break;
      }
    }
  }

  // Remove matched players from queue
  for (const [p1, p2] of matches) {
    removeFromQueue(p1.userId, queueType);
    removeFromQueue(p2.userId, queueType);
  }

  // Grow range bounds for remaining players in queue
  for (const player of queue) {
    if (!pairedIds.has(player.userId)) {
      player.range += MMR_RANGE_GROWTH_PER_TICK;
    }
  }

  return matches;
};

/**
 * Reusable ELO Engine
 */
export const calculateEloChange = (
  ratingA: number,
  ratingB: number,
  outcome: 1 | 0 | 0.5, // 1 = A wins, 0 = B wins, 0.5 = draw
  isPlacement: boolean = false
): number => {
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  const K = isPlacement ? 80 : 32; // Placement matches offer highly dynamic shifts
  const ratingDelta = Math.round(K * (outcome - expectedA));
  return ratingDelta;
};

/**
 * MMR to Rank Tier conversion
 */
export const getRankTierFromMmr = (mmr: number, placementsPlayed: number): string => {
  if (placementsPlayed < 5) return 'Placement';

  if (mmr < 1000) return 'Bronze';
  if (mmr < 1200) return 'Silver';
  if (mmr < 1400) return 'Gold';
  if (mmr < 1600) return 'Platinum';
  if (mmr < 1800) return 'Diamond';
  if (mmr < 2000) return 'Master';
  if (mmr < 2200) return 'Grandmaster';
  return 'Champion';
};

/**
 * Applies rating adjustments to user ELO profiles
 */
export const processMatchRating = async (
  userId: string,
  opponentId: string,
  result: 'win' | 'loss' | 'draw',
  isRanked: boolean,
  performanceBonus: boolean = false
) => {
  const user = await User.findById(userId);
  const opponent = await User.findById(opponentId);

  if (!user || !opponent) return null;

  const mmrKey = isRanked ? 'rankedMmr' : 'casualMmr';
  const ratingA = user[mmrKey] || 1200;
  const ratingB = opponent[mmrKey] || 1200;

  const outcome = result === 'win' ? 1 : result === 'loss' ? 0 : 0.5;
  const isPlacement = isRanked && (user.placementGamesPlayed < 5);

  let mmrChange = calculateEloChange(ratingA, ratingB, outcome, isPlacement);

  // Performance-based adjustments: reward flawless speed runs or penalize early failures
  if (performanceBonus && result === 'win') {
    mmrChange += 5; // Flawless game ELO boost
  }

  // Adjust User MMR
  user[mmrKey] = Math.max(100, ratingA + mmrChange);

  if (isRanked) {
    user.placementGamesPlayed += 1;
    const oldTier = user.rankTier;
    user.rankTier = getRankTierFromMmr(user[mmrKey], user.placementGamesPlayed);

    // Dynamic notification trigger on promotion / demotion
    if (oldTier !== 'Unranked' && oldTier !== user.rankTier) {
      const type = mmrChange > 0 ? 'rank_up' : 'match_result';
      await Notification.create({
        user: user._id,
        type,
        title: mmrChange > 0 ? 'Rank Promoted! 🎉' : 'Rank Demoted',
        message: mmrChange > 0
          ? `Congratulations! You have reached the **${user.rankTier}** tier!`
          : `You have dropped to the **${user.rankTier}** tier.`
      });
    }
  }

  await user.save();
  return { newMmr: user[mmrKey], mmrChange, rankTier: user.rankTier };
};
export default {
  addToQueue,
  removeFromQueue,
  findMatches,
  calculateEloChange,
  getRankTierFromMmr,
  processMatchRating
};
