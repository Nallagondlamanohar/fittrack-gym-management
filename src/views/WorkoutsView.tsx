import React, { useEffect, useState } from 'react';
import {
  Dumbbell,
  Plus,
  Edit3,
  Trash2,
  Calendar,
  Clock,
  CheckCircle2,
  Circle,
  X,
} from 'lucide-react';
import { api, formatDate } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { WorkoutPlan, WorkoutExercise, ClientRecord } from '../types';
import { PageHeader, LoadingState, Modal, EmptyState, Badge, ConfirmDialog } from '../components/ui';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const CATEGORIES = ['Strength', 'Hypertrophy', 'HIIT', 'Conditioning', 'Cardio', 'Mobility'];

const emptyExercise = (): WorkoutExercise => ({
  exercise_name: '',
  sets: 3,
  repetitions: '10-12',
  duration: '',
  rest_time: '60s',
  notes: '',
});

export const WorkoutsView: React.FC = () => {
  const { user, syncVersion } = useAuth();
  const { notify } = useToast();
  const canEdit = user?.role === 'HEAD_COACH' || user?.role === 'COACH';

  const [workouts, setWorkouts] = useState<WorkoutPlan[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dayFilter, setDayFilter] = useState('');
  const [clientFilter, setClientFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WorkoutPlan | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkoutPlan | null>(null);
  const [form, setForm] = useState({
    client_id: '',
    title: '',
    category: 'Strength',
    day_of_week: 'Monday',
    workout_date: new Date().toISOString().slice(0, 10),
    duration_minutes: 60,
    instructions: '',
    exercises: [emptyExercise()],
  });

  const load = async () => {
    const qs = new URLSearchParams();
    if (dayFilter) qs.set('day', dayFilter);
    if (canEdit && clientFilter) qs.set('clientId', clientFilter);
    const [wRes, cRes] = await Promise.all([
      api<{ workouts: WorkoutPlan[] }>(`/workouts?${qs.toString()}`),
      canEdit ? api<{ clients: ClientRecord[] }>('/clients') : Promise.resolve({ clients: [] }),
    ]);
    setWorkouts(wRes.workouts);
    setClients(cRes.clients);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [dayFilter, clientFilter, syncVersion]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      client_id: clients[0]?.id ? String(clients[0].id) : '',
      title: '',
      category: 'Strength',
      day_of_week: 'Monday',
      workout_date: new Date().toISOString().slice(0, 10),
      duration_minutes: 60,
      instructions: '',
      exercises: [emptyExercise()],
    });
    setModalOpen(true);
  };

  const openEdit = (w: WorkoutPlan) => {
    setEditing(w);
    setForm({
      client_id: String(w.client_id),
      title: w.title,
      category: w.category,
      day_of_week: w.day_of_week,
      workout_date: w.workout_date,
      duration_minutes: w.duration_minutes,
      instructions: w.instructions || '',
      exercises: w.exercises.length ? w.exercises.map((e) => ({ ...e })) : [emptyExercise()],
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        client_id: Number(form.client_id),
        exercises: form.exercises.filter((ex) => ex.exercise_name.trim()),
      };
      if (editing) {
        await api(`/workouts/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        notify('Workout plan updated & synced live!');
      } else {
        await api('/workouts', { method: 'POST', body: JSON.stringify(payload) });
        notify('Workout plan created & sent to client!');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const toggleExercise = async (exId: number) => {
    try {
      await api(`/workouts/exercises/${exId}/toggle`, { method: 'PATCH' });
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api(`/workouts/${deleteTarget.id}`, { method: 'DELETE' });
    notify('Workout plan deleted.');
    setDeleteTarget(null);
    load();
  };

  const updateExercise = (idx: number, field: keyof WorkoutExercise, value: any) => {
    setForm((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) => (i === idx ? { ...ex, [field]: value } : ex)),
    }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={user?.role === 'CLIENT' ? 'My Workout Plan' : 'Workout Management'}
        subtitle={
          user?.role === 'CLIENT'
            ? 'Check off exercises as you complete each session. Updates sync live with your coach.'
            : 'Build daily and weekly workout schedules with exercises, sets, reps, rest, and coaching cues.'
        }
        actions={
          canEdit && (
            <button onClick={openCreate} className="ft-btn-primary" disabled={clients.length === 0}>
              <Plus className="w-4 h-4" /> Create Workout Plan
            </button>
          )
        }
      />

      {/* Filters */}
      <div className="ft-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="flex gap-1.5 overflow-x-auto flex-1 pb-1 sm:pb-0">
          <button
            onClick={() => setDayFilter('')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
              !dayFilter ? 'bg-neon-500 text-obsidian-950' : 'bg-obsidian-900 text-slate-400 hover:text-white'
            }`}
          >
            All Days
          </button>
          {DAYS.map((d) => (
            <button
              key={d}
              onClick={() => setDayFilter(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                dayFilter === d ? 'bg-neon-500 text-obsidian-950' : 'bg-obsidian-900 text-slate-400 hover:text-white'
              }`}
            >
              {d.slice(0, 3)}
            </button>
          ))}
        </div>
        {canEdit && (
          <select className="ft-input sm:w-52" value={clientFilter} onChange={(e) => setClientFilter(e.target.value)}>
            <option value="">All Accessible Clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{c.full_name}</option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <LoadingState />
      ) : workouts.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="w-6 h-6" />}
          title="No workout plans yet"
          description={
            canEdit
              ? 'Create a personalized daily or weekly workout plan for any assigned client.'
              : 'Your assigned coach has not published a workout plan yet. Check back soon!'
          }
          action={canEdit && clients.length > 0 ? <button onClick={openCreate} className="ft-btn-primary"><Plus className="w-4 h-4" /> Create First Plan</button> : undefined}
        />
      ) : (
        <div className="grid xl:grid-cols-2 gap-5">
          {workouts.map((w) => {
            const doneCount = w.exercises.filter((e) => Boolean(e.completed)).length;
            const total = w.exercises.length;
            const pct = total ? Math.round((doneCount / total) * 100) : 0;
            return (
              <div key={w.id} className="ft-card-hover p-5 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <Badge variant="green">{w.category}</Badge>
                      <Badge variant="sky">{w.day_of_week}</Badge>
                    </div>
                    <h3 className="text-lg font-extrabold text-white">{w.title}</h3>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-3 flex-wrap">
                      <span>Client: <strong className="text-slate-200">{w.client_name}</strong></span>
                      <span>Coach: <strong className="text-neon-400">{w.coach_name}</strong></span>
                      <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3" /> {formatDate(w.workout_date)}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> {w.duration_minutes} min</span>
                    </p>
                  </div>
                  {canEdit && (
                    <div className="flex gap-1.5 shrink-0">
                      <button onClick={() => openEdit(w)} className="ft-btn-secondary p-2" title="Edit Workout">
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => setDeleteTarget(w)} className="ft-btn-danger p-2" title="Delete Workout">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {w.instructions && (
                  <p className="text-xs text-slate-300 bg-obsidian-900 border border-obsidian-700/60 rounded-xl p-3 leading-relaxed">
                    {w.instructions}
                  </p>
                )}

                {/* Completion Progress Bar */}
                <div>
                  <div className="flex items-center justify-between text-[11px] font-semibold mb-1.5">
                    <span className="text-slate-400">Session Completion</span>
                    <span className="text-neon-400">{doneCount}/{total} Exercises ({pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-obsidian-900 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-neon-500 to-lime-400 transition-all duration-300" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <div className="space-y-2">
                  {w.exercises.map((ex) => {
                    const done = Boolean(ex.completed);
                    return (
                      <div
                        key={ex.id}
                        className={`flex items-start justify-between gap-3 p-3 rounded-xl border transition-colors ${
                          done ? 'bg-neon-500/8 border-neon-500/35' : 'bg-obsidian-900 border-obsidian-700/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => ex.id && toggleExercise(ex.id)}
                          className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                        >
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-neon-400 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <p className={`text-sm font-bold ${done ? 'text-neon-300 line-through' : 'text-white'}`}>
                              {ex.exercise_name}
                            </p>
                            {ex.notes && <p className="text-[11px] text-slate-400 mt-0.5">{ex.notes}</p>}
                          </div>
                        </button>
                        <div className="text-right text-[11px] shrink-0 text-slate-300 space-y-0.5">
                          <p className="font-bold text-white">{ex.sets} × {ex.repetitions}</p>
                          <p className="text-slate-400">Rest {ex.rest_time}{ex.duration ? ` • ${ex.duration}` : ''}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Workout Plan' : 'Create Workout Plan'}
        subtitle="Changes sync instantly to the client's workout dashboard."
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="ft-label">Client *</label>
              <select
                className="ft-input"
                value={form.client_id}
                onChange={(e) => setForm({ ...form, client_id: e.target.value })}
                disabled={Boolean(editing)}
                required
              >
                <option value="">Select client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.full_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="ft-label">Workout Title *</label>
              <input className="ft-input" placeholder="Upper Body Power" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="ft-label">Category</label>
              <select className="ft-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((cat) => <option key={cat}>{cat}</option>)}
              </select>
            </div>
            <div>
              <label className="ft-label">Day of Week</label>
              <select className="ft-input" value={form.day_of_week} onChange={(e) => setForm({ ...form, day_of_week: e.target.value })}>
                {DAYS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="ft-label">Workout Date</label>
              <input type="date" className="ft-input" value={form.workout_date} onChange={(e) => setForm({ ...form, workout_date: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Duration (min)</label>
              <input type="number" min={5} className="ft-input" value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} />
            </div>
          </div>

          <div>
            <label className="ft-label">Coach Instructions</label>
            <textarea className="ft-input h-16" placeholder="Warm-up notes, RPE target, tempo cues..." value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="ft-label mb-0">Exercises</label>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, exercises: [...p.exercises, emptyExercise()] }))}
                className="text-xs font-bold text-neon-400 hover:text-neon-300 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Exercise
              </button>
            </div>
            <div className="space-y-2.5">
              {form.exercises.map((ex, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-obsidian-900 border border-obsidian-700 grid grid-cols-12 gap-2 items-center">
                  <input
                    className="ft-input col-span-12 sm:col-span-4 py-2 text-xs"
                    placeholder="Exercise name *"
                    value={ex.exercise_name}
                    onChange={(e) => updateExercise(idx, 'exercise_name', e.target.value)}
                    required
                  />
                  <input
                    type="number"
                    min={1}
                    className="ft-input col-span-3 sm:col-span-2 py-2 text-xs"
                    placeholder="Sets"
                    value={ex.sets}
                    onChange={(e) => updateExercise(idx, 'sets', Number(e.target.value))}
                  />
                  <input
                    className="ft-input col-span-4 sm:col-span-2 py-2 text-xs"
                    placeholder="Reps"
                    value={ex.repetitions}
                    onChange={(e) => updateExercise(idx, 'repetitions', e.target.value)}
                  />
                  <input
                    className="ft-input col-span-4 sm:col-span-2 py-2 text-xs"
                    placeholder="Rest (60s)"
                    value={ex.rest_time}
                    onChange={(e) => updateExercise(idx, 'rest_time', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, exercises: p.exercises.filter((_, i) => i !== idx) }))}
                    className="col-span-1 text-slate-400 hover:text-rose-400 flex justify-center"
                    disabled={form.exercises.length === 1}
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <input
                    className="ft-input col-span-12 sm:col-span-8 py-1.5 text-xs"
                    placeholder="Optional cue / notes (e.g., 2s pause at bottom)"
                    value={ex.notes}
                    onChange={(e) => updateExercise(idx, 'notes', e.target.value)}
                  />
                  <input
                    className="ft-input col-span-12 sm:col-span-4 py-1.5 text-xs"
                    placeholder="Duration (e.g., 10 min)"
                    value={ex.duration}
                    onChange={(e) => updateExercise(idx, 'duration', e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-obsidian-700/70">
            <button type="button" onClick={() => setModalOpen(false)} className="ft-btn-secondary">Cancel</button>
            <button type="submit" className="ft-btn-primary">{editing ? 'Update Plan' : 'Publish Workout Plan'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Workout Plan?"
        message={`Remove "${deleteTarget?.title}" permanently?`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
