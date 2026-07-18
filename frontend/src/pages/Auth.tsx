import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Mail, Lock, User, LogIn, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';

export const Auth: React.FC = () => {
  const { login, register, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Sync tab with query params
  useEffect(() => {
    if (searchParams.get('register') === 'true') {
      setIsRegister(true);
    } else {
      setIsRegister(false);
    }
  }, [searchParams]);

  // Redirect if already logged in
  useEffect(() => {
    if (user) {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    if (isRegister) {
      if (username.length < 3) {
        toast.error('Username must be at least 3 characters.');
        setLoading(false);
        return;
      }
      if (password.length < 6) {
        toast.error('Password must be at least 6 characters.');
        setLoading(false);
        return;
      }
      const success = await register(username, email, password);
      if (success) navigate('/dashboard');
    } else {
      const success = await login(email || username, password); // Accept username or email
      if (success) navigate('/dashboard');
    }

    setLoading(false);
  };

  return (
    <div className="matrix-bg min-h-screen flex items-center justify-center p-6 relative">
      <Link to="/" className="absolute top-6 left-6 flex items-center gap-2 group">
        <div className="w-8 h-8 rounded bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center font-black text-slate-950 text-base shadow-[0_0_10px_rgba(6,182,212,0.4)]">
          💣
        </div>
        <span className="font-extrabold text-lg tracking-wider text-cyan-400">BOMBVERSE</span>
      </Link>

      <div className="w-full max-w-[420px] glass-panel-heavy rounded-2xl overflow-hidden shadow-2xl p-8 flex flex-col gap-6">
        <div className="flex flex-col gap-2 text-center">
          <h2 className="text-3xl font-black tracking-wider bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">
            {isRegister ? 'JOIN BATTLE' : 'LOGIN GATEWAY'}
          </h2>
          <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">
            {isRegister ? 'Create your game profile' : 'Enter security credentials'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {isRegister && (
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                placeholder="Username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
                className="w-full pl-11 pr-4 py-3 rounded-lg glass-input text-sm"
              />
            </div>
          )}

          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder={isRegister ? 'Email Address' : 'Email or Username'}
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              className="w-full pl-11 pr-4 py-3 rounded-lg glass-input text-sm"
            />
          </div>

          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              className="w-full pl-11 pr-4 py-3 rounded-lg glass-input text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-black text-sm flex items-center justify-center gap-2 hover:from-cyan-400 hover:to-blue-500 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {loading ? (
              <span className="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></span>
            ) : isRegister ? (
              <>
                <UserPlus className="w-4 h-4" /> Create Profile
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" /> Sign In
              </>
            )}
          </button>
        </form>

        <div className="text-center text-xs text-slate-400 flex flex-col gap-2">
          <span>
            {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              onClick={() => setIsRegister(!isRegister)}
              className="text-cyan-400 font-bold hover:underline"
            >
              {isRegister ? 'Login here' : 'Sign up here'}
            </button>
          </span>
        </div>
      </div>
    </div>
  );
};
export default Auth;
