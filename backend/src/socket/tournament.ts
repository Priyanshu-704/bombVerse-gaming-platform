import mongoose from 'mongoose';
import { Tournament, User, Notification, Transaction } from '../models';

export interface TournamentMatch {
  round: number;
  matchId: string;
  player1?: mongoose.Types.ObjectId;
  player2?: mongoose.Types.ObjectId;
  winner?: mongoose.Types.ObjectId;
  score1?: number;
  score2?: number;
  status: 'scheduled' | 'playing' | 'completed';
}

/**
 * Tournament Bracket Engine
 * Implements bracket initialization and matching progressions.
 */
export class TournamentEngine {
  /**
   * Initializes a Single Elimination bracket tree for participants.
   * Participants must count: 4, 8, or 16 players.
   */
  public static generateInitialBrackets(
    players: mongoose.Types.ObjectId[]
  ): TournamentMatch[] {
    const brackets: TournamentMatch[] = [];
    const size = players.length;
    const matchCount = size / 2;

    // Generate Round 1 matches
    for (let i = 0; i < matchCount; i++) {
      brackets.push({
        round: 1,
        matchId: `R1-M${i + 1}`,
        player1: players[i * 2],
        player2: players[i * 2 + 1],
        score1: 0,
        score2: 0,
        status: 'scheduled'
      });
    }

    // Schedule remaining rounds with empty slots
    let remainingRounds = Math.log2(size) - 1;
    let roundNum = 2;
    let roundMatches = matchCount / 2;

    while (remainingRounds > 0) {
      for (let i = 0; i < roundMatches; i++) {
        brackets.push({
          round: roundNum,
          matchId: `R${roundNum}-M${i + 1}`,
          score1: 0,
          score2: 0,
          status: 'scheduled'
        });
      }
      roundMatches = roundMatches / 2;
      roundNum++;
      remainingRounds--;
    }

    return brackets;
  }

  /**
   * Advances bracket tree when a match completes.
   * Pairs winners of previous matches for the next round.
   */
  public static async advanceTournament(
    tournamentId: string,
    matchId: string,
    winnerId: string,
    score1: number,
    score2: number
  ) {
    const tournament = await Tournament.findById(tournamentId);
    if (!tournament) return null;

    // Find completed match
    const match = tournament.brackets.find((b) => b.matchId === matchId);
    if (!match || match.status === 'completed') return tournament;

    match.winner = new mongoose.Types.ObjectId(winnerId);
    match.score1 = score1;
    match.score2 = score2;
    match.status = 'completed';

    // Verify if all matches in the current round are completed
    const currentRound = match.round;
    const roundMatches = tournament.brackets.filter((b) => b.round === currentRound);
    const roundCompleted = roundMatches.every((b) => b.status === 'completed');

    if (roundCompleted) {
      const nextRound = currentRound + 1;
      const nextRoundMatches = tournament.brackets.filter((b) => b.round === nextRound);

      if (nextRoundMatches.length === 0) {
        // Tournament completed! Champion crowned
        tournament.status = 'completed';
        tournament.winner = match.winner;

        // Disburse rewards
        const champ = await User.findById(match.winner);
        if (champ) {
          const rewardCoins = tournament.rewards.coins || 1000;
          const rewardGems = tournament.rewards.gems || 50;
          const rewardTitle = tournament.rewards.title || 'Tournament Master';

          champ.coins += rewardCoins;
          champ.gems += rewardGems;
          if (!champ.unlockedTitles.includes(rewardTitle)) {
            champ.unlockedTitles.push(rewardTitle);
          }
          await champ.save();

          await Transaction.create({
            user: champ._id,
            type: 'earn',
            amount: rewardCoins,
            currency: 'coins',
            description: `Tournament Winner Reward: ${tournament.name}`
          });
          await Transaction.create({
            user: champ._id,
            type: 'earn',
            amount: rewardGems,
            currency: 'gems',
            description: `Tournament Winner Reward Gems: ${tournament.name}`
          });

          await Notification.create({
            user: champ._id,
            type: 'reward',
            title: 'Tournament Champion! 🏆',
            message: `Congratulations! You won **${tournament.name}** and claimed ${rewardCoins} Coins, ${rewardGems} Gems, and the title: **${rewardTitle}**!`
          });
        }
      } else {
        // Generate matches for the next round based on winners
        for (let i = 0; i < nextRoundMatches.length; i++) {
          const m1 = roundMatches[i * 2];
          const m2 = roundMatches[i * 2 + 1];

          nextRoundMatches[i].player1 = m1.winner;
          nextRoundMatches[i].player2 = m2.winner;
          nextRoundMatches[i].status = 'scheduled';
        }
      }
    }

    await tournament.save();
    return tournament;
  }
}
export default TournamentEngine;
