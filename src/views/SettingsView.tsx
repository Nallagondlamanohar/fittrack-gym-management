import React, { useEffect, useState } from 'react';
import { Settings, Lock, Save, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, LoadingState } from '../components/ui';

export const SettingsView: React.FC = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const isOwner = user?.role === 'HEAD_COACH';

  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    api<{ settings: Record<string, string> }>('/settings')
      .then((res) => setSettings(res.settings))
      .finally(() => setLoading(false));
  }, []);

  const saveGymSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/settings', { method: 'PUT', body: JSON.stringify(settings) });
      notify('Gym settings updated.');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      notify('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Security"
        subtitle="Manage account password, security policies, and gym configuration."
      />

      <div className="grid lg:grid-cols-2 gap-6">
        {isOwner && (
          <form onSubmit={saveGymSettings} className="ft-card p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Settings className="w-4 h-4 text-neon-400" /> Gym Configuration
            </h3>
            <div>
              <label className="ft-label">Gym Name</label>
              <input className="ft-input" value={settings.gym_name || ''} onChange={(e) => setSettings({ ...settings, gym_name: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Tagline</label>
              <input className="ft-input" value={settings.gym_tagline || ''} onChange={(e) => setSettings({ ...settings, gym_tagline: e.target.value })} />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="ft-label">Support Email</label>
                <input className="ft-input" value={settings.support_email || ''} onChange={(e) => setSettings({ ...settings, support_email: e.target.value })} />
              </div>
              <div>
                <label className="ft-label">Timezone</label>
                <input className="ft-input" value={settings.timezone || ''} onChange={(e) => setSettings({ ...settings, timezone: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="ft-label">Default kcal</label>
                <input className="ft-input" value={settings.default_calories_goal || ''} onChange={(e) => setSettings({ ...settings, default_calories_goal: e.target.value })} />
              </div>
              <div>
                <label className="ft-label">Default Steps</label>
                <input className="ft-input" value={settings.default_steps_goal || ''} onChange={(e) => setSettings({ ...settings, default_steps_goal: e.target.value })} />
              </div>
              <div>
                <label className="ft-label">Default Water</label>
                <input className="ft-input" value={settings.default_water_goal_ml || ''} onChange={(e) => setSettings({ ...settings, default_water_goal_ml: e.target.value })} />
              </div>
            </div>
            <button type="submit" className="ft-btn-primary">
              <Save className="w-4 h-4" /> Save Gym Settings
            </button>
          </form>
        )}

        <form onSubmit={handlePasswordChange} className="ft-card p-6 space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-neon-400" /> Change Password
          </h3>
          <div>
            <label className="ft-label">Current Password</label>
            <input type="password" className="ft-input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </div>
          <div>
            <label className="ft-label">New Password (min 6 chars)</label>
            <input type="password" className="ft-input" minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          </div>
          <button type="submit" className="ft-btn-primary">Update Password</button>

          <div className="pt-4 border-t border-obsidian-700/70">
            <div className="flex items-start gap-2.5 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-neon-400 shrink-0 mt-0.5" />
              <p>
                Signed in as <strong className="text-white">{user?.email}</strong> ({user?.role}). Passwords are stored with salted <code className="text-neon-400">scrypt</code> hashes and every API request enforces backend RBAC and ownership checks.
              </p>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
