import React, { useEffect, useState } from 'react';
import {
  Users,
  UserCog,
  UserCheck,
  UserX,
  ClipboardCheck,
  Dumbbell,
  Activity,
  ShieldAlert,
  TrendingUp,
  ArrowRight,
  IndianRupee,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api, formatDateTime } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { StatCard, PageHeader, LoadingState, StatusBadge, Avatar, Badge } from '../components/ui';
import type { ActivityLog } from '../types';

export const HeadCoachDashboard: React.FC<{ onNavigate: (tab: string) => void }> = ({ onNavigate }) => {
  const { syncVersion } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/dashboard')
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, [syncVersion]);

  if (loading || !data) return <LoadingState />;
  const { kpis, recentClients, recentActivity, coachPerformance, activityTrend } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Head Coach Command Center"
        subtitle="Real-time overview of coaches, clients, assessments, training activity, and audit logs."
        actions={
          <>
            <button onClick={() => onNavigate('coaches')} className="ft-btn-secondary">
              <UserCog className="w-4 h-4 text-neon-400" /> Manage Coaches
            </button>
            <button onClick={() => onNavigate('clients')} className="ft-btn-primary">
              <Users className="w-4 h-4" /> Register & Assign Client
            </button>
          </>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          label="Total Coaches"
          value={kpis.totalCoaches}
          sub={`${kpis.activeCoaches} Active • ${kpis.inactiveCoaches} Inactive`}
          icon={<UserCog className="w-5 h-5" />}
          accent="green"
        />
        <StatCard
          label="Total Clients"
          value={kpis.totalClients}
          sub={`${kpis.activeClients} Active • ${kpis.inactiveClients} Inactive`}
          icon={<Users className="w-5 h-5" />}
          accent="lime"
        />
        <StatCard
          label="Pending Assessments"
          value={kpis.pendingAssessments}
          sub={`${kpis.completedAssessments} Completed`}
          icon={<ClipboardCheck className="w-5 h-5" />}
          accent="amber"
        />
        <StatCard
          label="Workouts Today"
          value={kpis.workoutsToday}
          sub={`${kpis.totalWorkouts} Plans • ${kpis.totalDiets} Diets`}
          icon={<Dumbbell className="w-5 h-5" />}
          accent="sky"
        />
        <StatCard
          label="Active Revenue"
          value={`₹${Number(kpis.totalRevenue || 0).toLocaleString('en-IN')}`}
          sub={`${kpis.unassignedClients} Unassigned Client(s)`}
          icon={<IndianRupee className="w-5 h-5" />}
          accent="green"
        />
      </div>

      {/* Quick Breakdown Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Active Coaches', val: kpis.activeCoaches, icon: <UserCheck className="w-4 h-4 text-neon-400" /> },
          { label: 'Inactive Coaches', val: kpis.inactiveCoaches, icon: <UserX className="w-4 h-4 text-rose-400" /> },
          { label: 'Active Clients', val: kpis.activeClients, icon: <TrendingUp className="w-4 h-4 text-lime-400" /> },
          { label: 'Inactive Clients', val: kpis.inactiveClients, icon: <ShieldAlert className="w-4 h-4 text-amber-400" /> },
        ].map((item) => (
          <div key={item.label} className="ft-card px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 flex items-center gap-2">
              {item.icon} {item.label}
            </span>
            <span className="text-lg font-extrabold text-white">{item.val}</span>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 ft-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Client Activity Trend (Avg Steps)</h3>
              <p className="text-xs text-slate-400">Synced live from client daily check-ins</p>
            </div>
            <Badge variant="green">Live</Badge>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activityTrend}>
                <defs>
                  <linearGradient id="neonFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(v) => String(v).slice(5)} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f1419', border: '1px solid #222c37', borderRadius: 12, color: '#fff' }}
                />
                <Area type="monotone" dataKey="avg_steps" name="Avg Steps" stroke="#22c55e" strokeWidth={2.5} fill="url(#neonFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 ft-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Coach Workload & Output</h3>
              <p className="text-xs text-slate-400">Assigned clients vs. workout plans</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={coachPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(v) => String(v).split(' ')[0]} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f1419', border: '1px solid #222c37', borderRadius: 12, color: '#fff' }}
                />
                <Bar dataKey="clients" name="Clients" fill="#22c55e" radius={[6, 6, 0, 0]} />
                <Bar dataKey="workouts" name="Workouts" fill="#a3e635" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Clients & Audit Logs */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 ft-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-white">Recent Clients</h3>
            <button
              onClick={() => onNavigate('clients')}
              className="text-xs font-semibold text-neon-400 hover:text-neon-300 inline-flex items-center gap-1"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-obsidian-700/70 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="pb-2.5">Client</th>
                  <th className="pb-2.5">Assigned Coach</th>
                  <th className="pb-2.5">Membership</th>
                  <th className="pb-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-obsidian-700/50">
                {recentClients.map((c: any) => (
                  <tr key={c.id} className="hover:bg-obsidian-800/40">
                    <td className="py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={c.full_name} size="sm" />
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">{c.full_name}</p>
                          <p className="text-xs text-slate-400 truncate">{c.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-slate-300">
                      {c.assigned_coach_name || <Badge variant="amber">Unassigned</Badge>}
                    </td>
                    <td className="py-3 text-xs text-slate-400">{c.membership_type || '—'}</td>
                    <td className="py-3"><StatusBadge status={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 ft-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-neon-400" /> Recent System Activity & Audit Logs
            </h3>
          </div>
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {recentActivity.map((log: ActivityLog) => (
              <div key={log.id} className="p-3 rounded-xl bg-obsidian-900 border border-obsidian-700/60">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={log.actor_role === 'HEAD_COACH' ? 'green' : log.actor_role === 'COACH' ? 'sky' : 'slate'}>
                    {log.action.replace(/_/g, ' ')}
                  </Badge>
                  <span className="text-[10px] text-slate-500">{formatDateTime(log.created_at)}</span>
                </div>
                <p className="text-xs text-slate-200 mt-1.5">{log.details}</p>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  By {log.actor_name || 'System'} ({log.actor_role})
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
