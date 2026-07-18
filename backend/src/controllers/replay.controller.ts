import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { Replay } from '../models';

/**
 * Replays API manager
 */
export const getReplayDetails = async (req: AuthRequest, res: Response) => {
  try {
    const { replayId } = req.params;
    const replay = await Replay.findOne({ gameId: replayId })
      .populate('player', 'username avatar activeNameColor')
      .populate('opponent', 'username avatar activeNameColor');

    if (!replay) {
      return res.status(404).json({ message: 'Replay timeline log not found.' });
    }

    return res.json(replay);
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};

export const getReplaysList = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });
    
    // Fetch latest 10 matches replays where player is involved
    const replays = await Replay.find({
      $or: [
        { player: req.user.id },
        { opponent: req.user.id }
      ]
    })
      .populate('player', 'username')
      .populate('opponent', 'username')
      .sort({ completedAt: -1 })
      .limit(10);

    return res.json(replays);
  } catch (error: any) {
    return res.status(500).json({ message: error.message });
  }
};
export default {
  getReplayDetails,
  getReplaysList
};
