import { Server, Socket } from 'socket.io';
import mongoose from 'mongoose';
import { User, Game, Transaction, Notification, Message, Replay, CheatLog, Party } from '../models';
import matchmaking, { QueueMember, findMatches, processMatchRating } from './matchmaking';
import AIOpponent from './ai.opponent';
import { TournamentEngine } from './tournament';

// Map of active connected users for matchmaking, invite, and status logs
const connectedUsers: Record<string, { socketId: string; userId: string; username: string }> = {};

// Matchmaking pending confirmations state
interface PendingMatch {
  matchId: string;
  p1: QueueMember;
  p2: QueueMember;
  p1Accepted: boolean;
  p2Accepted: boolean;
  queueType: 'casual' | 'ranked';
  timeoutId: NodeJS.Timeout;
}
const pendingMatches: Record<string, PendingMatch> = {};

interface Player {
  socketId: string;
  userId: string;
  username: string;
  avatar: string;
  score: number;
  nameColor: string;
  isReadyForRematch: boolean;
  isAI?: boolean;
  aiDifficulty?: 'easy' | 'medium' | 'hard' | 'expert';
}

interface Spectator {
  socketId: string;
  userId: string;
  username: string;
  avatar: string;
}

interface Tile {
  isBomb: boolean;
  revealed: boolean;
  adjacentBombs: number;
}

interface GameRoom {
  roomCode: string;
  mode: 'easy' | 'medium' | 'hard' | 'extreme';
  status: 'waiting' | 'playing' | 'gameover';
  players: Player[];
  spectators: Spectator[];
  board: any;
  rows: number;
  cols: number;
  bombsCount: number;
  safeTilesRemaining: number;
  turnIndex: number;
  winnerUserId: string | null;
  chat: { username: string; nameColor: string; text: string; timestamp: Date }[];
  isRanked?: boolean;
  movesTimeline?: { actionType: 'click' | 'flag'; row: number; col: number; timestamp: number; turnIndex: number }[];
  initialBoardCopy?: any;
  gameType?: string;
}

// Global active rooms index
const rooms: Record<string, GameRoom> = {};

// Anti-Cheat tracking map (last click timestamp)
const lastClickTime: Record<string, number> = {};

// Helper to generate room code
const generateRoomCode = (): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

// Helper to initialize the game board
const createBoard = (rows: number, cols: number, bombsCount: number): Tile[][] => {
  const board: Tile[][] = Array(rows).fill(null).map(() =>
    Array(cols).fill(null).map(() => ({
      isBomb: false,
      revealed: false,
      adjacentBombs: 0
    }))
  );

  let bombsPlaced = 0;
  while (bombsPlaced < bombsCount) {
    const r = Math.floor(Math.random() * rows);
    const c = Math.floor(Math.random() * cols);
    if (!board[r][c].isBomb) {
      board[r][c].isBomb = true;
      bombsPlaced++;
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (board[r][c].isBomb) continue;
      let count = 0;
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          const nr = r + i;
          const nc = c + j;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && board[nr][nc].isBomb) {
            count++;
          }
        }
      }
      board[r][c].adjacentBombs = count;
    }
  }

  return board;
};

// Map difficulty to settings
const difficultySettings = {
  easy: { size: 5, bombs: 1 },
  medium: { size: 7, bombs: 3 },
  hard: { size: 10, bombs: 8 },
  extreme: { size: 15, bombs: 20 }
};

