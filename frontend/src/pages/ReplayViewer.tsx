import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Play, Pause, FastForward, SkipBack, SkipForward } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { audioEngine } from '../utils/audio';

interface Move {
  actionType: 'click' | 'flag';
  row: number;
  col: number;
  timestamp: number;
  turnIndex: number;
}

interface ReplayData {
  gameId: string;
  gameType: string;
  player: { username: string; avatar: string; activeNameColor: string };
  opponent?: { username: string; avatar: string; activeNameColor: string };
  result: 'win' | 'loss' | 'draw';
  moves: Move[];
  board: { isBomb: boolean; revealed: boolean; adjacentBombs: number }[][];
  completedAt: string;
}

export const ReplayViewer: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [replay, setReplay] = useState<ReplayData | null>(null);
  const [loading, setLoading] = useState(true);

  // Playback timeline controller states
  const [currentFrame, setCurrentFrame] = useState(-1); // -1 = initial state
  const [playing, setPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 2 | 4>(1);
  const playbackIntervalId = useRef<any>(null);

  const loadReplayData = async () => {
    try {
      const res = await axios.get(`/api/replays/${id}`);
      setReplay(res.data);
    } catch (err) {
      toast.error('Failed to load replay timeline.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReplayData();
  }, [id]);

  // Handle automatic frame tick playback loops
  useEffect(() => {
    if (playing && replay) {
      const delay = 1500 / playbackSpeed;
      playbackIntervalId.current = setInterval(() => {
        setCurrentFrame((prev) => {
          if (prev >= replay.moves.length - 1) {
            setPlaying(false);
            if (playbackIntervalId.current) clearInterval(playbackIntervalId.current);
            return prev;
          }
          return prev + 1;
        });
      }, delay);
    } else {
      if (playbackIntervalId.current) clearInterval(playbackIntervalId.current);
    }

    return () => {
      if (playbackIntervalId.current) clearInterval(playbackIntervalId.current);
    };
  }, [playing, playbackSpeed, replay]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!replay) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-center gap-4">
        <h2 className="font-black text-lg text-slate-400">Replay timeline log not found.</h2>
        <button onClick={() => navigate('/dashboard')} className="btn-primary px-6 py-2 text-xs">Return to Lobby</button>
      </div>
    );
  }

  // Calculate board state at the current frame index
  const getBoardAtCurrentFrame = () => {
    // Clone initial board
    const tempBoard = JSON.parse(JSON.stringify(replay.board));
    
    // Apply moves up to current frame index
    for (let i = 0; i <= currentFrame; i++) {
      const move = replay.moves[i];
      if (move && tempBoard[move.row] && tempBoard[move.row][move.col]) {
        tempBoard[move.row][move.col].revealed = true;
      }
    }
    return tempBoard;
  };

  const activeBoard = getBoardAtCurrentFrame();
  const activeMove = currentFrame >= 0 ? replay.moves[currentFrame] : null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col pb-12 matrix-bg">
      {/* Header */}
      <header className="w-full border-b border-slate-900 bg-slate-950/80 backdrop-blur px-6 py-4 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <button 
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Cancel Replay
          </button>

          <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-cyan-400">
            📡 Match Replay Simulator
          </span>

          <div className="w-4" />
        </div>
      </header>

      {/* Main Arena */}
      <main className="max-w-5xl w-full mx-auto px-6 flex flex-col items-center justify-center gap-6 mt-8">
        
        {/* Match Header players Info */}
        <div className="glass-panel p-4 rounded-xl w-full max-w-[480px] flex items-center justify-between">
          <div className="flex items-center gap-2 text-left">
            <span className="text-xs text-slate-500 uppercase font-black">Player 1</span>
            <h4 className="font-black text-sm text-slate-200" style={{ color: replay.player.activeNameColor }}>
              {replay.player.username}
            </h4>
          </div>

          <span className="font-black text-xs text-slate-600">VS</span>

          <div className="flex items-center gap-2 text-right">
            <h4 className="font-black text-sm text-slate-200" style={{ color: replay.opponent?.activeNameColor }}>
              {replay.opponent?.username || 'AI Opponent'}
            </h4>
            <span className="text-xs text-slate-500 uppercase font-black">Player 2</span>
          </div>
        </div>

        {/* Board Arena container */}
        <div className="glass-panel-heavy p-6 rounded-2xl flex items-center justify-center shadow-2xl relative border border-slate-900">
          <div 
            className="grid gap-2"
            style={{
              gridTemplateColumns: `repeat(${replay.board.length}, minmax(0, 1fr))`,
              width: replay.board.length > 10 ? 'min(90vw, 480px)' : 'min(90vw, 380px)',
              aspectRatio: '1 / 1'
            }}
          >
            {activeBoard.map((row: any[], rIdx: number) =>
              row.map((cell: any, cIdx: number) => (
                <div
                  key={`${rIdx}-${cIdx}`}
                  className={`w-full h-full rounded-lg border text-sm font-black flex items-center justify-center transition-all duration-300 relative overflow-hidden select-none ${
                    cell.revealed
                      ? cell.isBomb
                        ? 'bg-red-500/20 border-red-500 text-red-500 scale-95 shadow-[0_0_15px_rgba(239,68,68,0.3)]'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 scale-95'
                      : 'bg-slate-900 border-slate-850 text-slate-700'
                  }`}
                >
                  {cell.revealed ? (
                    <span>{cell.isBomb ? '💥' : cell.adjacentBombs > 0 ? cell.adjacentBombs : '💎'}</span>
                  ) : (
                    <span>?</span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Replay controller dashboard panel */}
        <div className="w-full max-w-[480px] glass-panel p-5 rounded-2xl flex flex-col gap-4 border-slate-900">
          {/* timeline progress bar */}
          <div className="flex flex-col gap-1 text-xs">
            <div className="flex justify-between items-center text-slate-500 font-bold">
              <span>Frame timeline: {currentFrame + 1}/{replay.moves.length}</span>
              <span>
                {activeMove ? `Move by Player ${activeMove.turnIndex === 0 ? '1' : '2'} (${activeMove.row}, ${activeMove.col})` : 'Initial board state'}
              </span>
            </div>
            <input
              type="range"
              min="-1"
              max={replay.moves.length - 1}
              value={currentFrame}
              onChange={(e) => {
                audioEngine.playClick();
                setCurrentFrame(parseInt(e.target.value));
              }}
              className="w-full accent-cyan-500 cursor-pointer mt-1"
            />
          </div>

          {/* Buttons controls */}
          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              <button
                onClick={() => {
                  audioEngine.playClick();
                  setCurrentFrame(-1);
                  setPlaying(false);
                }}
                className="p-2 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
                title="Restart"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  audioEngine.playClick();
                  setCurrentFrame(prev => Math.max(-1, prev - 1));
                  setPlaying(false);
                }}
                className="p-2 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
                title="Back Frame"
              >
                <SkipBack className="w-4 h-4 rotate-180" />
              </button>
            </div>

            {/* Play/Pause center toggle */}
            <button
              onClick={() => {
                audioEngine.playClick();
                setPlaying(!playing);
              }}
              className="p-3.5 rounded-full bg-cyan-500 text-slate-950 font-black shadow-[0_0_12px_rgba(6,182,212,0.3)] hover:scale-105 transition-all"
            >
              {playing ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
            </button>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  audioEngine.playClick();
                  setCurrentFrame(prev => Math.min(replay.moves.length - 1, prev + 1));
                  setPlaying(false);
                }}
                className="p-2 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
                title="Forward Frame"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              {/* Speed selector */}
              <button
                onClick={() => {
                  audioEngine.playClick();
                  setPlaybackSpeed((prev) => (prev === 1 ? 2 : prev === 2 ? 4 : 1));
                }}
                className="px-3 rounded bg-slate-900 border border-slate-800 text-[10px] font-black text-slate-400 hover:text-white uppercase flex items-center gap-1"
                title="Speed"
              >
                <FastForward className="w-3 h-3" /> {playbackSpeed}x
              </button>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
};
export default ReplayViewer;
