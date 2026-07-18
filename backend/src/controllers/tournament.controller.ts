import { Response } from 'express';
import { Tournament, User } from '../models';
import { AuthRequest } from '../middleware/auth';
import { TournamentEngine } from '../socket/tournament';
import mongoose from 'mongoose';

// Fetch all tournaments
export const getTournaments = async (req: AuthRequest, res: Response) => {
  try {
    let tournaments = await Tournament.find()
      .populate('participants', 'username avatar level activeNameColor')
      .populate('brackets.player1', 'username avatar level activeNameColor')
      .populate('brackets.player2', 'username avatar level activeNameColor')
      .sort({ createdAt: -1 });

    // Auto-seed a mock tournament if none exist so user can interact/test
    if (tournaments.length === 0) {
      const mockTournament = await Tournament.create({
        name: 'Sapper Arena Open 🏆',
        type: 'single_elimination',
        status: 'waiting',
        participants: [],
        brackets: [],
        rewards: {
          coins: 1500,
          gems: 25,
          title: 'Elite Sweeper'
        }
      });

      const seeded = await Tournament.findById(mockTournament._id)
        .populate('participants', 'username avatar level activeNameColor')
        .populate('brackets.player1', 'username avatar level activeNameColor')
        .populate('brackets.player2', 'username avatar level activeNameColor');
        
      if (seeded) tournaments = [seeded];
    }

    return res.json(tournaments);
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

// Register for a tournament
export const registerTournament = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const tournament = await Tournament.findById(id);
    if (!tournament) {
      return res.status(404).json({ message: 'Tournament not found' });
    }

    if (tournament.status !== 'waiting') {
      return res.status(400).json({ message: 'Tournament has already started or completed' });
    }

    const userIdStr = req.user.id.toString();
    const isAlreadyJoined = tournament.participants.some(
      (p: any) => p.toString() === userIdStr
    );

    if (isAlreadyJoined) {
      return res.status(400).json({ message: 'Already registered for this tournament' });
    }

    // Add user to participants
    tournament.participants.push(new mongoose.Types.ObjectId(req.user.id));
    await tournament.save();

    // Auto-fill slots with bots to reach 8 players and start the tournament immediately for testing
    if (tournament.participants.length >= 1) {
      const botUsernames = [
        'SapperBot_Alpha',
        'SapperBot_Beta',
        'SapperBot_Gamma',
        'SapperBot_Delta',
        'SapperBot_Epsilon',
        'SapperBot_Zeta',
        'SapperBot_Eta'
      ];

      const bots: mongoose.Types.ObjectId[] = [];
      for (const username of botUsernames) {
        let bot = await User.findOne({ username });
        if (!bot) {
          bot = await User.create({
            username,
            email: `${username.toLowerCase()}@bombverse.com`,
            password: 'mock_password_1337',
            avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${username}`,
            coins: 100,
            xp: 100,
            level: 1,
            role: 'user'
          });
        }
        bots.push(bot._id as mongoose.Types.ObjectId);
      }

      // Add bots as participants
      for (const botId of bots) {
        if (tournament.participants.length < 8) {
          tournament.participants.push(botId);
        }
      }

      // Transition tournament to active and generate brackets
      tournament.status = 'active';
      const brackets = TournamentEngine.generateInitialBrackets(tournament.participants);
      tournament.brackets = brackets as any;
      await tournament.save();
    }

    // Fetch the updated tournament with populated players
    const updatedTournament = await Tournament.findById(id)
      .populate('participants', 'username avatar level activeNameColor')
      .populate('brackets.player1', 'username avatar level activeNameColor')
      .populate('brackets.player2', 'username avatar level activeNameColor');

    return res.json({
      message: 'Successfully registered for tournament! Starting brackets.',
      tournament: updatedTournament
    });
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};
