import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { PlatformGame, PlayerGameStats, GameSetting, GameSession, User, Game, Transaction, Challenge, PlayerChallenge, Notification } from '../models';
import mongoose from 'mongoose';

const calculateLevel = (xp: number): number => {
  return 1 + Math.floor(xp / 1000);
};

// 1. Get Game Hub
export const getGameHub = async (req: AuthRequest, res: Response) => {
  try {
    const catalog = await PlatformGame.find({ status: 'active' });

    // Category groupings
    const featured = catalog.filter(g => ['hidden-bomb', 'snake', 'rock-paper-scissors'].includes(g.slug));
    const popular = catalog.filter(g => ['tic-tac-toe', 'memory-match', 'racing'].includes(g.slug));
    
    // Get unique categories list
    const categories = Array.from(new Set(catalog.map(g => g.category)));

    return res.json({
      featured,
      popular,
      categories,
      allGames: catalog
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// 2. Get Game Catalog
export const getGameCatalog = async (req: AuthRequest, res: Response) => {
  try {
    const catalog = await PlatformGame.find({ status: 'active' });
    return res.json(catalog);
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// 3. Start Game Session
export const startGameSession = async (req: AuthRequest, res: Response) => {
  const { gameId } = req.body;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const session = await GameSession.create({
      user: new mongoose.Types.ObjectId(req.user.id),
      gameId,
      status: 'active',
      startTime: new Date()
    });

    return res.status(201).json({
      message: 'Session started',
      sessionId: session._id
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// 4. Finish Game Session & Unified Reward Engine Payout
export const finishGameSession = async (req: AuthRequest, res: Response) => {
  const { sessionId, gameId, result, score = 0, duration = 0, difficulty = 'medium' } = req.body;

  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    const userId = req.user.id;

    // Retrieve active session
    let session;
    if (sessionId) {
      session = await GameSession.findById(sessionId);
    }
    if (session) {
      session.status = 'completed';
      session.endTime = new Date();
      session.details = `Result: ${result}, Score: ${score}, Playtime: ${duration}s`;
      await session.save();
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'Player not found.' });

    // Unified Reward Engine Calculator formulas
    let coinsReward = 0;
    let xpReward = 0;

    if (result === 'win') {
      if (difficulty === 'easy') { coinsReward = 30; xpReward = 50; }
      else if (difficulty === 'medium') { coinsReward = 80; xpReward = 120; }
      else if (difficulty === 'hard') { coinsReward = 200; xpReward = 300; }
      else if (difficulty === 'extreme') { coinsReward = 500; xpReward = 800; }
    } else if (result === 'draw') {
      if (difficulty === 'easy') { coinsReward = 15; xpReward = 25; }
      else if (difficulty === 'medium') { coinsReward = 40; xpReward = 60; }
      else if (difficulty === 'hard') { coinsReward = 100; xpReward = 150; }
      else if (difficulty === 'extreme') { coinsReward = 250; xpReward = 400; }
    } else {
      if (difficulty === 'easy') { coinsReward = 10; xpReward = 15; }
      else if (difficulty === 'medium') { coinsReward = 25; xpReward = 40; }
      else if (difficulty === 'hard') { coinsReward = 60; xpReward = 90; }
      else if (difficulty === 'extreme') { coinsReward = 150; xpReward = 200; }
    }

    // Win Streak increments
    if (result === 'win') {
      user.wins += 1;
      user.currentStreak += 1;
      if (user.currentStreak > user.highestStreak) {
        user.highestStreak = user.currentStreak;
      }
      // Payout multiplier boosts
      coinsReward += user.currentStreak * 5;
      xpReward += user.currentStreak * 10;
    } else if (result === 'loss') {
      user.losses += 1;
      user.currentStreak = 0;
    }

    user.totalGames += 1;
    user.xp += xpReward;
    user.coins += coinsReward;
    user.level = calculateLevel(user.xp);
    await user.save();

    // Log ledger transactions
    if (coinsReward > 0) {
      await Transaction.create({
        user: user._id,
        type: 'earn',
        amount: coinsReward,
        currency: 'coins',
        description: `Platform payout for completing ${gameId} (${result})`
      });
    }

    // Update player-game stats record
    let gameStats = await PlayerGameStats.findOne({ user: userId, gameId });
    if (!gameStats) {
      gameStats = new PlayerGameStats({ user: userId, gameId });
    }

    gameStats.totalGames += 1;
    if (result === 'win') gameStats.wins += 1;
    else if (result === 'loss') gameStats.losses += 1;
    else gameStats.draws += 1;
    gameStats.totalDuration += duration;
    if (score > gameStats.highestScore) {
      gameStats.highestScore = score;
    }
    await gameStats.save();

    // Challenge tracking progress handler
    const playerChallenges = await PlayerChallenge.find({ player: userId, claimed: false }).populate('challenge');
    for (const pc of playerChallenges) {
      const chal = pc.challenge as any;
      let eligibleProgress = false;

      if (chal.conditionType === 'wins' && result === 'win') {
        eligibleProgress = true;
      } else if (chal.conditionType === 'games_played') {
        eligibleProgress = true;
      }

      if (eligibleProgress) {
        pc.progress = Math.min(pc.progress + 1, chal.targetValue);
        if (pc.progress >= chal.targetValue) {
          pc.completed = true;
        }
        await pc.save();
      }
    }

    // Save Game record (for unified history compatibility)
    const newGame = await Game.create({
      player: user._id,
      mode: difficulty,
      type: 'single',
      result,
      score,
      coinsEarned: coinsReward,
      xpEarned: xpReward,
      boardSize: 0,
      bombsCount: 0,
      gameType: gameId,
      duration
    });

    return res.json({
      message: 'Match session finalized and rewards awarded.',
      game: newGame,
      payout: { coins: coinsReward, xp: xpReward },
      user: {
        coins: user.coins,
        xp: user.xp,
        level: user.level,
        wins: user.wins,
        losses: user.losses,
        totalGames: user.totalGames
      }
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// 5. Game Settings CRUD
export const getGameSettings = async (req: AuthRequest, res: Response) => {
  const { gameId } = req.params;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    let settings = await GameSetting.findOne({ user: req.user.id, gameId });
    if (!settings) {
      settings = await GameSetting.create({
        user: new mongoose.Types.ObjectId(req.user.id),
        gameId,
        difficulty: 'medium',
        sound: true,
        music: true,
        controls: '{}',
        graphics: 'medium',
        accessibility: false
      });
    }

    return res.json(settings);
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const updateGameSettings = async (req: AuthRequest, res: Response) => {
  const { gameId } = req.params;
  const { difficulty, sound, music, controls, graphics, accessibility } = req.body;

  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    let settings = await GameSetting.findOne({ user: req.user.id, gameId });
    if (!settings) {
      settings = new GameSetting({ user: req.user.id, gameId });
    }

    if (difficulty) settings.difficulty = difficulty;
    if (sound !== undefined) settings.sound = sound;
    if (music !== undefined) settings.music = music;
    if (controls) settings.controls = typeof controls === 'string' ? controls : JSON.stringify(controls);
    if (graphics) settings.graphics = graphics;
    if (accessibility !== undefined) settings.accessibility = accessibility;

    await settings.save();
    return res.json({ message: 'Custom settings updated.', settings });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// 6. Discover Page & Global Search
export const getDiscoverData = async (req: AuthRequest, res: Response) => {
  const { query } = req.query;
  try {
    const catalog = await PlatformGame.find({ status: 'active' });

    if (query) {
      const regex = new RegExp(query as string, 'i');
      const games = catalog.filter((g: any) => regex.test(g.name) || (g.description && regex.test(g.description)));

      // Global Search for Players/Friends
      const players = await User.find({ username: regex })
        .limit(5)
        .select('username avatar level activeNameColor');

      return res.json({ games, players });
    }

    const trending = catalog.filter((g: any) => ['snake', 'memory-match'].includes(g.slug));
    const recommended = catalog.filter((g: any) => ['rock-paper-scissors', 'hidden-bomb'].includes(g.slug));

    return res.json({ trending, recommended, categories: catalog });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};
export default {
  getGameHub,
  getGameCatalog,
  startGameSession,
  finishGameSession,
  getGameSettings,
  updateGameSettings,
  getDiscoverData
};
