import React, { useState, useEffect } from 'react';
import {
  Dumbbell,
  ShieldCheck,
  UserCog,
  UserCheck,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ArrowRight,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import type { UserRole } from '../types';

const ROLE_CARDS: {
  role: UserRole;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  demoEmail: string;
  demoPass: string;
}[] = [
  {
    role: 'HEAD_COACH',
    title: 'Head Coach Login',
    subtitle: 'Gym Owner & Admin Console',
    icon: <ShieldCheck className="w-5 h-5" />,
    demoEmail: 'owner@fittrack.com',
    demoPass: 'Admin@123',
  },
  {
    role: 'COACH',
    title: 'Coach Login',
    subtitle: 'Assigned Clients & Plans',
    icon: <UserCog className="w-5 h-5" />,
    demoEmail: 'arjun@fittrack.com',
    demoPass: 'Coach@123',
  },
  {
    role: 'CLIENT',
    title: 'Client Login',
    subtitle: 'Workouts, Diet & Tracking',
    icon: <UserCheck className="w-5 h-5" />,
    demoEmail: 'aisha@fittrack.com',
    demoPass: 'Client@123',
  },
];

export const LoginPage: React.FC = () => {
  const { login, refreshMe } = useAuth();
  const { notify } = useToast();
  const [selectedRole, setSelectedRole] = useState<UserRole>('HEAD_COACH');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Forgot password flow
  const [mode, setMode] = useState<'login' | 'forgot' | 'setup'>('login');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [demoCode, setDemoCode] = useState('');
  const [newPass, setNewPass] = useState('');
  const [resetStep, setResetStep] = useState<1 | 2>(1);

  // Initial setup check
  const [setupName, setSetupName] = useState('');
  const [setupPhone, setSetupPhone] = useState('');

  useEffect(() => {
    api<{ needsSetup: boolean }>('/auth/setup-status')
      .then((res) => {
        if (res.needsSetup) setMode('setup');
      })
      .catch(() => {});
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password, selectedRole);
      notify('Welcome back to FitTrack!', 'success');
    } catch (err: any) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api<{ message: string; demoResetCode?: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail }),
      });
      if (res.demoResetCode) setDemoCode(res.demoResetCode);
      setResetStep(2);
      notify(res.message, 'info');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail, code: resetCode, newPassword: newPass }),
      });
      notify('Password reset! Please sign in with your new password.', 'success');
      setMode('login');
      setResetStep(1);
      setDemoCode('');
      setEmail(resetEmail);
      setPassword('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOwnerSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api<{ token: string }>('/auth/setup-owner', {
        method: 'POST',
        body: JSON.stringify({ full_name: setupName, email, password, phone: setupPhone }),
      });
      localStorage.setItem('fittrack_session_token', res.token);
      await refreshMe();
      notify('Head Coach account created successfully!', 'success');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const activeMeta = ROLE_CARDS.find((r) => r.role === selectedRole)!;

  return (
    <div className="min-h-screen bg-obsidian-950 bg-grid-glow flex items-center justify-center p-4 lg:p-8">
      <div className="w-full max-w-5xl grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Brand Showcase */}
        <div className="lg:col-span-5 ft-card p-8 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-64 h-64 bg-neon-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="relative">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-12 h-12 rounded-2xl bg-neon-500 text-obsidian-950 flex items-center justify-center shadow-glow">
                <Dumbbell className="w-7 h-7 stroke-[2.5]" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold text-white tracking-tight">
                  FIT<span className="text-neon-400">TRACK</span>
                </h1>
                <p className="text-xs font-medium text-slate-400 tracking-wide uppercase">
                  Gym Management System
                </p>
              </div>
            </div>

            <h2 className="text-3xl font-extrabold text-white leading-tight">
              Train Smarter.
              <br />
              <span className="text-neon-400">Manage Seamlessly.</span>
            </h2>
            <p className="text-sm text-slate-400 mt-3 leading-relaxed">
              One centralized platform connecting Head Coaches, Subordinate Coaches, and Clients with real-time synced workouts, nutrition plans, assessments, and progress analytics.
            </p>

            <div className="mt-8 space-y-3">
              {[
                'Backend-verified RBAC for all 3 login portals',
                'Instant Head Coach → Coach → Client assignments',
                'Live synced workout builders & diet protocols',
                'Complete daily calories, steps & water tracking',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2.5 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-neon-400 shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative mt-8 pt-6 border-t border-obsidian-700/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Quick-Fill Demo Accounts (Testing)
            </p>
            <div className="grid grid-cols-3 gap-2">
              {ROLE_CARDS.map((card) => (
                <button
                  key={card.role}
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setSelectedRole(card.role);
                    setEmail(card.demoEmail);
                    setPassword(card.demoPass);
                    setError('');
                  }}
                  className="text-left px-2.5 py-2 rounded-xl bg-obsidian-900 border border-obsidian-700 hover:border-neon-500/50 transition-colors"
                >
                  <p className="text-[11px] font-bold text-neon-400 truncate">
                    {card.role === 'HEAD_COACH' ? 'Owner' : card.role === 'COACH' ? 'Coach' : 'Client'}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">{card.demoEmail.split('@')[0]}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Login / Reset / Setup Card */}
        <div className="lg:col-span-7 ft-card p-6 sm:p-8 flex flex-col justify-center">
          {mode === 'setup' ? (
            <form onSubmit={handleOwnerSetup} className="space-y-4">
              <div>
                <h2 className="text-2xl font-extrabold text-white">Initial Head Coach Setup</h2>
                <p className="text-sm text-slate-400 mt-1">
                  Create the primary gym owner administrator account.
                </p>
              </div>
              {error && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" /> {error}
                </div>
              )}
              <div>
                <label className="ft-label">Full Name</label>
                <input className="ft-input" value={setupName} onChange={(e) => setSetupName(e.target.value)} required />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="ft-label">Email Address</label>
                  <input type="email" className="ft-input" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div>
                  <label className="ft-label">Phone Number</label>
                  <input className="ft-input" value={setupPhone} onChange={(e) => setSetupPhone(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="ft-label">Password (min 8 characters)</label>
                <input type="password" className="ft-input" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
              </div>
              <button type="submit" disabled={submitting} className="ft-btn-primary w-full py-3">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Head Coach Account'}
              </button>
            </form>
          ) : mode === 'forgot' ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
                    <KeyRound className="w-6 h-6 text-neon-400" /> Reset Password
                  </h2>
                  <p className="text-sm text-slate-400 mt-1">
                    {resetStep === 1 ? 'Enter your registered email to receive a reset code.' : 'Enter your reset code and choose a new password.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setResetStep(1);
                  }}
                  className="text-xs font-semibold text-slate-400 hover:text-neon-400"
                >
                  Back to Login
                </button>
              </div>
              {error && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" /> {error}
                </div>
              )}
              {resetStep === 1 ? (
                <form onSubmit={handleRequestReset} className="space-y-4">
                  <div>
                    <label className="ft-label">Email Address</label>
                    <input
                      type="email"
                      className="ft-input"
                      placeholder="you@fittrack.com"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      required
                    />
                  </div>
                  <button type="submit" disabled={submitting} className="ft-btn-primary w-full py-3">
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Generate Reset Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleConfirmReset} className="space-y-4">
                  {demoCode && (
                    <div className="p-3 rounded-xl bg-neon-500/10 border border-neon-500/30 text-xs text-neon-300">
                      Local Demo Reset Code: <strong className="font-mono text-sm text-white ml-1">{demoCode}</strong>
                    </div>
                  )}
                  <div>
                    <label className="ft-label">Reset Code</label>
                    <input className="ft-input font-mono uppercase" value={resetCode} onChange={(e) => setResetCode(e.target.value)} required />
                  </div>
                  <div>
                    <label className="ft-label">New Password</label>
                    <input type="password" className="ft-input" value={newPass} onChange={(e) => setNewPass(e.target.value)} minLength={6} required />
                  </div>
                  <button type="submit" disabled={submitting} className="ft-btn-primary w-full py-3">
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Reset Password'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleLogin} className="space-y-6">
              <div>
                <h2 className="text-2xl font-extrabold text-white">Sign in to your portal</h2>
                <p className="text-sm text-slate-400 mt-1">
                  Role selection is strictly verified against the backend database.
                </p>
              </div>

              {/* 3 Role Login Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {ROLE_CARDS.map((card) => {
                  const active = selectedRole === card.role;
                  return (
                    <button
                      key={card.role}
                      type="button"
                      onClick={() => {
                        setSelectedRole(card.role);
                        setError('');
                      }}
                      className={`text-left p-4 rounded-2xl border transition-all duration-200 ${
                        active
                          ? 'bg-neon-500/12 border-neon-500 shadow-glow'
                          : 'bg-obsidian-900/70 border-obsidian-700 hover:border-obsidian-600'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${
                          active ? 'bg-neon-500 text-obsidian-950' : 'bg-obsidian-800 text-slate-400'
                        }`}
                      >
                        {card.icon}
                      </div>
                      <p className={`text-sm font-bold ${active ? 'text-white' : 'text-slate-200'}`}>
                        {card.title}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{card.subtitle}</p>
                    </button>
                  );
                })}
              </div>

              {error && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="ft-label">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      className="ft-input pl-10"
                      placeholder={activeMeta.demoEmail}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      required
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setResetEmail(email);
                        setError('');
                      }}
                      className="text-xs font-semibold text-neon-400 hover:text-neon-300 transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      className="ft-input pl-10 pr-11"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button type="submit" disabled={submitting} className="ft-btn-primary w-full py-3 text-base">
                {submitting ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    Sign in to {activeMeta.title.replace(' Login', '')} Portal
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
