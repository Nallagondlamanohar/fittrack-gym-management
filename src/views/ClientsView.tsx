import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  UserPlus,
  Eye,
  History,
  Power,
  Dumbbell,
  Utensils,
  ClipboardCheck,
} from 'lucide-react';
import { api, formatDate, formatDateTime } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { ClientRecord, CoachRecord } from '../types';
import { PageHeader, LoadingState, StatusBadge, Avatar, Modal, ConfirmDialog, EmptyState, Badge } from '../components/ui';

const todayIso = () => new Date().toISOString().slice(0, 10);
const nextMonthIso = () => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

const initialClientForm = {
  full_name: '',
  email: '',
  password: '',
  phone: '',
  avatar_url: '',
  date_of_birth: '',
  gender: 'Male',
  address: '',
  fitness_goals: '',
  fitness_experience: 'Beginner',
  workout_preferences: '',
  training_schedule: '',
  dietary_preferences: '',
  emergency_contact: '',
  height_cm: '',
  weight_kg: '',
  target_weight_kg: '',
  target_calories: 2200,
  target_steps: 10000,
  target_water_ml: 3000,
  membership_type: 'Monthly Standard',
  membership_start: todayIso(),
  membership_end: nextMonthIso(),
  membership_status: 'active',
  membership_price: 4500,
  status: 'active' as 'active' | 'inactive',
  assigned_coach_id: '',
};

