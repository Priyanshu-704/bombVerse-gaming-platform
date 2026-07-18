import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  avatar: string;
  coins: number;
  xp: number;
  level: number;
  wins: number;
  losses: number;
  totalGames: number;
  currentStreak: number;
  highestStreak: number;
  unlockedSkins: string[];
  unlockedThemes: string[];
  unlockedAvatars: string[];
  unlockedBorders: string[];
  activeSkin: string;
  activeTheme: string;
  activeAvatar: string;
  activeBorder: string;
  activeNameColor: string;
  lastDailyReward?: string;
  lastLuckySpin?: string;
  role: 'user' | 'admin';
  bio?: string;
  country?: string;
  favoriteGame?: string;
  rankTitle?: string;
}

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  loading: boolean;
  login: (emailOrUsername: string, password: string) => Promise<boolean>;
  register: (username: string, email: string, password: string) => Promise<boolean>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  updateUserStats: (newStats: Partial<UserProfile>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Set default backend base URL
axios.defaults.baseURL = import.meta.env.VITE_API_URL || '';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('bombverse_token'));
  const [loading, setLoading] = useState<boolean>(true);

  // Sync authorization header on startup
  useEffect(() => {
    const initAuth = async () => {
      if (token) {
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        try {
          const res = await axios.get('/api/auth/profile', { timeout: 5000 });
          setUser(res.data.user);
        } catch (err) {
          console.error('Session expired or server unreachable');
          localStorage.removeItem('bombverse_token');
          setToken(null);
          setUser(null);
        }
      }
      setLoading(false);
    };
    initAuth();
  }, [token]);

  const login = async (emailOrUsername: string, password: string): Promise<boolean> => {
    try {
      const res = await axios.post('/api/auth/login', { emailOrUsername, password });
      const newToken = res.data.token;
      
      localStorage.setItem('bombverse_token', newToken);
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
      
      setToken(newToken);
      setUser(res.data.user);
      toast.success(`Welcome back, ${res.data.user.username}!`);
      return true;
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Login failed. Please verify credentials.');
      return false;
    }
  };

  const register = async (username: string, email: string, password: string): Promise<boolean> => {
    try {
      const res = await axios.post('/api/auth/register', { username, email, password });
      const newToken = res.data.token;

      localStorage.setItem('bombverse_token', newToken);
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;

      setToken(newToken);
      setUser(res.data.user);
      toast.success(`Registration successful! Welcome ${username}!`);
      return true;
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Registration failed.');
      return false;
    }
  };

  const logout = () => {
    axios.post('/api/auth/logout').catch(() => {}); // fire and forget logout
    localStorage.removeItem('bombverse_token');
    delete axios.defaults.headers.common['Authorization'];
    setToken(null);
    setUser(null);
    toast.success('Logged out successfully.');
  };

  const refreshProfile = async () => {
    if (!token) return;
    try {
      const res = await axios.get('/api/auth/profile');
      setUser(res.data.user);
    } catch (err) {
      console.error('Failed to refresh profile status');
    }
  };

  const updateUserStats = (newStats: Partial<UserProfile>) => {
    setUser(prev => {
      if (!prev) return null;
      return { ...prev, ...newStats };
    });
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, refreshProfile, updateUserStats }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
