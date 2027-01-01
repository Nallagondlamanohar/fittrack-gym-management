import React from 'react';
import { X, Loader2, AlertTriangle } from 'lucide-react';
import { initials } from '../lib/api';

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: 'green' | 'amber' | 'rose' | 'sky' | 'slate';
}> = ({ children, variant = 'slate' }) => {
  const cls = {
    green: 'bg-neon-500/15 text-neon-400 border-neon-500/30',
    amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    rose: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    sky: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    slate: 'bg-obsidian-750 text-slate-300 border-obsidian-600/80',
  }[variant];
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {children}
    </span>
  );
};

export const StatusBadge: React.FC<{ status?: string }> = ({ status = '' }) => {
  const s = status.toLowerCase();
  if (['active', 'completed', 'actioned'].includes(s)) return <Badge variant="green">{status}</Badge>;
  if (['pending', 'in review', 'open'].includes(s)) return <Badge variant="amber">{status}</Badge>;
  if (['inactive', 'expired', 'cancelled'].includes(s)) return <Badge variant="rose">{status}</Badge>;
  if (['reviewed'].includes(s)) return <Badge variant="sky">{status}</Badge>;
  return <Badge>{status || '—'}</Badge>;
};

export const Avatar: React.FC<{ name?: string; url?: string; size?: 'sm' | 'md' | 'lg' }> = ({
  name,
  url,
  size = 'md',
}) => {
  const sizes = { sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-14 h-14 text-lg' }[size];
  if (url) {
    return <img src={url} alt={name || 'Avatar'} className={`${sizes} rounded-full object-cover border border-neon-500/30`} />;
  }
  return (
    <div
      className={`${sizes} rounded-full bg-gradient-to-br from-neon-500/30 to-emerald-900/60 border border-neon-500/40 text-neon-300 font-bold flex items-center justify-center shrink-0`}
    >
      {initials(name)}
    </div>
  );
};

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  accent?: 'green' | 'lime' | 'sky' | 'amber' | 'rose';
}> = ({ label, value, sub, icon, accent = 'green' }) => {
  const iconCls = {
    green: 'bg-neon-500/15 text-neon-400 border-neon-500/30',
    lime: 'bg-lime-500/15 text-lime-400 border-lime-500/30',
    sky: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    amber: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    rose: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  }[accent];
  return (
    <div className="ft-card-hover p-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 truncate">{label}</p>
        <p className="text-2xl lg:text-3xl font-extrabold text-white mt-1.5 tracking-tight">{value}</p>
        {sub && <p className="text-xs text-slate-400 mt-1 truncate">{sub}</p>}
      </div>
      <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${iconCls}`}>
        {icon}
      </div>
    </div>
  );
};

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
    <div>
      <h1 className="text-2xl lg:text-3xl font-extrabold text-white tracking-tight">{title}</h1>
      {subtitle && <p className="text-sm text-slate-400 mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading live data...' }) => (
  <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-3">
    <Loader2 className="w-8 h-8 text-neon-500 animate-spin" />
    <p className="text-sm font-medium">{label}</p>
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="ft-card p-10 text-center flex flex-col items-center justify-center gap-3">
    <div className="w-12 h-12 rounded-2xl bg-obsidian-800 border border-obsidian-700 text-neon-400 flex items-center justify-center">
      {icon}
    </div>
    <h3 className="text-base font-bold text-white">{title}</h3>
    <p className="text-sm text-slate-400 max-w-md">{description}</p>
    {action && <div className="mt-2">{action}</div>}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, size = 'lg', children }) => {
  if (!open) return null;
  const maxW = { md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className={`w-full ${maxW} bg-obsidian-850 border border-obsidian-700 rounded-2xl shadow-2xl max-h-[90vh] flex flex-col`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-obsidian-700/80">
          <div>
            <h2 className="text-lg font-bold text-white">{title}</h2>
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-obsidian-750 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, confirmLabel = 'Confirm', onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-md bg-obsidian-850 border border-obsidian-700 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">{title}</h3>
            <p className="text-sm text-slate-400 mt-1">{message}</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2.5 mt-6">
          <button onClick={onCancel} className="ft-btn-secondary">Cancel</button>
          <button onClick={onConfirm} className="ft-btn-danger">{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
};