export const setupGameSocket = (io: Server) => {
  // --- Periodic Matchmaker tick (SBMM loop) ---
  setInterval(() => {
    try {
      // 1. Tick Casual Search Queue
      const casualMatches = findMatches('casual');
      for (const [p1, p2] of casualMatches) {
        triggerMatchProposal(p1, p2, 'casual');
      }

      // 2. Tick Ranked Search Queue
      const rankedMatches = findMatches('ranked');
      for (const [p1, p2] of rankedMatches) {
        triggerMatchProposal(p1, p2, 'ranked');
      }
    } catch (err) {
      console.error('Matchmaking tick loop error:', err);
    }
  }, 3000);

  const triggerMatchProposal = (p1: QueueMember, p2: QueueMember, queueType: 'casual' | 'ranked') => {
    const matchId = `match_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;

    // Create match timeout configuration (12 seconds to accept or cancel)
    const timeoutId = setTimeout(() => {
      handleMatchTimeout(matchId);
    }, 12000);

    pendingMatches[matchId] = {
      matchId,
      p1,
      p2,
      p1Accepted: false,
      p2Accepted: false,
      queueType,
      timeoutId
    };

    // Emit match proposal notifications
    io.to(p1.socketId).emit('match_found', { matchId, opponentName: p2.username, queueType });
    io.to(p2.socketId).emit('match_found', { matchId, opponentName: p1.username, queueType });
  };

  const handleMatchTimeout = (matchId: string) => {
    const match = pendingMatches[matchId];
    if (!match) return;

    // Remove matching record
    delete pendingMatches[matchId];

    // Re-queue members who accepted, remove members who declined or timed out
    if (match.p1Accepted) {
      matchmaking.addToQueue(match.p1, match.queueType);
      io.to(match.p1.socketId).emit('match_cancelled', 'Your opponent timed out. Returning to search queue.');
    } else {
      io.to(match.p1.socketId).emit('match_declined');
    }

    if (match.p2Accepted) {
      matchmaking.addToQueue(match.p2, match.queueType);
      io.to(match.p2.socketId).emit('match_cancelled', 'Your opponent timed out. Returning to search queue.');
    } else {
      io.to(match.p2.socketId).emit('match_declined');
    }
  };

  io.on('connection', (socket: Socket) => {
    let currentRoomCode: string | null = null;

    const getClientSafeBoard = (room: GameRoom) => {
      if (room.gameType && room.gameType !== 'hidden-bomb') {
        return room.board;
      }
      return room.board.map((row: any) =>
        row.map((tile: any) => ({
          revealed: tile.revealed,
          adjacentBombs: tile.revealed ? tile.adjacentBombs : 0,
          isBomb: tile.revealed ? tile.isBomb : false
        }))
      );
    };

    const broadcastRoomUpdate = (roomCode: string) => {
      const room = rooms[roomCode];
      if (!room) return;

      io.to(roomCode).emit('room_state', {
        roomCode: room.roomCode,
        mode: room.mode,
        status: room.status,
        players: room.players.map(p => ({
          userId: p.userId,
          username: p.username,
          avatar: p.avatar,
          score: p.score,
          nameColor: p.nameColor,
          isReadyForRematch: p.isReadyForRematch,
          online: true,
          isAI: p.isAI || false
        })),
        spectators: room.spectators,
        board: getClientSafeBoard(room),
        rows: room.rows,
        cols: room.cols,
        bombsCount: room.bombsCount,
        safeTilesRemaining: room.safeTilesRemaining,
        activeTurnUserId: room.players[room.turnIndex]?.userId || null,
        winnerUserId: room.winnerUserId,
        chat: room.chat
      });
    };

    // Trigger AI Simulated Moves Loop
    const triggerAIMoveIfTurn = (room: GameRoom) => {
      if (room.status !== 'playing') return;

      const activePlayer = room.players[room.turnIndex];
      if (!activePlayer.isAI) return;

      const difficulty = activePlayer.aiDifficulty || 'medium';
      const delay = AIOpponent.getReactionTime(difficulty);

      setTimeout(async () => {
        try {
          const move = AIOpponent.getNextMove('hidden-bomb', getClientSafeBoard(room) as any, difficulty);
          if (!move) return;

          const tile = room.board[move.row][move.col];
          if (tile.revealed) return;

          tile.revealed = true;
          // Log move action to timelines
          room.movesTimeline?.push({
            actionType: 'click',
            row: move.row,
            col: move.col,
            timestamp: Date.now(),
            turnIndex: room.turnIndex
          });

          if (tile.isBomb) {
            room.status = 'gameover';
            const winner = room.players.find(p => !p.isAI);
            room.winnerUserId = winner ? winner.userId : null;
            room.chat.push({
              username: 'System',
              nameColor: '#ef4444',
              text: `💥 KABOOM! AI Opponent (${difficulty}) exploded!`,
              timestamp: new Date()
            });

            // Win reward payouts for human player
            if (winner) {
              const user = await User.findById(winner.userId);
              if (user) {
                user.wins += 1;
                user.totalGames += 1;
                user.coins += 20;
                user.xp += 40;
                await user.save();
              }
            }
          } else {
            activePlayer.score += 10;
            room.safeTilesRemaining--;

            if (room.safeTilesRemaining === 0) {
              room.status = 'gameover';
              const p1 = room.players[0];
              const p2 = room.players[1];
              const winner = p1.score > p2.score ? p1 : p2;
              room.winnerUserId = winner.userId;
              room.chat.push({
                username: 'System',
                nameColor: '#10b981',
                text: `🏆 AI Game completed! All safe tiles cleared. ${winner.username} wins!`,
                timestamp: new Date()
              });
            } else {
              // Switch turn back to human
              room.turnIndex = (room.turnIndex + 1) % room.players.length;
            }
          }

          broadcastRoomUpdate(room.roomCode);
        } catch (err) {
          console.error('AI Solver error:', err);
        }
      }, delay);
    };

    const handleLeaveRoom = () => {
      if (!currentRoomCode || !rooms[currentRoomCode]) return;
      const room = rooms[currentRoomCode];

      const playerIndex = room.players.findIndex(p => p.socketId === socket.id);
      if (playerIndex !== -1) {
        room.players.splice(playerIndex, 1);
        if (room.status === 'playing') {
          room.status = 'gameover';
          room.winnerUserId = room.players[0]?.userId || null;
          room.chat.push({
            username: 'System',
            nameColor: '#ef4444',
            text: 'A player disconnected. Match ended.',
            timestamp: new Date()
          });
        }
      }

      const specIndex = room.spectators.findIndex(s => s.socketId === socket.id);
      if (specIndex !== -1) {
        room.spectators.splice(specIndex, 1);
      }

      socket.leave(currentRoomCode);

      if (room.players.length === 0 && room.spectators.length === 0) {
        delete rooms[currentRoomCode];
      } else {
        broadcastRoomUpdate(currentRoomCode);
      }

      currentRoomCode = null;
    };

    // --- Socket Actions ---

    // 1. Create Custom Multiplayer Room
    socket.on('create_room', async ({ userId, mode, gameType }) => {
      try {
        const user = await User.findById(userId);
        if (!user) {
          socket.emit('error_message', 'User profile not found.');
          return;
        }

        const roomCode = generateRoomCode();
        const activeGameType = gameType || 'hidden-bomb';
        
        let board: any = [];
        let rows = 0;
        let cols = 0;
        let bombsCount = 0;
        let safeTilesRemaining = 0;

        if (activeGameType === 'hidden-bomb') {
          const settings = difficultySettings[mode as keyof typeof difficultySettings] || difficultySettings.easy;
          board = createBoard(settings.size, settings.size, settings.bombs);
          rows = settings.size;
          cols = settings.size;
          bombsCount = settings.bombs;
          safeTilesRemaining = (settings.size * settings.size) - settings.bombs;
        } else if (activeGameType === 'tic-tac-toe') {
          board = Array(9).fill(null);
          rows = 3;
          cols = 3;
          safeTilesRemaining = 9;
        } else if (activeGameType === 'rock-paper-scissors') {
          board = [];
          rows = 0;
          cols = 0;
        }

        const newRoom: GameRoom = {
          roomCode,
          mode: mode || 'medium',
          status: 'waiting',
          players: [{
            socketId: socket.id,
            userId: user._id.toString(),
            username: user.username,
            avatar: user.avatar,
            score: 0,
            nameColor: user.activeNameColor,
            isReadyForRematch: false
          }],
          spectators: [],
          board,
          rows,
          cols,
          bombsCount,
          safeTilesRemaining,
          turnIndex: 0,
          winnerUserId: null,
          chat: [{
            username: 'System',
            nameColor: '#10b981',
            text: `Room created for ${activeGameType.toUpperCase()}. Invite code: ${roomCode}`,
            timestamp: new Date()
          }],
          movesTimeline: [],
          initialBoardCopy: [],
          gameType: activeGameType
        };

        newRoom.initialBoardCopy = JSON.parse(JSON.stringify(newRoom.board));

        rooms[roomCode] = newRoom;
        currentRoomCode = roomCode;
        socket.join(roomCode);

        broadcastRoomUpdate(roomCode);
      } catch (err: any) {
        socket.emit('error_message', 'Failed to create lobby.');
      }
    });

    // 2. Join queue
    socket.on('join_queue', async ({ userId, queueType, gameType }) => {
      try {
        const user = await User.findById(userId);
        if (!user) return;

        const mmrKey = queueType === 'ranked' ? 'rankedMmr' : 'casualMmr';
        const userMmr = user[mmrKey] || 1200;

        matchmaking.addToQueue({
          socketId: socket.id,
          userId,
          username: user.username,
          mmr: userMmr,
          gameType: gameType || 'hidden-bomb'
        }, queueType);

        socket.emit('queue_joined', { queueType, expectedWait: '15s' });
      } catch (err) {
        socket.emit('error_message', 'Matchmaking entry failed.');
      }
    });

    // Leave queue
    socket.on('leave_queue', ({ userId, queueType }) => {
      matchmaking.removeFromQueue(userId, queueType);
      socket.emit('queue_left');
    });

    // 3. Confirm Match proposal
    socket.on('accept_match', async ({ userId, matchId }) => {
      const match = pendingMatches[matchId];
      if (!match) return;

      if (match.p1.userId === userId) {
        match.p1Accepted = true;
      } else if (match.p2.userId === userId) {
        match.p2Accepted = true;
      }

      // If both players accepted, create game arena room!
      if (match.p1Accepted && match.p2Accepted) {
        clearTimeout(match.timeoutId);
        delete pendingMatches[matchId];

        const roomCode = generateRoomCode();
        const activeGameType = match.p1.gameType || 'hidden-bomb';
        const mode = 'medium';
        
        let board: any = [];
        let rows = 0;
        let cols = 0;
        let bombsCount = 0;
        let safeTilesRemaining = 0;
        let welcomeText = 'MMR Match paired! Take turns revealing tiles.';

        if (activeGameType === 'hidden-bomb') {
          const settings = difficultySettings.medium;
          board = createBoard(settings.size, settings.size, settings.bombs);
          rows = settings.size;
          cols = settings.size;
          bombsCount = settings.bombs;
          safeTilesRemaining = (settings.size * settings.size) - settings.bombs;
        } else if (activeGameType === 'tic-tac-toe') {
          board = Array(9).fill(null);
          rows = 3;
          cols = 3;
          safeTilesRemaining = 9;
          welcomeText = 'Tic Tac Toe paired! Play X and O moves.';
        } else if (activeGameType === 'rock-paper-scissors') {
          board = [];
          rows = 0;
          cols = 0;
          welcomeText = 'Rock Paper Scissors paired! Submit your choice.';
        }

        const p1User = await User.findById(match.p1.userId);
        const p2User = await User.findById(match.p2.userId);

        if (!p1User || !p2User) return;

        const newRoom: GameRoom = {
          roomCode,
          mode,
          status: 'playing',
          players: [
            {
              socketId: match.p1.socketId,
              userId: match.p1.userId,
              username: match.p1.username,
              avatar: p1User.avatar,
              score: 0,
              nameColor: p1User.activeNameColor,
              isReadyForRematch: false
            },
            {
              socketId: match.p2.socketId,
              userId: match.p2.userId,
              username: match.p2.username,
              avatar: p2User.avatar,
              score: 0,
              nameColor: p2User.activeNameColor,
              isReadyForRematch: false
            }
          ],
          spectators: [],
          board,
          rows,
          cols,
          bombsCount,
          safeTilesRemaining,
          turnIndex: 0,
          winnerUserId: null,
          chat: [{
            username: 'System',
            nameColor: '#f59e0b',
            text: welcomeText,
            timestamp: new Date()
          }],
          isRanked: match.queueType === 'ranked',
          movesTimeline: [],
          initialBoardCopy: [],
          gameType: activeGameType
        };

        newRoom.initialBoardCopy = JSON.parse(JSON.stringify(newRoom.board));
        rooms[roomCode] = newRoom;

        // Force both sockets to join the room
        io.to(match.p1.socketId).emit('match_ready', { roomCode });
        io.to(match.p2.socketId).emit('match_ready', { roomCode });
      }
    });

    // 4. Create AI practice match
    socket.on('create_ai_room', async ({ userId, difficulty, mode, gameType }) => {
      try {
        const user = await User.findById(userId);
        if (!user) return;

        const roomCode = generateRoomCode();
        const activeDifficulty = difficulty || 'medium';
        const activeMode = mode || 'medium';
        const activeGameType = gameType || 'hidden-bomb';

        let board: any = [];
        let rows = 0;
        let cols = 0;
        let bombsCount = 0;
        let safeTilesRemaining = 0;
        let welcomeText = `Practice Match vs AI started on ${activeDifficulty} mode.`;

        if (activeGameType === 'hidden-bomb') {
          const settings = difficultySettings[activeMode as keyof typeof difficultySettings] || difficultySettings.medium;
          board = createBoard(settings.size, settings.size, settings.bombs);
          rows = settings.size;
          cols = settings.size;
          bombsCount = settings.bombs;
          safeTilesRemaining = (settings.size * settings.size) - settings.bombs;
        } else if (activeGameType === 'tic-tac-toe') {
          board = Array(9).fill(null);
          rows = 3;
          cols = 3;
          safeTilesRemaining = 9;
          welcomeText = `Tic Tac Toe vs AI started on ${activeDifficulty} mode.`;
        } else if (activeGameType === 'rock-paper-scissors') {
          board = [];
          rows = 0;
          cols = 0;
          welcomeText = `Rock Paper Scissors vs AI started on ${activeDifficulty} mode.`;
        }

        const newRoom: GameRoom = {
          roomCode,
          mode: activeMode,
          status: 'playing',
          players: [
            {
              socketId: socket.id,
              userId: user._id.toString(),
              username: user.username,
              avatar: user.avatar,
              score: 0,
              nameColor: user.activeNameColor,
              isReadyForRematch: false
            },
            {
              socketId: 'ai_bot_socket',
              userId: 'ai_bot_user',
              username: `AI Sweeper (${activeDifficulty.toUpperCase()})`,
              avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=ai',
              score: 0,
              nameColor: '#a855f7',
              isReadyForRematch: false,
              isAI: true,
              aiDifficulty: activeDifficulty
            }
          ],
          spectators: [],
          board,
          rows,
          cols,
          bombsCount,
          safeTilesRemaining,
          turnIndex: 0,
          winnerUserId: null,
          chat: [{
            username: 'System',
            nameColor: '#a855f7',
            text: welcomeText,
            timestamp: new Date()
          }],
          movesTimeline: [],
          initialBoardCopy: [],
          gameType: activeGameType
        };

        newRoom.initialBoardCopy = JSON.parse(JSON.stringify(newRoom.board));
        rooms[roomCode] = newRoom;

        socket.join(roomCode);
        currentRoomCode = roomCode;
        broadcastRoomUpdate(roomCode);
      } catch (err) {
        socket.emit('error_message', 'AI Practice match initialization failed.');
      }
    });

    // Join room / spectate room
    socket.on('join_room', async ({ userId, roomCode, asSpectator }) => {
      const formattedCode = roomCode.trim().toUpperCase();
      const room = rooms[formattedCode];

      if (!room) {
        socket.emit('error_message', 'Room not found.');
        return;
      }

      try {
        const user = await User.findById(userId);
        if (!user) return;

        if (asSpectator) {
          room.spectators.push({
            socketId: socket.id,
            userId: user._id.toString(),
            username: user.username,
            avatar: user.avatar
          });
          room.chat.push({
            username: 'System',
            nameColor: '#3b82f6',
            text: `${user.username} is now spectating.`,
            timestamp: new Date()
          });
        } else {
          if (room.players.length >= 2) {
            socket.emit('error_message', 'Room is full.');
            return;
          }
          room.players.push({
            socketId: socket.id,
            userId: user._id.toString(),
            username: user.username,
            avatar: user.avatar,
            score: 0,
            nameColor: user.activeNameColor,
            isReadyForRematch: false
          });
        }

        socket.join(formattedCode);
        currentRoomCode = formattedCode;
        broadcastRoomUpdate(formattedCode);
      } catch (err) {}
    });

    // 5. Reveal Tile and validate speed clicks
    socket.on('reveal_tile', async ({ row, col }) => {
      if (!currentRoomCode || !rooms[currentRoomCode]) return;
      const room = rooms[currentRoomCode];

      if (room.status !== 'playing') return;

      const activePlayer = room.players[room.turnIndex];
      if (activePlayer.socketId !== socket.id) {
        socket.emit('error_message', "It's not your turn!");
        return;
      }

      // Anti-Cheat: Validate rapid automated click sequences (< 100ms)
      const now = Date.now();
      const lastClick = lastClickTime[socket.id] || 0;
      lastClickTime[socket.id] = now;

      if (now - lastClick < 100 && lastClick !== 0) {
        // Flag suspicious activity
        await CheatLog.create({
          user: activePlayer.userId,
          gameId: currentRoomCode,
          reason: 'Rapid Click Interval Hack',
          severity: 'high',
          details: `Click intervals registered: ${now - lastClick}ms`
        });
        socket.emit('error_message', 'Cheat prevention: Automated clicks blocked.');
        return;
      }

      if (row < 0 || row >= room.rows || col < 0 || col >= room.cols) return;

      const tile = room.board[row][col];
      if (tile.revealed) return;

      tile.revealed = true;

      // Log action move to replay log array
      room.movesTimeline?.push({
        actionType: 'click',
        row,
        col,
        timestamp: now,
        turnIndex: room.turnIndex
      });

      if (tile.isBomb) {
        room.status = 'gameover';
        const loser = activePlayer;
        const winner = room.players.find(p => p.userId !== loser.userId);
        room.winnerUserId = winner ? winner.userId : null;

        room.chat.push({
          username: 'System',
          nameColor: '#ef4444',
          text: `💥 KABOOM! ${loser.username} exploded!`,
          timestamp: new Date()
        });

        // Trigger dynamic ELO adjustments
        try {
          if (winner && !winner.isAI && !loser.isAI) {
            const eloChangeWinner = await processMatchRating(winner.userId, loser.userId, 'win', !!room.isRanked);
            const eloChangeLoser = await processMatchRating(loser.userId, winner.userId, 'loss', !!room.isRanked);

            // Replay Timeline log saving
            const replayCode = `rep_${Date.now()}`;
            await Replay.create({
              gameId: replayCode,
              gameType: 'hidden-bomb',
              player: new mongoose.Types.ObjectId(winner.userId),
              opponent: new mongoose.Types.ObjectId(loser.userId),
              result: 'win',
              moves: room.movesTimeline || [],
              board: room.initialBoardCopy
            });

            room.chat.push({
              username: 'System',
              nameColor: '#f59e0b',
              text: room.isRanked
                ? `ELO Adjustment applied! Winner ELO delta: +${eloChangeWinner?.mmrChange || 32}, Loser Delta: ${eloChangeLoser?.mmrChange || -32}`
                : 'Casual match rewards processed.',
              timestamp: new Date()
            });
          }
        } catch (err) {
          console.error('Failed to adjust user ranks', err);
        }
      } else {
        activePlayer.score += 10;
        room.safeTilesRemaining--;

        if (room.safeTilesRemaining === 0) {
          room.status = 'gameover';
          const p1 = room.players[0];
          const p2 = room.players[1];
          const winner = p1.score > p2.score ? p1 : p2;
          room.winnerUserId = winner.userId;

          room.chat.push({
            username: 'System',
            nameColor: '#10b981',
            text: `🏆 All safe tiles cleared. Winner: ${winner.username}!`,
            timestamp: new Date()
          });

          // Save Draw or Win log replays
          try {
            const loser = room.players.find(p => p.userId !== winner.userId);
            if (loser && !winner.isAI && !loser.isAI) {
              await processMatchRating(winner.userId, loser.userId, 'win', !!room.isRanked);
              await processMatchRating(loser.userId, winner.userId, 'loss', !!room.isRanked);

              const replayCode = `rep_${Date.now()}`;
              await Replay.create({
                gameId: replayCode,
                gameType: 'hidden-bomb',
                player: new mongoose.Types.ObjectId(winner.userId),
                opponent: new mongoose.Types.ObjectId(loser.userId),
                result: 'win',
                moves: room.movesTimeline || [],
                board: room.initialBoardCopy
              });
            }
          } catch (e) {}
        } else {
          room.turnIndex = (room.turnIndex + 1) % room.players.length;
        }
      }

      broadcastRoomUpdate(currentRoomCode);

      // Trigger AI simulated play moves if the next turn is assigned to AI
      if (room.status === 'playing') {
        triggerAIMoveIfTurn(room);
      }
    });

    // --- PARTY SYSTEM EVENTS ---
    socket.on('create_party', async ({ userId }) => {
      try {
        const user = await User.findById(userId);
        if (!user) return;

        const partyCode = `PRTY_${generateRoomCode()}`;
        const newParty = await Party.create({
          partyCode,
          leader: userId,
          members: [{ userId, username: user.username, ready: true }]
        });

        socket.join(partyCode);
        socket.emit('party_state', newParty);
      } catch (err) {
        socket.emit('error_message', 'Failed to initialize party.');
      }
    });

    socket.on('invite_party_member', async ({ partyCode, targetUserId }) => {
      try {
        const target = connectedUsers[targetUserId];
        const party = await Party.findOne({ partyCode });
        if (target && party) {
          io.to(target.socketId).emit('party_invite', { partyCode, leaderName: party.members[0].username });
        }
      } catch (e) {}
    });

    socket.on('join_party', async ({ partyCode, userId }) => {
      try {
        const user = await User.findById(userId);
        const party = await Party.findOne({ partyCode });
        if (party && user) {
          party.members.push({ userId: user._id, username: user.username, ready: false });
          await party.save();

          socket.join(partyCode);
          io.to(partyCode).emit('party_state', party);
        }
      } catch (e) {}
    });

    socket.on('party_ready_status', async ({ partyCode, userId, ready }) => {
      try {
        const party = await Party.findOne({ partyCode });
        if (party) {
          const member = party.members.find(m => m.userId.toString() === userId);
          if (member) {
            member.ready = ready;
            await party.save();
            io.to(partyCode).emit('party_state', party);
          }
        }
      } catch (e) {}
    });

    socket.on('send_global_msg', async ({ senderId, text }) => {
      try {
        const sender = await User.findById(senderId);
        if (!sender) return;

        await Message.create({
          sender: senderId,
          room: 'global',
          text
        });

        io.emit('receive_global_msg', {
          sender: {
            userId: sender._id,
            username: sender.username,
            avatar: sender.avatar,
            activeNameColor: sender.activeNameColor,
            activeBorder: sender.activeBorder
          },
          text,
          timestamp: new Date()
        });
      } catch (err) {}
    });

    socket.on('send_private_msg', async ({ senderId, receiverId, text }) => {
      try {
        const sender = await User.findById(senderId);
        if (!sender) return;

        await Message.create({
          sender: senderId,
          receiver: receiverId,
          room: 'private',
          text
        });

        const msgPayload = {
          sender: {
            userId: sender._id,
            username: sender.username,
            avatar: sender.avatar,
            activeNameColor: sender.activeNameColor,
            activeBorder: sender.activeBorder
          },
          receiverId,
          text,
          timestamp: new Date()
        };

        const targetUser = connectedUsers[receiverId];
        if (targetUser) {
          io.to(targetUser.socketId).emit('receive_private_msg', msgPayload);
        }
        socket.emit('receive_private_msg', msgPayload);
      } catch (err) {}
    });

    // RPS choice event
    socket.on('play_rps_choice', async ({ roomCode, choice }) => {
      const room = rooms[roomCode];
      if (!room || room.status !== 'playing') return;

      const player = room.players.find(p => p.socketId === socket.id);
      if (!player) return;

      (player as any).choice = choice;

      // Check if both players made their choices
      const allChosen = room.players.every((p: any) => p.choice);

      // If one of the players is an AI, automatically generate its choice
      const aiPlayer = room.players.find(p => p.isAI);
      if (aiPlayer && !allChosen) {
        const choices = ['rock', 'paper', 'scissors'];
        (aiPlayer as any).choice = choices[Math.floor(Math.random() * choices.length)];
      }

      const checkRpsCompletion = room.players.every((p: any) => p.choice);
      if (checkRpsCompletion) {
        const p1 = room.players[0] as any;
        const p2 = room.players[1] as any;

        let resultText = '';
        if (p1.choice === p2.choice) {
          room.status = 'gameover';
          room.winnerUserId = null;
          resultText = `Both players chose ${p1.choice.toUpperCase()}. It's a DRAW!`;
        } else {
          const p1Wins = 
            (p1.choice === 'rock' && p2.choice === 'scissors') ||
            (p1.choice === 'scissors' && p2.choice === 'paper') ||
            (p1.choice === 'paper' && p2.choice === 'rock');

          const winner = p1Wins ? p1 : p2;
          const loser = p1Wins ? p2 : p1;

          room.status = 'gameover';
          room.winnerUserId = winner.userId;
          resultText = `${winner.username} played ${winner.choice.toUpperCase()} and beats ${loser.username}'s ${loser.choice.toUpperCase()}!`;

          // Adjust ELO and rewards if multiplayer human game
          if (!winner.isAI && !loser.isAI) {
            try {
              await processMatchRating(winner.userId, loser.userId, 'win', !!room.isRanked);
              await processMatchRating(loser.userId, winner.userId, 'loss', !!room.isRanked);

              const replayCode = `rep_${Date.now()}`;
              await Replay.create({
                gameId: replayCode,
                gameType: 'rock-paper-scissors',
                player: new mongoose.Types.ObjectId(winner.userId),
                opponent: new mongoose.Types.ObjectId(loser.userId),
                result: 'win',
                moves: [{ actionType: 'click', row: 0, col: 0, timestamp: Date.now(), turnIndex: 0 }],
                board: { p1Choice: p1.choice, p2Choice: p2.choice }
              });
            } catch (e) {}
          }
        }

        room.chat.push({
          username: 'System',
          nameColor: '#f59e0b',
          text: resultText,
          timestamp: new Date()
        });

        // Reset choices for rematch
        room.players.forEach((p: any) => delete p.choice);
      }

      broadcastRoomUpdate(roomCode);
    });

    // Tic Tac Toe Move event
    socket.on('make_ttt_move', async ({ roomCode, cellIndex }) => {
      const room = rooms[roomCode];
      if (!room || room.status !== 'playing') return;

      const activePlayer = room.players[room.turnIndex];
      if (activePlayer.socketId !== socket.id) {
        socket.emit('error_message', "It's not your turn!");
        return;
      }

      if (cellIndex < 0 || cellIndex >= 9 || room.board[cellIndex] !== null) return;

      const marker = room.turnIndex === 0 ? 'X' : 'O';
      room.board[cellIndex] = marker;

      // Log move
      room.movesTimeline?.push({
        actionType: 'click',
        row: Math.floor(cellIndex / 3),
        col: cellIndex % 3,
        timestamp: Date.now(),
        turnIndex: room.turnIndex
      });

      // Win patterns list
      const lines = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
        [0, 3, 6], [1, 4, 7], [2, 5, 8], // Cols
        [0, 4, 8], [2, 4, 6]             // Diagonals
      ];

      let won = false;
      for (const line of lines) {
        const [a, b, c] = line;
        if (room.board[a] && room.board[a] === room.board[b] && room.board[a] === room.board[c]) {
          won = true;
          break;
        }
      }

      if (won) {
        room.status = 'gameover';
        room.winnerUserId = activePlayer.userId;
        room.chat.push({
          username: 'System',
          nameColor: '#10b981',
          text: `🎉 Tic Tac Toe victory! ${activePlayer.username} wins!`,
          timestamp: new Date()
        });

        const loser = room.players.find(p => p.userId !== activePlayer.userId);
        if (loser && !activePlayer.isAI && !loser.isAI) {
          try {
            await processMatchRating(activePlayer.userId, loser.userId, 'win', !!room.isRanked);
            await processMatchRating(loser.userId, activePlayer.userId, 'loss', !!room.isRanked);

            const replayCode = `rep_${Date.now()}`;
            await Replay.create({
              gameId: replayCode,
              gameType: 'tic-tac-toe',
              player: new mongoose.Types.ObjectId(activePlayer.userId),
              opponent: new mongoose.Types.ObjectId(loser.userId),
              result: 'win',
              moves: room.movesTimeline || [],
              board: room.initialBoardCopy
            });
          } catch (e) {}
        }
      } else if (room.board.every((cell: any) => cell !== null)) {
        room.status = 'gameover';
        room.winnerUserId = null;
        room.chat.push({
          username: 'System',
          nameColor: '#f59e0b',
          text: `Game over! It is a DRAW!`,
          timestamp: new Date()
        });
      } else {
        // Toggle Turn
        room.turnIndex = (room.turnIndex + 1) % 2;

        // Auto move if the next turn belongs to AI bot
        const nextPlayer = room.players[room.turnIndex];
        if (nextPlayer.isAI) {
          setTimeout(() => {
            const emptyCells = [];
            for (let i = 0; i < 9; i++) {
              if (room.board[i] === null) emptyCells.push(i);
            }
            if (emptyCells.length > 0) {
              const aiMove = emptyCells[Math.floor(Math.random() * emptyCells.length)];
              const aiMarker = room.turnIndex === 0 ? 'X' : 'O';
              room.board[aiMove] = aiMarker;

              let aiWon = false;
              for (const line of lines) {
                const [a, b, c] = line;
                if (room.board[a] && room.board[a] === room.board[b] && room.board[a] === room.board[c]) {
                  aiWon = true;
                  break;
                }
              }

              if (aiWon) {
                room.status = 'gameover';
                room.winnerUserId = nextPlayer.userId;
                room.chat.push({
                  username: 'System',
                  nameColor: '#ef4444',
                  text: `💥 Game over! AI bot won the match.`,
                  timestamp: new Date()
                });
              } else if (room.board.every((cell: any) => cell !== null)) {
                room.status = 'gameover';
                room.winnerUserId = null;
                room.chat.push({
                  username: 'System',
                  nameColor: '#f59e0b',
                  text: `Game completed in a DRAW!`,
                  timestamp: new Date()
                });
              } else {
                room.turnIndex = (room.turnIndex + 1) % 2;
              }
              broadcastRoomUpdate(roomCode);
            }
          }, 1000);
        }
      }

      broadcastRoomUpdate(roomCode);
    });

    socket.on('register_user', async ({ userId }) => {
      try {
        const user = await User.findById(userId);
        if (!user) return;

        user.status = 'online';
        user.lastSeen = new Date();
        await user.save();

        connectedUsers[userId] = {
          socketId: socket.id,
          userId,
          username: user.username
        };
        (socket as any).userId = userId;

        io.emit('user_status_changed', { userId, status: 'online' });
      } catch (err) {}
    });

    socket.on('leave_room', handleLeaveRoom);
    socket.on('disconnect', async () => {
      handleLeaveRoom();

      const userId = (socket as any).userId;
      if (userId && connectedUsers[userId]) {
        delete connectedUsers[userId];
        try {
          const user = await User.findById(userId);
          if (user) {
            user.status = 'offline';
            user.lastSeen = new Date();
            await user.save();
          }
        } catch (err) {}
        io.emit('user_status_changed', { userId, status: 'offline' });
      }
    });
  });
};
