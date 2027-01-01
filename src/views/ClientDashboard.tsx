import React, { useEffect, useState } from 'react';
import {
  Dumbbell,
  Utensils,
  Flame,
  Footprints,
  Droplets,
  Award,
  Phone,
  Mail,
  Plus,
  Save,
  ArrowRight,
  Scale,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api, formatDate } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatCard, PageHeader, LoadingState, Avatar, Badge, StatusBadge } from '../components/ui';

export const ClientDashboard: React.FC<{ onNavigate: (tab: string) => void }> = ({ onNavigate }) => {
  const { user, syncVersion } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/dashboard')
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, [syncVersion]);

  if (loading || !data) return <LoadingState />;
  const { client, coach, todayWorkout, dietPlan, todayProgress, progressHistory, assessmentHistory } = data;

  const cal = todayProgress?.calories || 0;
  const calGoal = client?.target_calories || 2200;
  const steps = todayProgress?.steps || 0;
  const stepsGoal = client?.target_steps || 10000;
  const water = todayProgress?.water_ml || 0;
  const waterGoal = client?.target_water_ml || 3000;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Let's Crush It, ${user?.full_name?.split(' ')[0] || 'Athlete'}!`}
        subtitle="Your live synced workout schedule, nutrition plan, coach guidance, and daily fitness trackers."
        actions={
          <button onClick={() => onNavigate('workout')} className="ft-btn-primary">
            <Dumbbell className="w-4 h-4" /> Start Today's Workout
          </button>
        }
      />

      {/* Daily Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Daily Calories"
          value={`${cal.toLocaleString()} kcal`}
          sub={`Goal: ${calGoal.toLocaleString()} kcal (${Math.min(100, Math.round((cal / calGoal) * 100))}%)`}
          icon={<Flame className="w-5 h-5" />}
          accent="amber"
        />
        <StatCard
          label="Steps Today"
          value={steps.toLocaleString()}
          sub={`Goal: ${stepsGoal.toLocaleString()} steps`}
          icon={<Footprints className="w-5 h-5" />}
          accent="green"
        />
        <StatCard
          label="Water Intake"
          value={`${(water / 1000).toFixed(2)} L`}
          sub={`Goal: ${(waterGoal / 1000).toFixed(1)} L`}
          icon={<Droplets className="w-5 h-5" />}
          accent="sky"
        />
        <StatCard
          label="Current Weight"
          value={client?.weight_kg ? `${client.weight_kg} kg` : '—'}
          sub={`Target: ${client?.target_weight_kg ? `${client.target_weight_kg} kg` : '—'}`}
          icon={<Scale className="w-5 h-5" />}
          accent="lime"
        />
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Today's Workout */}
        <div className="lg:col-span-7 ft-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Badge variant="green">Today's Workout</Badge>
              <h3 className="text-lg font-extrabold text-white mt-1.5">{todayWorkout?.title || 'Rest / Recovery Day'}</h3>
            </div>
            <button onClick={() => onNavigate('workout')} className="text-xs font-semibold text-neon-400 inline-flex items-center gap-1">
              Full schedule <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {todayWorkout ? (
            <div className="space-y-2">
              {todayWorkout.exercises?.slice(0, 4).map((ex: any) => (
                <div key={ex.id} className="flex items-center justify-between p-3 rounded-xl bg-obsidian-900 border border-obsidian-700/60 text-xs">
                  <span className="font-bold text-white">{ex.exercise_name}</span>
                  <span className="text-neon-400 font-semibold">{ex.sets} × {ex.repetitions} • Rest {ex.rest_time}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">Your coach hasn't scheduled a workout for today yet.</p>
          )}
        </div>

        {/* Assigned Coach Card */}
        <div className="lg:col-span-5 ft-card p-5 flex flex-col justify-between gap-4">
          <div>
            <Badge variant="sky">My Assigned Coach</Badge>
            {coach ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-3.5">
                  <Avatar name={coach.full_name} size="lg" />
                  <div>
                    <h3 className="text-lg font-bold text-white">{coach.full_name}</h3>
                    <p className="text-xs text-neon-400 font-semibold">{coach.specialization}</p>
                    <p className="text-xs text-slate-400">{coach.experience_years} yrs exp • {Number(coach.rating).toFixed(1)}★</p>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{coach.bio}</p>
                <div className="text-xs text-slate-400 space-y-1">
                  <p className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-slate-500" /> {coach.email}</p>
                  <p className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-500" /> {coach.phone || '—'}</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400 mt-4">A personal coach will be assigned to you by the Head Coach soon.</p>
            )}
          </div>
          {coach && (
            <button onClick={() => onNavigate('coach')} className="ft-btn-secondary w-full text-xs">
              View Coach Details
            </button>
          )}
        </div>
      </div>

      {/* Diet Plan Summary & Assessment History */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 ft-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Utensils className="w-4 h-4 text-neon-400" /> Current Diet Plan
            </h3>
            <button onClick={() => onNavigate('diet')} className="text-xs font-semibold text-neon-400">Open full plan</button>
          </div>
          {dietPlan ? (
            <>
              <p className="text-sm font-bold text-neon-300">{dietPlan.title}</p>
              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                <div className="p-2 rounded-xl bg-obsidian-900"><strong className="text-white">{dietPlan.target_calories}</strong><p className="text-[10px] text-slate-400">kcal</p></div>
                <div className="p-2 rounded-xl bg-obsidian-900"><strong className="text-sky-400">{dietPlan.protein_g}g</strong><p className="text-[10px] text-slate-400">Protein</p></div>
                <div className="p-2 rounded-xl bg-obsidian-900"><strong className="text-amber-400">{dietPlan.carbs_g}g</strong><p className="text-[10px] text-slate-400">Carbs</p></div>
                <div className="p-2 rounded-xl bg-obsidian-900"><strong className="text-rose-400">{dietPlan.fats_g}g</strong><p className="text-[10px] text-slate-400">Fats</p></div>
              </div>
              <p className="text-xs text-slate-300"><strong>Breakfast:</strong> {dietPlan.breakfast}</p>
              <p className="text-xs text-slate-300"><strong>Lunch:</strong> {dietPlan.lunch}</p>
            </>
          ) : (
            <p className="text-sm text-slate-400">No diet plan assigned yet.</p>
          )}
        </div>

        <div className="lg:col-span-6 ft-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white">Recent Assessments</h3>
            <button onClick={() => onNavigate('assessments')} className="text-xs font-semibold text-neon-400">View all</button>
          </div>
          {assessmentHistory.length === 0 ? (
            <p className="text-sm text-slate-400">No assessments submitted yet.</p>
          ) : (
            <div className="space-y-2">
              {assessmentHistory.slice(0, 3).map((a: any) => (
                <div key={a.id} className="p-3 rounded-xl bg-obsidian-900 border border-obsidian-700/60 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">{a.fitness_goals}</p>
                    <p className="text-slate-500">{formatDate(a.assessment_date)}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 7-Day Steps Chart */}
      <div className="ft-card p-5">
        <h3 className="text-base font-bold text-white mb-4">Weekly Activity (Steps)</h3>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={progressHistory}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="record_date" tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(v) => String(v).slice(5)} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: '#0f1419', border: '1px solid #222c37', borderRadius: 12, color: '#fff' }} />
              <Bar dataKey="steps" name="Steps" fill="#22c55e" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

// Reusable Dedicated Daily Tracker for Calories / Steps / Water
export const DailyTrackerView: React.FC<{ mode: 'calories' | 'steps' | 'water' }> = ({ mode }) => {
  const { syncVersion } = useAuth();
  const { notify } = useToast();
  const [data, setData] = useState<any>(null);
  const [inputVal, setInputVal] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const res = await api('/dashboard');
    setData(res);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [syncVersion, mode]);

  if (loading || !data) return <LoadingState />;

  const meta = {
    calories: {
      title: 'Calories Tracking',
      subtitle: 'Log meals and track daily energy intake against your coach-set target.',
      unit: 'kcal',
      current: data.todayProgress?.calories || 0,
      goal: data.client?.target_calories || 2200,
      field: 'add_calories',
      dataKey: 'calories',
      color: '#f59e0b',
      icon: <Flame className="w-6 h-6 text-amber-400" />,
      quickAdd: [250, 450, 650],
    },
    steps: {
      title: 'Steps Tracking',
      subtitle: 'Stay active every day and hit your daily NEAT movement goal.',
      unit: 'steps',
      current: data.todayProgress?.steps || 0,
      goal: data.client?.target_steps || 10000,
      field: 'add_steps',
      dataKey: 'steps',
      color: '#22c55e',
      icon: <Footprints className="w-6 h-6 text-neon-400" />,
      quickAdd: [1000, 2500, 5000],
    },
    water: {
      title: 'Water Tracking',
      subtitle: 'Track hydration in milliliters throughout your training day.',
      unit: 'ml',
      current: data.todayProgress?.water_ml || 0,
      goal: data.client?.target_water_ml || 3000,
      field: 'add_water_ml',
      dataKey: 'water_ml',
      color: '#38bdf8',
      icon: <Droplets className="w-6 h-6 text-sky-400" />,
      quickAdd: [250, 500, 1000],
    },
  }[mode];

  const pct = Math.min(100, Math.round((meta.current / meta.goal) * 100));

  const logAmount = async (amount: number) => {
    if (!amount || amount <= 0) return;
    try {
      await api('/progress', {
        method: 'POST',
        body: JSON.stringify({ [meta.field]: amount, merge: true }),
      });
      notify(`Logged +${amount.toLocaleString()} ${meta.unit}! Synced to your coach.`);
      setInputVal('');
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={meta.title} subtitle={meta.subtitle} />

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 ft-card p-6 flex flex-col items-center text-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-obsidian-900 border border-obsidian-700 flex items-center justify-center">
            {meta.icon}
          </div>
          <div>
            <p className="text-4xl font-extrabold text-white">
              {meta.current.toLocaleString()} <span className="text-base font-semibold text-slate-400">{meta.unit}</span>
            </p>
            <p className="text-xs text-slate-400 mt-1">Daily Goal: {meta.goal.toLocaleString()} {meta.unit}</p>
          </div>
          <div className="w-full">
            <div className="flex justify-between text-xs font-bold mb-1.5">
              <span className="text-slate-400">Progress</span>
              <span style={{ color: meta.color }}>{pct}%</span>
            </div>
            <div className="h-3 rounded-full bg-obsidian-900 overflow-hidden">
              <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: meta.color }} />
            </div>
          </div>

          <div className="flex gap-2 flex-wrap justify-center w-full pt-2">
            {meta.quickAdd.map((amt) => (
              <button key={amt} onClick={() => logAmount(amt)} className="ft-btn-secondary py-2 px-3 text-xs">
                <Plus className="w-3.5 h-3.5 text-neon-400" /> {amt.toLocaleString()} {meta.unit}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              logAmount(Number(inputVal));
            }}
            className="flex gap-2 w-full mt-1"
          >
            <input
              type="number"
              min={1}
              className="ft-input flex-1"
              placeholder={`Custom ${meta.unit}...`}
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
            />
            <button type="submit" className="ft-btn-primary">Add</button>
          </form>
        </div>

        <div className="lg:col-span-7 ft-card p-6">
          <h3 className="text-base font-bold text-white mb-4">History Trend ({meta.unit})</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.progressHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="record_date" tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(v) => String(v).slice(5)} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0f1419', border: '1px solid #222c37', borderRadius: 12, color: '#fff' }} />
                <Bar dataKey={meta.dataKey} name={meta.title} fill={meta.color} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ClientProfileView: React.FC = () => {
  const { user, profile, refreshMe } = useAuth();
  const { notify } = useToast();
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    address: profile?.address || '',
    fitness_goals: profile?.fitness_goals || '',
    workout_preferences: profile?.workout_preferences || '',
    dietary_preferences: profile?.dietary_preferences || '',
    emergency_contact: profile?.emergency_contact || '',
    weight_kg: profile?.weight_kg || '',
    target_weight_kg: profile?.target_weight_kg || '',
  });

  useEffect(() => {
    setForm({
      full_name: user?.full_name || '',
      phone: user?.phone || '',
      address: profile?.address || '',
      fitness_goals: profile?.fitness_goals || '',
      workout_preferences: profile?.workout_preferences || '',
      dietary_preferences: profile?.dietary_preferences || '',
      emergency_contact: profile?.emergency_contact || '',
      weight_kg: profile?.weight_kg || '',
      target_weight_kg: profile?.target_weight_kg || '',
    });
  }, [user, profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.client_id) return;
    try {
      await api(`/clients/${user.client_id}`, { method: 'PUT', body: JSON.stringify(form) });
      await refreshMe();
      notify('Personal profile updated!');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader title="My Profile" subtitle="Manage your permitted personal & fitness details." />
      <form onSubmit={handleSave} className="ft-card p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3 pb-4 border-b border-obsidian-700/70">
          <div className="flex items-center gap-3.5">
            <Avatar name={user?.full_name} size="lg" />
            <div>
              <h3 className="text-xl font-bold text-white">{user?.full_name}</h3>
              <p className="text-xs text-slate-400">{user?.email}</p>
            </div>
          </div>
          <div className="text-right">
            <Badge variant="green">{profile?.membership_type || 'Member'}</Badge>
            <p className="text-[11px] text-slate-500 mt-1">Ends {formatDate(profile?.membership_end)}</p>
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
          <div className="sm:col-span-2">
            <label className="ft-label">Fitness Goals</label>
            <input className="ft-input" value={form.fitness_goals} onChange={(e) => setForm({ ...form, fitness_goals: e.target.value })} />
          </div>
          <div>
            <label className="ft-label">Current Weight (kg)</label>
            <input type="number" step="0.1" className="ft-input" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} />
          </div>
          <div>
            <label className="ft-label">Target Weight (kg)</label>
            <input type="number" step="0.1" className="ft-input" value={form.target_weight_kg} onChange={(e) => setForm({ ...form, target_weight_kg: e.target.value })} />
          </div>
          <div>
            <label className="ft-label">Workout Preferences</label>
            <input className="ft-input" value={form.workout_preferences} onChange={(e) => setForm({ ...form, workout_preferences: e.target.value })} />
          </div>
          <div>
            <label className="ft-label">Dietary Preferences</label>
            <input className="ft-input" value={form.dietary_preferences} onChange={(e) => setForm({ ...form, dietary_preferences: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="ft-label">Emergency Contact</label>
            <input className="ft-input" value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} />
          </div>
        </div>

        <button type="submit" className="ft-btn-primary">
          <Save className="w-4 h-4" /> Save Profile
        </button>
      </form>
    </div>
  );
};

export const ClientMyCoachView: React.FC = () => {
  const { syncVersion } = useAuth();
  const [coach, setCoach] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/dashboard')
      .then((res) => setCoach(res.coach))
      .finally(() => setLoading(false));
  }, [syncVersion]);

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader title="My Coach" subtitle="Your dedicated FitTrack coaching specialist." />
      {coach ? (
        <div className="ft-card p-8 space-y-5">
          <div className="flex items-center gap-4">
            <Avatar name={coach.full_name} size="lg" />
            <div>
              <h3 className="text-2xl font-extrabold text-white">{coach.full_name}</h3>
              <p className="text-sm font-semibold text-neon-400">{coach.specialization}</p>
              <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-400" /> {coach.experience_years} years experience • {Number(coach.rating).toFixed(1)}★
              </p>
            </div>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">{coach.bio || 'Dedicated to helping you hit every strength, conditioning, and lifestyle target.'}</p>
          {coach.certifications && (
            <div className="p-3.5 rounded-xl bg-obsidian-900 border border-obsidian-700 text-xs">
              <p className="text-[10px] uppercase tracking-wider font-bold text-slate-500">Certifications</p>
              <p className="text-white mt-1 font-semibold">{coach.certifications}</p>
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div className="p-3.5 rounded-xl bg-obsidian-900 border border-obsidian-700 flex items-center gap-2.5 text-slate-200">
              <Mail className="w-4 h-4 text-neon-400" /> {coach.email}
            </div>
            <div className="p-3.5 rounded-xl bg-obsidian-900 border border-obsidian-700 flex items-center gap-2.5 text-slate-200">
              <Phone className="w-4 h-4 text-neon-400" /> {coach.phone || 'Not provided'}
            </div>
          </div>
        </div>
      ) : (
        <div className="ft-card p-8 text-center text-slate-400">
          No coach is assigned yet. The Head Coach will pair you with a specialist shortly.
        </div>
      )}
    </div>
  );
};
