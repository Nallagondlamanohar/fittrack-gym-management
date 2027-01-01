import React, { useState, useEffect } from 'react';
import {
  Dumbbell,
  Bell,
  LogOut,
  Menu,
  X,
  CheckCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, formatDateTime } from '../lib/api';
import type { NotificationItem } from '../types';
import { Avatar } from './ui';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

export const AppShell: React.FC<{
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  children: React.ReactNode;
}> = ({ navItems, activeTab, onSelectTab, children }) => {
  const { user, logout, unreadCount, liveConnected, syncVersion, refreshMe } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const loadNotifications = async () => {
    try {
      const res = await api<{ notifications: NotificationItem[] }>('/notifications');
      setNotifications(res.notifications);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (notifOpen) loadNotifications();
  }, [notifOpen, syncVersion]);

  const markRead = async (id: number) => {
    await api(`/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
    refreshMe();
  };

  const markAllRead = async () => {
    await api('/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    refreshMe();
  };

  const roleLabel =
    user?.role === 'HEAD_COACH'
      ? 'Head Coach / Owner'
      : user?.role === 'COACH'
      ? 'Coach Workspace'
      : 'Client Portal';

  const mobileTabs = navItems.slice(0, 5);

  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-obsidian-900 border-r border-obsidian-700/70 fixed inset-y-0 left-0 z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-obsidian-700/70">
          <div className="w-9 h-9 rounded-xl bg-neon-500 text-obsidian-950 flex items-center justify-center shadow-glow shrink-0">
            <Dumbbell className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-extrabold tracking-tight text-white">
              FIT<span className="text-neon-400">TRACK</span>
            </p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-neon-400/90 truncate">
              {roleLabel}
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 ${
                  active
                    ? 'bg-neon-500 text-obsidian-950 shadow-glow'
                    : 'text-slate-300 hover:bg-obsidian-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      active ? 'bg-obsidian-950/20 text-obsidian-950' : 'bg-neon-500/20 text-neon-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-obsidian-700/70 space-y-2">
          <div className="flex items-center gap-3 px-2.5 py-2 rounded-xl bg-obsidian-850 border border-obsidian-700/60">
            <Avatar name={user?.full_name} url={user?.avatar_url} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white truncate">{user?.full_name}</p>
              <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-rose-400 hover:bg-rose-500/15 border border-transparent hover:border-rose-500/30 transition-colors"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 max-w-[82vw] bg-obsidian-900 border-r border-obsidian-700 flex flex-col h-full">
            <div className="h-16 px-5 flex items-center justify-between border-b border-obsidian-700/70">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-neon-500 text-obsidian-950 flex items-center justify-center">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <span className="font-extrabold text-white">
                  FIT<span className="text-neon-400">TRACK</span>
                </span>
              </div>
              <button onClick={() => setSidebarOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onSelectTab(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                      active ? 'bg-neon-500 text-obsidian-950' : 'text-slate-300 hover:bg-obsidian-800'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-obsidian-700/70">
              <button
                onClick={logout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/20"
              >
                <LogOut className="w-4 h-4" /> Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-obsidian-950/85 backdrop-blur-md border-b border-obsidian-700/60 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-obsidian-850 border border-obsidian-700 text-slate-300"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 hidden sm:inline">
                {roleLabel}
              </span>
              <span className="text-slate-700 hidden sm:inline">/</span>
              <span className="text-sm font-bold text-white truncate">
                {navItems.find((n) => n.id === activeTab)?.label || 'Dashboard'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                liveConnected
                  ? 'bg-neon-500/10 border-neon-500/30 text-neon-400'
                  : 'bg-obsidian-850 border-obsidian-700 text-slate-400'
              }`}
              title="Real-time database sync status"
            >
              {liveConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {liveConnected ? 'Live Sync' : 'Connecting'}
            </div>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2.5 rounded-xl bg-obsidian-850 border border-obsidian-700 text-slate-200 hover:border-neon-500/50 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-neon-500 text-obsidian-950 text-[10px] font-extrabold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-obsidian-850 border border-obsidian-700 rounded-2xl shadow-2xl z-40 overflow-hidden">
                    <div className="px-4 py-3 border-b border-obsidian-700/80 flex items-center justify-between">
                      <span className="text-sm font-bold text-white">Notifications</span>
                      <button
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-neon-400 hover:text-neon-300"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-obsidian-700/50">
                      {notifications.length === 0 ? (
                        <p className="p-6 text-center text-sm text-slate-400">No notifications yet.</p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            onClick={() => {
                              if (!n.is_read) markRead(n.id);
                              if (n.link && navItems.some((i) => i.id === n.link)) {
                                onSelectTab(n.link);
                                setNotifOpen(false);
                              }
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-obsidian-800/80 transition-colors ${
                              !n.is_read ? 'bg-neon-500/5' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-bold text-white">{n.title}</p>
                              {!n.is_read && <span className="w-2 h-2 rounded-full bg-neon-400 shrink-0 mt-1" />}
                            </div>
                            <p className="text-xs text-slate-400 mt-0.5 leading-snug">{n.message}</p>
                            <p className="text-[10px] text-slate-500 mt-1">{formatDateTime(n.created_at)}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-8 pb-24 lg:pb-10 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-obsidian-900/95 backdrop-blur-lg border-t border-obsidian-700/80 px-2 py-1.5 grid grid-cols-5 gap-1">
        {mobileTabs.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-semibold transition-colors ${
                active ? 'text-neon-400 bg-neon-500/10' : 'text-slate-400'
              }`}
            >
              {item.icon}
              <span className="mt-0.5 truncate max-w-full px-1">
                {item.label.replace(/^My\s+/i, '').split(' ')[0]}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
