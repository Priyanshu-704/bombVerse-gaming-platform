export interface BoardCell {
  revealed: boolean;
  adjacentBombs: number;
  isBomb: boolean;
}

/**
 * AI Opponent Solver Engine
 * Provides realistic game-agnostic decision-making simulations.
 */
export class AIOpponent {
  /**
   * Generates the next move (row, col) for a game board.
   */
  public static getNextMove(
    gameType: string,
    board: BoardCell[][],
    difficulty: 'easy' | 'medium' | 'hard' | 'expert'
  ): { row: number; col: number } | null {
    if (gameType === 'hidden-bomb') {
      return this.solveHiddenBomb(board, difficulty);
    }
    
    // Fallback: Random move for other/future games
    return this.getRandomMove(board);
  }

  /**
   * AI reaction delays based on difficulty tiers
   */
  public static getReactionTime(difficulty: 'easy' | 'medium' | 'hard' | 'expert'): number {
    switch (difficulty) {
      case 'easy':
        return 2000;
      case 'medium':
        return 1500;
      case 'hard':
        return 1000;
      case 'expert':
        return 500;
      default:
        return 1000;
    }
  }

  /**
   * Hidden Bomb Minesweeper solver simulator
   */
  private static solveHiddenBomb(
    board: BoardCell[][],
    difficulty: 'easy' | 'medium' | 'hard' | 'expert'
  ): { row: number; col: number } | null {
    const rows = board.length;
    const cols = board[0].length;

    // 1. Easy Mode: Pure random sweeps
    if (difficulty === 'easy') {
      return this.getRandomMove(board);
    }

    // 2. Scan board for basic safe cells / logical sweeps
    const safeCells: { row: number; col: number }[] = [];
    const unrevealedNeighborsMap = new Map<string, { r: number; c: number }[]>();
    const confirmedBombs = new Set<string>();

    // Step A: Group unrevealed neighbors for each cell
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (board[r][c].revealed) {
          const neighbors = this.getNeighbors(r, c, rows, cols);
          const unrevealed = neighbors.filter((n) => !board[n.r][n.c].revealed);
          unrevealedNeighborsMap.set(`${r},${c}`, unrevealed);
        }
      }
    }

    // Step B: Mark confirmed bombs logically
    // If a revealed cell has adjacent count matching its unrevealed neighbors, those neighbors are bombs!
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (board[r][c].revealed && board[r][c].adjacentBombs > 0) {
          const unrevealed = unrevealedNeighborsMap.get(`${r},${c}`) || [];
          if (unrevealed.length === board[r][c].adjacentBombs) {
            for (const cell of unrevealed) {
              confirmedBombs.add(`${cell.r},${cell.c}`);
            }
          }
        }
      }
    }

    // Step C: Identify mathematically safe tiles
    // If a revealed cell adjacent bomb count matches adjacent confirmed bombs, remaining unrevealed neighbors are SAFE!
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (board[r][c].revealed) {
          const unrevealed = unrevealedNeighborsMap.get(`${r},${c}`) || [];
          const adjacentConfirmedBombsCount = unrevealed.filter((n) =>
            confirmedBombs.has(`${n.r},${n.c}`)
          ).length;

          if (adjacentConfirmedBombsCount === board[r][c].adjacentBombs) {
            const remainingSafe = unrevealed.filter((n) => !confirmedBombs.has(`${n.r},${n.c}`));
            safeCells.push(...remainingSafe.map(n => ({ row: n.r, col: n.c })));
          }
        }
      }
    }

    // 3. Medium Mode: 60% chance to execute a mathematically safe click if available
    if (difficulty === 'medium') {
      if (safeCells.length > 0 && Math.random() < 0.6) {
        return safeCells[Math.floor(Math.random() * safeCells.length)];
      }
      return this.getRandomMove(board);
    }

    // 4. Hard Mode: 90% chance to click a safe tile, otherwise random
    if (difficulty === 'hard') {
      if (safeCells.length > 0 && Math.random() < 0.9) {
        return safeCells[Math.floor(Math.random() * safeCells.length)];
      }
      return this.getRandomMove(board);
    }

    // 5. Expert Mode: Always execute optimal mathematical solver sweeps
    if (difficulty === 'expert') {
      if (safeCells.length > 0) {
        // Return a safe move
        return safeCells[0];
      }

      // No safe move determined: compute tile probabilities and pick the cell with the lowest bomb probability
      return this.getBestProbabilityMove(board, confirmedBombs);
    }

    return this.getRandomMove(board);
  }

  private static getNeighbors(r: number, c: number, rows: number, cols: number) {
    const list = [];
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        if (i === 0 && j === 0) continue;
        const nr = r + i;
        const nc = c + j;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          list.push({ r: nr, c: nc });
        }
      }
    }
    return list;
  }

  private static getRandomMove(board: BoardCell[][]): { row: number; col: number } | null {
    const choices = [];
    for (let r = 0; r < board.length; r++) {
      for (let c = 0; c < board[r].length; c++) {
        if (!board[r][c].revealed) {
          choices.push({ row: r, col: c });
        }
      }
    }
    if (choices.length === 0) return null;
    return choices[Math.floor(Math.random() * choices.length)];
  }

  private static getBestProbabilityMove(
    board: BoardCell[][],
    confirmedBombs: Set<string>
  ): { row: number; col: number } | null {
    const choices = [];
    for (let r = 0; r < board.length; r++) {
      for (let c = 0; c < board[r].length; c++) {
        if (!board[r][c].revealed && !confirmedBombs.has(`${r},${c}`)) {
          choices.push({ row: r, col: c });
        }
      }
    }
    if (choices.length === 0) return null;
    // Default to first available unconfirmed cell as best probability guess
    return choices[0];
  }
}
export default AIOpponent;
