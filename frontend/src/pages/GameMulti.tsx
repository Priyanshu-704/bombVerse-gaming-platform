import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useGameSocket } from '../context/SocketContext';
import { ArrowLeft, Send, MessageSquare, Shield, Users, User, Clock, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { audioEngine } from '../utils/audio';

export const GameMulti: React.FC = () => {
  const { user } = useAuth();
  const { roomState, revealTile, sendChat, requestRematch, leaveRoom } = useGameSocket();
  const navigate = useNavigate();

  const [message, setMessage] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Leave room if no room state found (like on page refresh/direct hit)
  useEffect(() => {
    if (!roomState) {
      toast.error('Disconnected from lobby.');
      navigate('/dashboard');
    }
  }, [roomState, navigate]);

  // Audio cues on turn and results
  useEffect(() => {
    if (!roomState || !user) return;

    if (roomState.status === 'playing') {
      if (roomState.activeTurnUserId === user.id) {
        toast('Your Turn!', { icon: '🎯', duration: 1500 });
        audioEngine.playTick();
      }
    } else if (roomState.status === 'gameover') {
      if (roomState.winnerUserId === user.id) {
        audioEngine.playVictory();
      } else if (roomState.winnerUserId) {
        audioEngine.playExplosion();
      }
    }
  }, [roomState?.activeTurnUserId, roomState?.status]);

  // Auto scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [roomState?.chat]);

  if (!roomState || !user) return null;

  // Identify players
  const player = roomState.players.find(p => p.userId === user.id);
  const isPlayer = !!player;
  const opponent = roomState.players.find(p => p.userId !== user.id);
  
  const isMyTurn = roomState.status === 'playing' && roomState.activeTurnUserId === user.id;

  const handleCellClick = (r: number, c: number) => {
    if (roomState.status !== 'playing') return;
    if (!isPlayer) {
      toast.error('Spectators cannot click tiles!');
      return;
    }
    if (!isMyTurn) {
      toast.error("It's not your turn!");
      return;
    }

    revealTile(r, c);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    sendChat(message.trim());
    setMessage('');
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(roomState.roomCode);
    toast.success('Lobby code copied to clipboard!');
  };

  const handleLeave = () => {
    leaveRoom();
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col pb-8 relative overflow-hidden">
      
      {/* Top navbar header */}
      <header className="w-full border-b border-slate-900 bg-slate-950/80 backdrop-blur px-6 py-4 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <button 
            onClick={handleLeave} 
            className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Leave Room
          </button>

          <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-indigo-500">
            Multiplayer Room: {roomState.roomCode}
          </span>

          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Live Arena</span>
          </div>
        </div>
      </header>

      {/* Waiting Lobby State */}
      {roomState.status === 'waiting' && (
        <main className="flex-grow max-w-xl mx-auto px-6 flex flex-col items-center justify-center gap-8 mt-12">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center text-2xl animate-bounce">
            💣
          </div>

          <div className="text-center flex flex-col gap-2">
            <h2 className="text-3xl font-black tracking-wider">WAITING FOR OPPONENT</h2>
            <p className="text-slate-400 text-sm max-w-sm mx-auto">
              Share the lobby code below with a friend. Once they join, the duel will start automatically.
            </p>
          </div>

          <div className="flex flex-col gap-2 items-center w-full">
            <span className="text-xs text-slate-500 font-black uppercase tracking-wider">Invite Code</span>
            <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 p-4 rounded-xl w-full justify-between">
              <span className="font-mono text-2xl font-black text-cyan-400 tracking-widest pl-4">{roomState.roomCode}</span>
              <button 
                onClick={handleCopyCode}
                className="px-4 py-2 bg-cyan-500 text-slate-950 font-black text-xs rounded-lg hover:bg-cyan-400 active:scale-95 transition-all"
              >
                Copy
              </button>
            </div>
          </div>

          {/* List of currently joined participants */}
          <div className="w-full border-t border-slate-900 pt-6 mt-2 flex flex-col gap-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-black uppercase tracking-wider">
              <Users className="w-4 h-4" /> Lobby Members ({roomState.players.length})
            </div>
            {roomState.players.map((p) => (
              <div key={p.userId} className="flex items-center gap-3 bg-slate-900/40 border border-slate-850 p-2.5 rounded-lg w-full text-left">
                <img src={p.avatar} alt={p.username} className="w-8 h-8 rounded bg-slate-850" />
                <div>
                  <h4 className="font-bold text-sm" style={{ color: p.nameColor }}>{p.username}</h4>
                  <p className="text-[10px] text-slate-500 uppercase font-black tracking-wider">Player 1 (Host)</p>
                </div>
              </div>
            ))}
          </div>
        </main>
      )}

      {/* Playing & Gameover grid setup */}
      {roomState.status !== 'waiting' && (
        <main className="flex-grow max-w-7xl w-full mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 mt-6">
          
          {/* Left panel: Players status & Chat (5 Columns) */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            
            {/* Duel Scoreboard */}
            <div className="glass-panel p-5 rounded-2xl flex flex-col gap-4">
              <h3 className="font-extrabold text-base border-b border-slate-800 pb-2">Match Duelists</h3>
              
              <div className="flex flex-col gap-3">
                {roomState.players.map((p, idx) => {
                  const isActive = roomState.status === 'playing' && roomState.activeTurnUserId === p.userId;
                  return (
                    <div 
                      key={p.userId} 
                      className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                        isActive 
                          ? 'bg-cyan-500/10 border-cyan-500/40 shadow-[0_0_15px_rgba(6,182,212,0.15)] scale-[1.02]' 
                          : 'bg-slate-900/60 border-slate-850'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <img src={p.avatar} alt={p.username} className="w-10 h-10 rounded-md bg-slate-850 border border-slate-800" />
                        <div className="text-left">
                          <span className="font-black text-sm block" style={{ color: p.nameColor }}>
                            {p.username}
                          </span>
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                            {idx === 0 ? 'P1' : 'P2'} {isActive && '• ACTIVE TURN'}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="font-mono font-black text-xl text-emerald-400">{p.score}</span>
                        <span className="text-[9px] block uppercase font-bold text-slate-500">Pts</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Chatbox Container */}
            <div className="glass-panel p-5 rounded-2xl flex-grow flex flex-col gap-4 h-[380px]">
              <h3 className="font-extrabold text-base flex items-center gap-1.5 border-b border-slate-800 pb-2">
                <MessageSquare className="w-4 h-4 text-cyan-400" /> Room Chat
              </h3>

              <div className="flex-grow overflow-y-auto pr-1 flex flex-col gap-2.5 max-h-[220px]">
                {roomState.chat.map((msg, index) => (
                  <div key={index} className="text-xs text-left leading-relaxed">
                    <span className="font-black font-mono mr-1" style={{ color: msg.nameColor }}>
                      {msg.username}:
                    </span>
                    <span className="text-slate-300 font-semibold">{msg.text}</span>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={handleSendChat} className="flex gap-2 border-t border-slate-800 pt-3 mt-auto">
                <input
                  type="text"
                  placeholder="Enter message..."
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  className="flex-grow px-3 py-2 rounded-lg glass-input text-xs"
                />
                <button
                  type="submit"
                  className="p-2 bg-cyan-500 text-slate-950 font-black rounded-lg hover:bg-cyan-400 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>

          {/* Right panel: Active Game Grid Arena (8 Columns) */}
          <div className="lg:col-span-8 flex flex-col items-center justify-center gap-6">
            
            {/* Status alerts */}
            {roomState.status === 'playing' && (
              <div className="w-full max-w-[480px] glass-panel px-4 py-2.5 rounded-xl flex items-center justify-between border border-cyan-500/20">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-cyan-400 animate-pulse" />
                  <span className="text-xs font-bold text-slate-400">
                    {isMyTurn ? 'YOUR TURN! Make your move.' : "OPPONENT'S TURN. Stand by."}
                  </span>
                </div>
                <span className="text-xs font-bold text-yellow-500 uppercase tracking-widest">
                  Safe Remaining: {roomState.safeTilesRemaining}
                </span>
              </div>
            )}

            {/* Multiplayer Board Grid */}
            <div className="glass-panel-heavy p-6 rounded-2xl flex items-center justify-center shadow-2xl relative">
              <div 
                className="grid gap-2"
                style={{
                  gridTemplateColumns: `repeat(${roomState.rows}, minmax(0, 1fr))`,
                  width: roomState.rows > 10 ? 'min(90vw, 550px)' : 'min(90vw, 420px)',
                  aspectRatio: '1 / 1'
                }}
              >
                {roomState.board.map((row, rIdx) =>
                  row.map((cell, cIdx) => (
                    <button
                      key={`${rIdx}-${cIdx}`}
                      onClick={() => handleCellClick(rIdx, cIdx)}
                      disabled={!isMyTurn || cell.revealed}
                      className={`w-full h-full rounded-lg border text-sm font-black flex items-center justify-center transition-all duration-300 relative select-none ${
                        cell.revealed
                          ? cell.isBomb
                            ? 'bg-red-500/20 border-red-500 text-red-500 scale-95 shadow-[0_0_15px_rgba(239,68,68,0.4)]'
                            : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 scale-95'
                          : isMyTurn
                          ? 'bg-slate-900 border-slate-700 hover:border-cyan-500 hover:scale-105 active:scale-95 cursor-pointer'
                          : 'bg-slate-900 border-slate-800 opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <AnimatePresence>
                        {!cell.revealed ? (
                          <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="w-full h-full absolute inset-0 bg-slate-900 border border-slate-800 flex items-center justify-center"
                          >
                            <span className="text-xs text-slate-600">?</span>
                          </motion.div>
                        ) : (
                          <motion.span
                            initial={{ scale: 0, rotate: -45 }}
                            animate={{ scale: 1, rotate: 0 }}
                          >
                            {cell.isBomb ? '💥' : cell.adjacentBombs > 0 ? cell.adjacentBombs : '💎'}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Spectators and spectators listing */}
            {roomState.spectators.length > 0 && (
              <div className="flex items-center gap-2 bg-slate-900/40 px-4 py-2 border border-slate-850 rounded-lg text-xs text-slate-400">
                <Users className="w-3.5 h-3.5" />
                <span className="font-bold">Spectating:</span>
                {roomState.spectators.map(s => s.username).join(', ')}
              </div>
            )}

          </div>
        </main>
      )}

      {/* Gameover results dialog */}
      <AnimatePresence>
        {roomState.status === 'gameover' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur flex items-center justify-center z-50 p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-[400px] glass-panel-heavy p-8 rounded-2xl flex flex-col items-center gap-6 shadow-2xl"
            >
              <div className="w-16 h-16 rounded-full flex items-center justify-center text-3xl">
                {roomState.winnerUserId === user.id ? '🏆' : '💀'}
              </div>

              <div className="text-center flex flex-col gap-1">
                <h2 className="text-3xl font-black tracking-wide">
                  {roomState.winnerUserId === user.id ? 'VICTORY' : roomState.winnerUserId ? 'DEFEAT' : 'DRAW MATCH'}
                </h2>
                <p className="text-slate-400 text-xs font-semibold uppercase tracking-widest mt-1">
                  {roomState.winnerUserId === user.id 
                    ? 'You dominated the grid battle!' 
                    : roomState.winnerUserId 
                    ? 'The board exploded and opponent claimed victory' 
                    : 'All safe tiles cleared with equal scoring details'}
                </p>
              </div>

              {/* Rematch trigger button */}
              {isPlayer && (
                <div className="w-full flex flex-col gap-3">
                  <button
                    disabled={player?.isReadyForRematch}
                    onClick={requestRematch}
                    className={`w-full py-3 rounded-lg font-black text-sm transition-all ${
                      player?.isReadyForRematch
                        ? 'bg-slate-800 border border-slate-700 text-slate-500 cursor-not-allowed'
                        : 'bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 hover:scale-[1.02] active:scale-[0.98]'
                    }`}
                  >
                    {player?.isReadyForRematch ? 'Rematch Requested... (Waiting)' : 'Request Rematch'}
                  </button>
                </div>
              )}

              {/* Action buttons */}
              <div className="flex gap-4 w-full border-t border-slate-850 pt-4 mt-2">
                <button
                  onClick={handleLeave}
                  className="flex-grow btn-secondary py-2.5 font-bold text-xs"
                >
                  Return to Lobby
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
export default GameMulti;
