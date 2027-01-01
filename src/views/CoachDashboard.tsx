import React, { useEffect, useState } from 'react';
import {
  Users,
  UserCheck,
  ClipboardCheck,
  Dumbbell,
  TrendingUp,
  Activity,
  Award,
  Save,
  ArrowRight,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api, formatDateTime } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatCard, PageHeader, LoadingState, StatusBadge, Avatar } from '../components/ui';

export const CoachDashboard: React.FC<{ onNavigate: (tab: string) => void }> = ({ onNavigate }) => {
  const { user, syncVersion } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/dashboard')
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, [syncVersion]);

  if (loading || !data) return <LoadingState />;
  const { kpis, recentClients, recentActivity, clientProgressTrend } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.full_name?.split(' ')[0] || 'Coach'}`}
        subtitle="Manage only your assigned clients, workout schedules, diet plans, and assessments."
        actions={
          <>
            <button onClick={() => onNavigate('workouts')} className="ft-btn-secondary">
              <Dumbbell className="w-4 h-4 text-neon-400" /> Workout Plans
            </button>
            <button onClick={() => onNavigate('clients')} className="ft-btn-primary">
              <Users className="w-4 h-4" /> My Clients
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Assigned Clients"
          value={kpis.assignedClients}
          sub={`${kpis.activeClients} Active`}
          icon={<Users className="w-5 h-5" />}
          accent="green"
        />
        <StatCard
          label="Pending Assessments"
          value={kpis.pendingAssessments}
          sub={`${kpis.completedAssessments} Completed`}
          icon={<ClipboardCheck className="w-5 h-5" />}
          accent="amber"
        />
        <StatCard
          label="Today's Workouts"
          value={kpis.workoutsToday}
          sub={`${kpis.totalWorkouts} Total Plans`}
          icon={<Dumbbell className="w-5 h-5" />}
          accent="sky"
        />
        <StatCard
          label="Active Diet Plans"
          value={kpis.totalDiets}
          sub="Synced to client portals"
          icon={<UserCheck className="w-5 h-5" />}
          accent="lime"
        />
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 ft-card p-5">
          <h3 className="text-base font-bold text-white flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-neon-400" /> Assigned Client Step Adherence
          </h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={clientProgressTrend}>
                <defs>
                  <linearGradient id="coachFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a3e635" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#a3e635" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(v) => String(v).slice(5)} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0f1419', border: '1px solid #222c37', borderRadius: 12, color: '#fff' }} />
                <Area type="monotone" dataKey="avg_steps" name="Avg Steps" stroke="#a3e635" strokeWidth={2.5} fill="url(#coachFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 ft-card p-5">
          <h3 className="text-base font-bold text-white flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-neon-400" /> Recent Activities
          </h3>
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {recentActivity.map((log: any) => (
              <div key={log.id} className="p-3 rounded-xl bg-obsidian-900 border border-obsidian-700/60 text-xs">
                <p className="text-slate-200 font-medium">{log.details}</p>
                <p className="text-[10px] text-slate-500 mt-1">{formatDateTime(log.created_at)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="ft-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-white">Recent Assigned Clients</h3>
          <button onClick={() => onNavigate('clients')} className="text-xs font-semibold text-neon-400 inline-flex items-center gap-1">
            Open roster <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        {recentClients.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">No clients assigned yet. Wait for the Head Coach to assign clients to your roster.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentClients.map((c: any) => (
              <div key={c.id} className="p-4 rounded-xl bg-obsidian-900 border border-obsidian-700/60 flex items-start gap-3">
                <Avatar name={c.full_name} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-white truncate">{c.full_name}</p>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">{c.fitness_goals || c.email}</p>
                  <p className="text-[11px] text-neon-400 mt-1.5">
                    {c.weight_kg ? `${c.weight_kg} kg` : '—'} → Goal {c.target_weight_kg ? `${c.target_weight_kg} kg` : '—'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const CoachProfileView: React.FC = () => {
  const { user, profile, refreshMe } = useAuth();
  const { notify } = useToast();
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    specialization: profile?.specialization || '',
    experience_years: profile?.experience_years || 0,
    certifications: profile?.certifications || '',
    bio: profile?.bio || '',
  });

  useEffect(() => {
    setForm({
      full_name: user?.full_name || '',
      phone: user?.phone || '',
      specialization: profile?.specialization || '',
      experience_years: profile?.experience_years || 0,
      certifications: profile?.certifications || '',
      bio: profile?.bio || '',
    });
  }, [user, profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.coach_id) return;
    try {
      await api(`/coaches/${user.coach_id}`, { method: 'PUT', body: JSON.stringify(form) });
      await refreshMe();
      notify('Coach profile updated!');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader title="My Coach Profile" subtitle="Keep your specialization, bio, and credentials up to date for your clients." />
      <form onSubmit={handleSave} className="ft-card p-6 space-y-5">
        <div className="flex items-center gap-4 pb-4 border-b border-obsidian-700/70">
          <Avatar name={user?.full_name} size="lg" />
          <div>
            <h3 className="text-xl font-bold text-white">{user?.full_name}</h3>
            <p className="text-sm text-neon-400 font-semibold">{profile?.specialization}</p>
            <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-amber-400" /> Rating: {Number(profile?.rating || 4.8).toFixed(1)}★
            </p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="ft-label">Full Name</label>
            <input className="ft-input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div>
            <label className="ft-label">Phone Number</label>
            <input className="ft-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className="ft-label">Specialization</label>
            <input className="ft-input" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} />
          </div>
          <div>
            <label className="ft-label">Experience (Years)</label>
            <input type="number" className="ft-input" value={form.experience_years} onChange={(e) => setForm({ ...form, experience_years: Number(e.target.value) })} />
          </div>
        </div>
        <div>
          <label className="ft-label">Certifications</label>
          <input className="ft-input" value={form.certifications} onChange={(e) => setForm({ ...form, certifications: e.target.value })} />
        </div>
        <div>
          <label className="ft-label">Coaching Bio</label>
          <textarea className="ft-input h-24" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
        </div>
        <button type="submit" className="ft-btn-primary">
          <Save className="w-4 h-4" /> Save Profile
        </button>
      </form>
    </div>
  );
};
