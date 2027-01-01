import React, { useEffect, useState } from 'react';
import { Utensils, Plus, Edit3, Trash2, Flame, AlertTriangle, Sparkles } from 'lucide-react';
import { api, formatDateTime } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { DietPlan, ClientRecord } from '../types';
import { PageHeader, LoadingState, Modal, EmptyState, Badge, ConfirmDialog } from '../components/ui';

const emptyDiet = {
  client_id: '',
  title: 'Daily Nutrition Plan',
  breakfast: '',
  morning_snack: '',
  lunch: '',
  evening_snack: '',
  dinner: '',
  food_recommendations: '',
  dietary_restrictions: '',
  additional_instructions: '',
  target_calories: 2200,
  protein_g: 140,
  carbs_g: 220,
  fats_g: 65,
};

export const DietsView: React.FC = () => {
  const { user, syncVersion } = useAuth();
  const { notify } = useToast();
  const canEdit = user?.role === 'HEAD_COACH' || user?.role === 'COACH';

  const [diets, setDiets] = useState<DietPlan[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DietPlan | null>(null);
  const [form, setForm] = useState(emptyDiet);
  const [deleteTarget, setDeleteTarget] = useState<DietPlan | null>(null);

  const load = async () => {
    const [dRes, cRes] = await Promise.all([
      api<{ diets: DietPlan[] }>('/diets'),
      canEdit ? api<{ clients: ClientRecord[] }>('/clients') : Promise.resolve({ clients: [] }),
    ]);
    setDiets(dRes.diets);
    setClients(cRes.clients);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [syncVersion]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyDiet, client_id: clients[0]?.id ? String(clients[0].id) : '' });
    setModalOpen(true);
  };

  const openEdit = (d: DietPlan) => {
    setEditing(d);
    setForm({
      client_id: String(d.client_id),
      title: d.title,
      breakfast: d.breakfast,
      morning_snack: d.morning_snack,
      lunch: d.lunch,
      evening_snack: d.evening_snack,
      dinner: d.dinner,
      food_recommendations: d.food_recommendations,
      dietary_restrictions: d.dietary_restrictions,
      additional_instructions: d.additional_instructions,
      target_calories: d.target_calories,
      protein_g: d.protein_g,
      carbs_g: d.carbs_g,
      fats_g: d.fats_g,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api(`/diets/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        notify('Diet plan updated & synced live!');
      } else {
        await api('/diets', { method: 'POST', body: JSON.stringify({ ...form, client_id: Number(form.client_id) }) });
        notify('Diet plan published to client dashboard!');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api(`/diets/${deleteTarget.id}`, { method: 'DELETE' });
    notify('Diet plan deleted.');
    setDeleteTarget(null);
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={user?.role === 'CLIENT' ? 'My Diet Plan' : 'Diet Management'}
        subtitle={
          user?.role === 'CLIENT'
            ? 'Your personalized meal structure, macros, recommendations, and restrictions.'
            : 'Design and update full daily nutrition plans synced live to client portals.'
        }
        actions={
          canEdit && (
            <button onClick={openCreate} className="ft-btn-primary" disabled={clients.length === 0}>
              <Plus className="w-4 h-4" /> Create Diet Plan
            </button>
          )
        }
      />

      {loading ? (
        <LoadingState />
      ) : diets.length === 0 ? (
        <EmptyState
          icon={<Utensils className="w-6 h-6" />}
          title="No diet plans available"
          description={canEdit ? 'Create a nutrition plan for your assigned client.' : 'Your coach will publish your personalized meal plan shortly.'}
        />
      ) : (
        <div className="grid xl:grid-cols-2 gap-5">
          {diets.map((d) => (
            <div key={d.id} className="ft-card-hover p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge variant="green">Nutrition Plan</Badge>
                  <h3 className="text-lg font-extrabold text-white mt-1.5">{d.title}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Client: <strong className="text-slate-200">{d.client_name}</strong> • Coach:{' '}
                    <strong className="text-neon-400">{d.coach_name}</strong>
                  </p>
                </div>
                {canEdit && (
                  <div className="flex gap-1.5">
                    <button onClick={() => openEdit(d)} className="ft-btn-secondary p-2"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setDeleteTarget(d)} className="ft-btn-danger p-2"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                )}
              </div>

              {/* Macros Bar */}
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: 'Calories', val: `${d.target_calories}`, cls: 'text-neon-400', icon: <Flame className="w-3 h-3" /> },
                  { label: 'Protein', val: `${d.protein_g}g`, cls: 'text-sky-400' },
                  { label: 'Carbs', val: `${d.carbs_g}g`, cls: 'text-amber-400' },
                  { label: 'Fats', val: `${d.fats_g}g`, cls: 'text-rose-400' },
                ].map((m) => (
                  <div key={m.label} className="p-2.5 rounded-xl bg-obsidian-900 border border-obsidian-700/60 text-center">
                    <p className={`text-sm font-extrabold ${m.cls}`}>{m.val}</p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">{m.label}</p>
                  </div>
                ))}
              </div>

              {/* Meals */}
              <div className="space-y-2">
                {[
                  ['Breakfast', d.breakfast],
                  ['Morning Snack', d.morning_snack],
                  ['Lunch', d.lunch],
                  ['Evening Snack', d.evening_snack],
                  ['Dinner', d.dinner],
                ].map(([meal, desc]) =>
                  desc ? (
                    <div key={String(meal)} className="p-3 rounded-xl bg-obsidian-900 border border-obsidian-700/60">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-neon-400">{meal}</p>
                      <p className="text-xs text-slate-200 mt-1 leading-relaxed">{desc}</p>
                    </div>
                  ) : null
                )}
              </div>

              {(d.food_recommendations || d.dietary_restrictions || d.additional_instructions) && (
                <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                  {d.food_recommendations && (
                    <div className="p-3 rounded-xl bg-neon-500/8 border border-neon-500/25">
                      <p className="font-bold text-neon-400 flex items-center gap-1 mb-1">
                        <Sparkles className="w-3.5 h-3.5" /> Recommended Foods
                      </p>
                      <p className="text-slate-300">{d.food_recommendations}</p>
                    </div>
                  )}
                  {d.dietary_restrictions && (
                    <div className="p-3 rounded-xl bg-amber-500/8 border border-amber-500/25">
                      <p className="font-bold text-amber-300 flex items-center gap-1 mb-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> Restrictions
                      </p>
                      <p className="text-slate-300">{d.dietary_restrictions}</p>
                    </div>
                  )}
                  {d.additional_instructions && (
                    <div className="sm:col-span-2 p-3 rounded-xl bg-obsidian-900 border border-obsidian-700">
                      <p className="font-bold text-slate-300 mb-1">Coach Instructions</p>
                      <p className="text-slate-400">{d.additional_instructions}</p>
                    </div>
                  )}
                </div>
              )}

              <p className="text-[10px] text-slate-500 text-right">Last updated: {formatDateTime(d.updated_at)}</p>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Diet Plan' : 'Create Diet Plan'} size="xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="ft-label">Client *</label>
              <select className="ft-input" value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value })} disabled={Boolean(editing)} required>
                <option value="">Select client...</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
              </select>
            </div>
            <div>
              <label className="ft-label">Plan Title</label>
              <input className="ft-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="ft-label">Calories (kcal)</label>
              <input type="number" className="ft-input" value={form.target_calories} onChange={(e) => setForm({ ...form, target_calories: Number(e.target.value) })} />
            </div>
            <div>
              <label className="ft-label">Protein (g)</label>
              <input type="number" className="ft-input" value={form.protein_g} onChange={(e) => setForm({ ...form, protein_g: Number(e.target.value) })} />
            </div>
            <div>
              <label className="ft-label">Carbs (g)</label>
              <input type="number" className="ft-input" value={form.carbs_g} onChange={(e) => setForm({ ...form, carbs_g: Number(e.target.value) })} />
            </div>
            <div>
              <label className="ft-label">Fats (g)</label>
              <input type="number" className="ft-input" value={form.fats_g} onChange={(e) => setForm({ ...form, fats_g: Number(e.target.value) })} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="ft-label">Breakfast *</label>
              <textarea className="ft-input h-16" value={form.breakfast} onChange={(e) => setForm({ ...form, breakfast: e.target.value })} required />
            </div>
            <div>
              <label className="ft-label">Morning Snack</label>
              <textarea className="ft-input h-16" value={form.morning_snack} onChange={(e) => setForm({ ...form, morning_snack: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Lunch</label>
              <textarea className="ft-input h-16" value={form.lunch} onChange={(e) => setForm({ ...form, lunch: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Evening Snack</label>
              <textarea className="ft-input h-16" value={form.evening_snack} onChange={(e) => setForm({ ...form, evening_snack: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="ft-label">Dinner</label>
              <textarea className="ft-input h-16" value={form.dinner} onChange={(e) => setForm({ ...form, dinner: e.target.value })} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="ft-label">Food Recommendations</label>
              <input className="ft-input" value={form.food_recommendations} onChange={(e) => setForm({ ...form, food_recommendations: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Dietary Restrictions</label>
              <input className="ft-input" value={form.dietary_restrictions} onChange={(e) => setForm({ ...form, dietary_restrictions: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="ft-label">Additional Instructions</label>
            <textarea className="ft-input h-16" value={form.additional_instructions} onChange={(e) => setForm({ ...form, additional_instructions: e.target.value })} />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-obsidian-700/70">
            <button type="button" onClick={() => setModalOpen(false)} className="ft-btn-secondary">Cancel</button>
            <button type="submit" className="ft-btn-primary">{editing ? 'Save Changes' : 'Publish Diet Plan'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Diet Plan?"
        message={`Remove "${deleteTarget?.title}" permanently?`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
