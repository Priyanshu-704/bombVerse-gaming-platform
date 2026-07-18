import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { Admin, PlatformGame } from '../models';

dotenv.config();

const GAMES_LIST = [
  // Board Games
  { name: 'Ludo Classic', slug: 'ludo', category: 'Board', route: '/play/ludo', difficulty: 'easy', mp: true, ai: true },
  { name: 'Chess', slug: 'chess', category: 'Board', route: '/play/chess', difficulty: 'hard', mp: true, ai: true },
  { name: 'Checkers', slug: 'checkers', category: 'Board', route: '/play/checkers', difficulty: 'medium', mp: true, ai: true },
  { name: 'Tic Tac Toe', slug: 'tic-tac-toe', category: 'Board', route: '/play/tic-tac-toe', difficulty: 'easy', mp: true, ai: true },
  { name: 'Connect Four', slug: 'connect-four', category: 'Board', route: '/play/connect-four', difficulty: 'medium', mp: true, ai: true },
  { name: 'Snakes & Ladders', slug: 'snakes-ladders', category: 'Board', route: '/play/snakes-ladders', difficulty: 'easy', mp: true, ai: true },

  // Card Games
  { name: 'UNO Showdown', slug: 'uno', category: 'Card', route: '/play/uno', difficulty: 'medium', mp: true, ai: true },
  { name: 'Blackjack', slug: 'blackjack', category: 'Card', route: '/play/blackjack', difficulty: 'medium', mp: false, ai: true },
  { name: 'Poker Holdem', slug: 'poker', category: 'Card', route: '/play/poker', difficulty: 'hard', mp: true, ai: true },
  { name: 'Solitaire Classic', slug: 'solitaire', category: 'Card', route: '/play/solitaire', difficulty: 'medium', mp: false, ai: false },

  // Arcade
  { name: 'Snake Classic', slug: 'snake', category: 'Arcade', route: '/play/snake', difficulty: 'easy', mp: false, ai: false },
  { name: 'Flappy Bird', slug: 'flappy-bird', category: 'Arcade', route: '/play/flappy-bird', difficulty: 'medium', mp: false, ai: false },
  { name: 'Space Shooter', slug: 'space-shooter', category: 'Arcade', route: '/play/space-shooter', difficulty: 'hard', mp: false, ai: false },
  { name: 'Brick Breaker', slug: 'brick-breaker', category: 'Arcade', route: '/play/brick-breaker', difficulty: 'medium', mp: false, ai: false },
  { name: 'Pacman Run', slug: 'pacman', category: 'Arcade', route: '/play/pacman', difficulty: 'hard', mp: false, ai: false },
  { name: 'Endless Runner', slug: 'endless-runner', category: 'Arcade', route: '/play/endless-runner', difficulty: 'easy', mp: false, ai: false },

  // Puzzle
  { name: 'Memory Match', slug: 'memory-match', category: 'Puzzle', route: '/play/memory-match', difficulty: 'easy', mp: false, ai: false },
  { name: 'Hidden Bomb', slug: 'hidden-bomb', category: 'Puzzle', route: '/play/hidden-bomb', difficulty: 'medium', mp: true, ai: true },
  { name: 'Sudoku Expert', slug: 'sudoku', category: 'Puzzle', route: '/play/sudoku', difficulty: 'hard', mp: false, ai: false },
  { name: 'Sliding Puzzle', slug: 'sliding-puzzle', category: 'Puzzle', route: '/play/sliding-puzzle', difficulty: 'medium', mp: false, ai: false },
  { name: '2048 Blocks', slug: 'blocks-2048', category: 'Puzzle', route: '/play/2048', difficulty: 'medium', mp: false, ai: false },
  { name: 'Color Match', slug: 'color-match', category: 'Puzzle', route: '/play/color-match', difficulty: 'easy', mp: false, ai: false },

  // Casual
  { name: 'Rock Paper Scissors', slug: 'rock-paper-scissors', category: 'Casual', route: '/play/rock-paper-scissors', difficulty: 'easy', mp: true, ai: true },
  { name: 'Whack A Mole', slug: 'whack-mole', category: 'Casual', route: '/play/whack-mole', difficulty: 'easy', mp: false, ai: false },
  { name: 'Number Guess', slug: 'number-guess', category: 'Casual', route: '/play/number-guess', difficulty: 'easy', mp: false, ai: false },
  { name: 'Reflex Test', slug: 'reflex-test', category: 'Casual', route: '/play/reflex-test', difficulty: 'medium', mp: false, ai: false },
  { name: 'Quiz Battle', slug: 'quiz-battle', category: 'Casual', route: '/play/quiz-battle', difficulty: 'medium', mp: true, ai: true },
  { name: 'Word Search', slug: 'word-search', category: 'Casual', route: '/play/word-search', difficulty: 'medium', mp: false, ai: false },
  { name: 'Hangman Challenger', slug: 'hangman', category: 'Casual', route: '/play/hangman', difficulty: 'medium', mp: false, ai: false },
  { name: 'Simon Says Glow', slug: 'simon-says', category: 'Casual', route: '/play/simon-says', difficulty: 'easy', mp: false, ai: false },

  // Racing
  { name: 'Endless Car Racing', slug: 'racing', category: 'Racing', route: '/play/racing', difficulty: 'medium', mp: false, ai: false },
  { name: 'Bike Racing', slug: 'bike-racing', category: 'Racing', route: '/play/bike-racing', difficulty: 'hard', mp: false, ai: false }
];

export const seedPlatformDatabase = async () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/bombverse';
  
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(mongoUri);
  }

  console.log('[Seed] Seeding Super Admin user...');
  const adminEmail = 'admin@bombverse.com';
  const existingAdmin = await Admin.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash('admin123', 10);
    await Admin.create({
      name: 'Super Admin',
      email: adminEmail,
      password: hashedPassword,
      role: 'Super Admin'
    });
    console.log('[Seed] Super Admin user created (email: admin@bombverse.com, password: admin123)');
  } else {
    console.log('[Seed] Super Admin already exists.');
  }

  console.log('[Seed] Seeding 32 dynamic platform games...');
  for (const game of GAMES_LIST) {
    await PlatformGame.findOneAndUpdate(
      { slug: game.slug },
      {
        name: game.name,
        slug: game.slug,
        description: `Play dynamic match of ${game.name}. Fully integrated with rewards and leaderboards!`,
        category: game.category,
        route: game.route,
        difficulty: game.difficulty,
        multiplayerSupport: game.mp,
        aiSupport: game.ai,
        coinsReward: game.difficulty === 'hard' ? 120 : game.difficulty === 'medium' ? 60 : 30,
        xpReward: game.difficulty === 'hard' ? 180 : game.difficulty === 'medium' ? 90 : 50,
        status: 'active'
      },
      { upsert: true, new: true }
    );
  }
  console.log('[Seed] All games seeded successfully!');
};

// Auto-run if script called directly from terminal execution
if (require.main === module) {
  seedPlatformDatabase()
    .then(() => {
      console.log('[Seed] Seeding process complete.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Seed] Error during database seeding:', err.message);
      process.exit(1);
    });
}
