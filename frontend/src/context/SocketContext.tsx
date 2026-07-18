import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import toast from 'react-hot-toast';

interface SocketRoomState {
  roomCode: string;
  mode: 'easy' | 'medium' | 'hard' | 'extreme';
  status: 'waiting' | 'playing' | 'gameover';
  players: {
    userId: string;
    username: string;
    avatar: string;
    score: number;
    nameColor: string;
    isReadyForRematch: boolean;
    online: boolean;
  }[];
  spectators: {
    socketId: string;
    userId: string;
    username: string;
    avatar: string;
  }[];
  board: {
    revealed: boolean;
    adjacentBombs: number;
    isBomb: boolean;
  }[][];
  rows: number;
  cols: number;
  bombsCount: number;
  safeTilesRemaining: number;
  activeTurnUserId: string | null;
  winnerUserId: string | null;
  chat: { username: string; nameColor: string; text: string; timestamp: string }[];
}

interface SocketContextType {
  socket: Socket | null;
  roomState: SocketRoomState | null;
  createRoom: (mode: string) => void;
  joinRoom: (roomCode: string, asSpectator: boolean) => void;
  revealTile: (row: number, col: number) => void;
  sendChat: (text: string) => void;
  requestRematch: () => void;
  leaveRoom: () => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [roomState, setRoomState] = useState<SocketRoomState | null>(null);

  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setRoomState(null);
      }
      return;
    }

    // Connect to Backend Socket.io
    const newSocket = io(import.meta.env.VITE_WS_URL || '/');
    setSocket(newSocket);

    // General listener callbacks
    newSocket.on('room_state', (state: SocketRoomState) => {
      setRoomState(state);
    });

    newSocket.on('error_message', (error: string) => {
      toast.error(error);
    });

    return () => {
      newSocket.disconnect();
    };
  }, [user]);

  const createRoom = (mode: string) => {
    if (!socket || !user) return;
    socket.emit('create_room', { userId: user.id, mode });
  };

  const joinRoom = (roomCode: string, asSpectator: boolean) => {
    if (!socket || !user) return;
    socket.emit('join_room', { userId: user.id, roomCode, asSpectator });
  };

  const revealTile = (row: number, col: number) => {
    if (!socket) return;
    socket.emit('reveal_tile', { row, col });
  };

  const sendChat = (text: string) => {
    if (!socket) return;
    socket.emit('send_chat', { text });
  };

  const requestRematch = () => {
    if (!socket) return;
    socket.emit('request_rematch');
  };

  const leaveRoom = () => {
    if (!socket) return;
    socket.emit('leave_room');
    setRoomState(null);
  };

  return (
    <SocketContext.Provider value={{ socket, roomState, createRoom, joinRoom, revealTile, sendChat, requestRematch, leaveRoom }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useGameSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useGameSocket must be used within a SocketProvider');
  }
  return context;
};