export const ClientsView: React.FC = () => {
  const { user, syncVersion } = useAuth();
  const { notify } = useToast();
  const isOwner = user?.role === 'HEAD_COACH';

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [coaches, setCoaches] = useState<CoachRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [coachFilter, setCoachFilter] = useState('');

  // Registration/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'personal' | 'fitness' | 'membership'>('personal');
  const [editing, setEditing] = useState<ClientRecord | null>(null);
  const [form, setForm] = useState(initialClientForm);
  const [saving, setSaving] = useState(false);

  // Assign Modal
  const [assignTarget, setAssignTarget] = useState<ClientRecord | null>(null);
  const [assignCoachId, setAssignCoachId] = useState('');
  const [assignReason, setAssignReason] = useState('Assigned by Head Coach');

  // Detail Modal
  const [detailData, setDetailData] = useState<any>(null);

  // Delete Confirm
  const [deleteTarget, setDeleteTarget] = useState<ClientRecord | null>(null);

  const load = async () => {
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (statusFilter) qs.set('status', statusFilter);
    if (isOwner && coachFilter) qs.set('coachId', coachFilter);
    const [cRes, coRes] = await Promise.all([
      api<{ clients: ClientRecord[] }>(`/clients?${qs.toString()}`),
      isOwner ? api<{ coaches: CoachRecord[] }>('/coaches') : Promise.resolve({ coaches: [] }),
    ]);
    setClients(cRes.clients);
    setCoaches(coRes.coaches);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [search, statusFilter, coachFilter, syncVersion]);

  const openCreate = () => {
    setEditing(null);
    setModalTab('personal');
    setForm(initialClientForm);
    setModalOpen(true);
  };

  const openEdit = (c: ClientRecord) => {
    setEditing(c);
    setModalTab('personal');
    setForm({
      full_name: c.full_name,
      email: c.email,
      password: '',
      phone: c.phone || '',
      avatar_url: c.avatar_url || '',
      date_of_birth: c.date_of_birth || '',
      gender: c.gender || 'Male',
      address: c.address || '',
      fitness_goals: c.fitness_goals || '',
      fitness_experience: c.fitness_experience || 'Beginner',
      workout_preferences: c.workout_preferences || '',
      training_schedule: c.training_schedule || '',
      dietary_preferences: c.dietary_preferences || '',
      emergency_contact: c.emergency_contact || '',
      height_cm: c.height_cm ? String(c.height_cm) : '',
      weight_kg: c.weight_kg ? String(c.weight_kg) : '',
      target_weight_kg: c.target_weight_kg ? String(c.target_weight_kg) : '',
      target_calories: c.target_calories || 2200,
      target_steps: c.target_steps || 10000,
      target_water_ml: c.target_water_ml || 3000,
      membership_type: c.membership_type || 'Monthly Standard',
      membership_start: c.membership_start || todayIso(),
      membership_end: c.membership_end || nextMonthIso(),
      membership_status: c.membership_status || 'active',
      membership_price: c.membership_price || 0,
      status: c.status,
      assigned_coach_id: c.assigned_coach_id ? String(c.assigned_coach_id) : '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api(`/clients/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        notify('Client profile updated.');
      } else {
        await api('/clients', {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            assigned_coach_id: form.assigned_coach_id ? Number(form.assigned_coach_id) : null,
          }),
        });
        notify('Client registered and synced to database!');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget) return;
    try {
      await api(`/clients/${assignTarget.id}/assign`, {
        method: 'POST',
        body: JSON.stringify({
          coach_id: assignCoachId ? Number(assignCoachId) : null,
          reason: assignReason,
        }),
      });
      notify(
        assignCoachId
          ? `${assignTarget.full_name} assigned! Synced immediately to coach dashboard.`
          : `${assignTarget.full_name} unassigned.`
      );
      setAssignTarget(null);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const openDetails = async (c: ClientRecord) => {
    const res = await api(`/clients/${c.id}`);
    setDetailData(res);
  };

  const toggleStatus = async (c: ClientRecord) => {
    const next = c.status === 'active' ? 'inactive' : 'active';
    await api(`/clients/${c.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
    notify(`${c.full_name} marked ${next}.`);
    load();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api(`/clients/${deleteTarget.id}`, { method: 'DELETE' });
    notify('Client deleted.');
    setDeleteTarget(null);
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isOwner ? 'Client Management & Assignments' : 'My Assigned Clients'}
        subtitle={
          isOwner
            ? 'Register clients, manage memberships, and assign/reassign them to coaches with full history.'
            : 'View and monitor only the clients actively assigned to your coaching roster.'
        }
        actions={
          isOwner && (
            <button onClick={openCreate} className="ft-btn-primary">
              <Plus className="w-4 h-4" /> Register Client
            </button>
          )
        }
      />

      {/* Search & Filter */}
      <div className="ft-card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            className="ft-input pl-10"
            placeholder="Search client name, email, phone, or fitness goal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="ft-input md:w-40" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        {isOwner && (
          <select className="ft-input md:w-52" value={coachFilter} onChange={(e) => setCoachFilter(e.target.value)}>
            <option value="">All Coaches</option>
            <option value="unassigned">Unassigned Only</option>
            {coaches.map((co) => (
              <option key={co.id} value={co.id}>{co.full_name}</option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <LoadingState />
      ) : clients.length === 0 ? (
        <EmptyState
          icon={<UserPlus className="w-6 h-6" />}
          title={isOwner ? 'No clients matched' : 'No clients assigned yet'}
          description={
            isOwner
              ? 'Register a new client and assign them to an active coach.'
              : 'Once the Head Coach assigns a client to you, they will appear here automatically in real time.'
          }
          action={isOwner ? <button onClick={openCreate} className="ft-btn-primary"><Plus className="w-4 h-4" /> Register Client</button> : undefined}
        />
      ) : (
        <div className="ft-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-obsidian-900/80 border-b border-obsidian-700 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Client</th>
                  <th className="px-3 py-3">Goals & Level</th>
                  {isOwner && <th className="px-3 py-3">Assigned Coach</th>}
                  <th className="px-3 py-3">Membership</th>
                  <th className="px-3 py-3">Plans</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-obsidian-700/50">
                {clients.map((c) => (
                  <tr key={c.id} className="hover:bg-obsidian-800/40 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={c.full_name} url={c.avatar_url} size="md" />
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">{c.full_name}</p>
                          <p className="text-xs text-slate-400 truncate max-w-[170px]">{c.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 max-w-[180px]">
                      <p className="text-xs text-slate-200 line-clamp-2">{c.fitness_goals || '—'}</p>
                      <div className="mt-1"><Badge variant="slate">{c.fitness_experience}</Badge></div>
                    </td>
                    {isOwner && (
                      <td className="px-3 py-3 whitespace-nowrap">
                        {c.assigned_coach_name ? (
                          <div>
                            <p className="text-xs font-bold text-neon-400">{c.assigned_coach_name}</p>
                            <p className="text-[10px] text-slate-500 max-w-[135px] truncate">{c.assigned_coach_specialization}</p>
                          </div>
                        ) : (
                          <Badge variant="amber">Unassigned</Badge>
                        )}
                      </td>
                    )}
                    <td className="px-3 py-3 whitespace-nowrap">
                      <p className="text-xs font-semibold text-white">{c.membership_type || 'Standard'}</p>
                      <p className="text-[11px] text-slate-400">Ends {formatDate(c.membership_end)}</p>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-xs text-slate-300">
                        <span title="Workouts" className="inline-flex items-center gap-1"><Dumbbell className="w-3.5 h-3.5 text-neon-400" /> {c.workout_plans_count || 0}</span>
                        <span title="Diets" className="inline-flex items-center gap-1"><Utensils className="w-3.5 h-3.5 text-lime-400" /> {c.diet_plans_count || 0}</span>
                        <span title="Pending Assessments" className="inline-flex items-center gap-1"><ClipboardCheck className="w-3.5 h-3.5 text-amber-400" /> {c.pending_assessments_count || 0}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap"><StatusBadge status={c.status} /></td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openDetails(c)} className="ft-btn-secondary py-1.5 px-2 text-xs" title="Complete Profile">
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {isOwner && (
                          <>
                            <button
                              onClick={() => {
                                setAssignTarget(c);
                                setAssignCoachId(c.assigned_coach_id ? String(c.assigned_coach_id) : '');
                                setAssignReason(c.assigned_coach_id ? 'Reassigned by Head Coach' : 'Initial assignment');
                              }}
                              className="ft-btn-primary py-1.5 px-2 text-xs"
                              title="Assign / Reassign Coach"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => openEdit(c)} className="ft-btn-secondary py-1.5 px-2 text-xs" title="Edit Client">
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => toggleStatus(c)} className="ft-btn-secondary py-1.5 px-2 text-xs" title="Activate/Deactivate">
                              <Power className={`w-3.5 h-3.5 ${c.status === 'active' ? 'text-neon-400' : 'text-rose-400'}`} />
                            </button>
                            <button onClick={() => setDeleteTarget(c)} className="ft-btn-danger py-1.5 px-2 text-xs" title="Delete Client">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3-Tab Registration / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Client — ${editing.full_name}` : 'Register New Client'}
        subtitle="Complete personal, fitness, and membership details. Optionally assign a coach immediately."
        size="xl"
      >
        <div className="flex gap-2 mb-5 border-b border-obsidian-700/70 pb-3 overflow-x-auto">
          {[
            { id: 'personal', label: '1. Personal Details' },
            { id: 'fitness', label: '2. Fitness Details' },
            { id: 'membership', label: '3. Membership & Coach' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setModalTab(t.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                modalTab === t.id ? 'bg-neon-500 text-obsidian-950' : 'bg-obsidian-900 text-slate-300 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {modalTab === 'personal' && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="ft-label">Full Name *</label>
                <input className="ft-input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
              </div>
              <div>
                <label className="ft-label">Email Address *</label>
                <input type="email" className="ft-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} disabled={Boolean(editing)} required />
              </div>
              {!editing && (
                <div>
                  <label className="ft-label">Initial Password *</label>
                  <input type="password" className="ft-input" minLength={6} placeholder="Min 6 chars" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
                </div>
              )}
              <div>
                <label className="ft-label">Phone Number</label>
                <input className="ft-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <label className="ft-label">Date of Birth</label>
                <input type="date" className="ft-input" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} />
              </div>
              <div>
                <label className="ft-label">Gender</label>
                <select className="ft-input" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option>Male</option>
                  <option>Female</option>
                  <option>Other</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="ft-label">Address</label>
                <input className="ft-input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="ft-label">Profile Photo URL</label>
                <input className="ft-input" placeholder="https://..." value={form.avatar_url} onChange={(e) => setForm({ ...form, avatar_url: e.target.value })} />
              </div>
            </div>
          )}

          {modalTab === 'fitness' && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="ft-label">Fitness Goals</label>
                <input className="ft-input" placeholder="Fat loss, hypertrophy, marathon prep..." value={form.fitness_goals} onChange={(e) => setForm({ ...form, fitness_goals: e.target.value })} />
              </div>
              <div>
                <label className="ft-label">Fitness Experience</label>
                <select className="ft-input" value={form.fitness_experience} onChange={(e) => setForm({ ...form, fitness_experience: e.target.value })}>
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                </select>
              </div>
              <div>
                <label className="ft-label">Workout Preferences</label>
                <input className="ft-input" placeholder="Strength, HIIT, Functional..." value={form.workout_preferences} onChange={(e) => setForm({ ...form, workout_preferences: e.target.value })} />
              </div>
              <div>
                <label className="ft-label">Training Schedule</label>
                <input className="ft-input" placeholder="Mon, Wed, Fri - 6:30 AM" value={form.training_schedule} onChange={(e) => setForm({ ...form, training_schedule: e.target.value })} />
              </div>
              <div>
                <label className="ft-label">Dietary Preferences</label>
                <input className="ft-input" placeholder="Vegetarian, High Protein, Vegan..." value={form.dietary_preferences} onChange={(e) => setForm({ ...form, dietary_preferences: e.target.value })} />
              </div>
              <div>
                <label className="ft-label">Height (cm) / Weight (kg) / Target (kg)</label>
                <div className="grid grid-cols-3 gap-2">
                  <input type="number" className="ft-input" placeholder="cm" value={form.height_cm} onChange={(e) => setForm({ ...form, height_cm: e.target.value })} />
                  <input type="number" step="0.1" className="ft-input" placeholder="kg" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} />
                  <input type="number" step="0.1" className="ft-input" placeholder="goal" value={form.target_weight_kg} onChange={(e) => setForm({ ...form, target_weight_kg: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="ft-label">Emergency Contact</label>
                <input className="ft-input" placeholder="Name & Phone" value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} />
              </div>
            </div>
          )}

          {modalTab === 'membership' && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="ft-label">Membership Type</label>
                <select className="ft-input" value={form.membership_type} onChange={(e) => setForm({ ...form, membership_type: e.target.value })}>
                  <option>Monthly Standard</option>
                  <option>Quarterly Elite</option>
                  <option>Half-Yearly Pro</option>
                  <option>Annual Pro</option>
                </select>
              </div>
              <div>
                <label className="ft-label">Membership Price (₹)</label>
                <input type="number" className="ft-input" value={form.membership_price} onChange={(e) => setForm({ ...form, membership_price: Number(e.target.value) })} />
              </div>
              <div>
                <label className="ft-label">Start Date</label>
                <input type="date" className="ft-input" value={form.membership_start} onChange={(e) => setForm({ ...form, membership_start: e.target.value })} />
              </div>
              <div>
                <label className="ft-label">End Date</label>
                <input type="date" className="ft-input" value={form.membership_end} onChange={(e) => setForm({ ...form, membership_end: e.target.value })} />
              </div>
              <div>
                <label className="ft-label">Membership Status</label>
                <select className="ft-input" value={form.membership_status} onChange={(e) => setForm({ ...form, membership_status: e.target.value })}>
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="expired">Expired</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="ft-label">Account Status</label>
                <select className="ft-input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as any })}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              {!editing && (
                <div className="sm:col-span-2">
                  <label className="ft-label">Assign to Coach (Optional — can assign later)</label>
                  <select className="ft-input" value={form.assigned_coach_id} onChange={(e) => setForm({ ...form, assigned_coach_id: e.target.value })}>
                    <option value="">— Leave Unassigned —</option>
                    {coaches.filter((c) => c.status === 'active').map((co) => (
                      <option key={co.id} value={co.id}>
                        {co.full_name} — {co.specialization}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-between gap-2.5 pt-4 border-t border-obsidian-700/70">
            <div className="flex gap-2">
              {modalTab !== 'personal' && (
                <button
                  type="button"
                  onClick={() => setModalTab(modalTab === 'membership' ? 'fitness' : 'personal')}
                  className="ft-btn-secondary"
                >
                  Previous
                </button>
              )}
              {modalTab !== 'membership' && (
                <button
                  type="button"
                  onClick={() => setModalTab(modalTab === 'personal' ? 'fitness' : 'membership')}
                  className="ft-btn-secondary"
                >
                  Next Step
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="ft-btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="ft-btn-primary">
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Register Client'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Assign / Reassign Coach Modal */}
      <Modal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title={`Assign Coach — ${assignTarget?.full_name}`}
        subtitle="Assignment history is preserved automatically and syncs live to both dashboards."
        size="md"
      >
        <form onSubmit={handleAssign} className="space-y-4">
          <div>
            <label className="ft-label">Select Available Coach</label>
            <select className="ft-input" value={assignCoachId} onChange={(e) => setAssignCoachId(e.target.value)}>
              <option value="">— Unassign Client —</option>
              {coaches
                .filter((c) => c.status === 'active')
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.specialization} • {c.assigned_clients_count || 0} clients)
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="ft-label">Assignment Note / Reason</label>
            <input className="ft-input" value={assignReason} onChange={(e) => setAssignReason(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAssignTarget(null)} className="ft-btn-secondary">Cancel</button>
            <button type="submit" className="ft-btn-primary">Save Assignment</button>
          </div>
        </form>
      </Modal>

      {/* Complete Client Profile Modal */}
      <Modal
        open={Boolean(detailData)}
        onClose={() => setDetailData(null)}
        title={detailData?.client?.full_name || 'Client Profile'}
        subtitle="Complete profile, fitness details, membership & coach assignment history"
        size="xl"
      >
        {detailData && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-obsidian-900 border border-obsidian-700">
              <div className="flex items-center gap-3.5">
                <Avatar name={detailData.client.full_name} url={detailData.client.avatar_url} size="lg" />
                <div>
                  <h3 className="text-lg font-bold text-white">{detailData.client.full_name}</h3>
                  <p className="text-xs text-slate-400">{detailData.client.email} • {detailData.client.phone}</p>
                  <p className="text-xs text-neon-400 font-semibold mt-0.5">
                    Coach: {detailData.client.assigned_coach_name || 'Unassigned'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={detailData.client.status} />
                <Badge variant="sky">{detailData.client.membership_type}</Badge>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {[
                ['Goals', detailData.client.fitness_goals],
                ['Experience', detailData.client.fitness_experience],
                ['Workout Pref', detailData.client.workout_preferences],
                ['Schedule', detailData.client.training_schedule],
                ['Dietary Pref', detailData.client.dietary_preferences],
                ['Emergency Contact', detailData.client.emergency_contact],
                ['Height / Weight', `${detailData.client.height_cm || '—'} cm / ${detailData.client.weight_kg || '—'} kg`],
                ['Target Weight', `${detailData.client.target_weight_kg || '—'} kg`],
                ['Address', detailData.client.address],
              ].map(([k, v]) => (
                <div key={String(k)} className="p-3 rounded-xl bg-obsidian-900 border border-obsidian-700/60">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">{k}</p>
                  <p className="text-slate-200 mt-1">{v || '—'}</p>
                </div>
              ))}
            </div>

            <div>
              <h4 className="text-sm font-bold text-white mb-2 flex items-center gap-2">
                <History className="w-4 h-4 text-neon-400" /> Coach Assignment History
              </h4>
              {detailData.assignmentHistory.length === 0 ? (
                <p className="text-xs text-slate-400 p-3 rounded-xl bg-obsidian-900">No assignment records yet.</p>
              ) : (
                <div className="space-y-2">
                  {detailData.assignmentHistory.map((h: any) => (
                    <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-obsidian-900 border border-obsidian-700/60 text-xs">
                      <div>
                        <span className="font-bold text-white">{h.coach_name}</span>
                        <span className="text-slate-400 ml-2">— {h.reason}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-500">{formatDateTime(h.assigned_at)}</span>
                        <Badge variant={h.is_active ? 'green' : 'slate'}>{h.is_active ? 'Active' : 'Previous'}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Client Record?"
        message={`This permanently removes ${deleteTarget?.full_name} and all their workouts, diets, and progress records.`}
        confirmLabel="Delete Client"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
