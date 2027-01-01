import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getStoredToken, setStoredToken } from '../lib/api';
import type { AuthUser, UserRole } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  profile: any;
  unreadCount: number;
  loading: boolean;
  syncVersion: number;
  liveConnected: boolean;
  login: (email: string, password: string, expectedRole: UserRole) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  bumpSync: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [syncVersion, setSyncVersion] = useState(0);
  const [liveConnected, setLiveConnected] = useState(false);

  const bumpSync = useCallback(() => setSyncVersion((v) => v + 1), []);

  const refreshMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setProfile(null);
      setUnreadCount(0);
      setLoading(false);
      return;
    }
    try {
      const res = await api<{ user: AuthUser; profile: any; unreadCount: number }>('/auth/me');
      setUser(res.user);
      setProfile(res.profile);
      setUnreadCount(res.unreadCount || 0);
    } catch {
      setStoredToken(null);
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  // Real-time Server-Sent Events subscription
  useEffect(() => {
    const token = getStoredToken();
    if (!user || !token) {
      setLiveConnected(false);
      return;
    }
    const source = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
    source.addEventListener('connected', () => setLiveConnected(true));
    source.addEventListener('sync', () => {
      setSyncVersion((v) => v + 1);
      api<{ unreadCount: number }>('/notifications')
        .then((n) => setUnreadCount(n.unreadCount || 0))
        .catch(() => {});
    });
    source.onerror = () => setLiveConnected(false);
    return () => {
      setLiveConnected(false);
      source.close();
    };
  }, [user?.id]);

  const login = async (email: string, password: string, expectedRole: UserRole) => {
    const res = await api<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, expectedRole }),
    });
    setStoredToken(res.token);
    await refreshMe();
  };

  const logout = async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setProfile(null);
    setUnreadCount(0);
  };

  return (
    <AuthContext.Provider
      value={{ user, profile, unreadCount, loading, syncVersion, liveConnected, login, logout, refreshMe, bumpSync }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
