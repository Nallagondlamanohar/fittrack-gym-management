import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  KeyRound,
  Power,
  Eye,
  Star,
  Users,
  Dumbbell,
  Award,
  Phone,
  Mail,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { CoachRecord } from '../types';
import { PageHeader, LoadingState, StatusBadge, Avatar, Modal, ConfirmDialog, EmptyState, Badge } from '../components/ui';

const emptyForm = {
  full_name: '',
  email: '',
  password: '',
  phone: '',
  avatar_url: '',
  specialization: 'Strength & Hypertrophy',
  experience_years: 3,
  bio: '',
  certifications: '',
  status: 'active' as 'active' | 'inactive',
};

export const CoachesView: React.FC = () => {
  const { syncVersion } = useAuth();
  const { notify } = useToast();
  const [coaches, setCoaches] = useState<CoachRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CoachRecord | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [detailCoach, setDetailCoach] = useState<any>(null);
  const [resetTarget, setResetTarget] = useState<CoachRecord | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CoachRecord | null>(null);

  const load = async () => {
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (statusFilter) qs.set('status', statusFilter);
    const res = await api<{ coaches: CoachRecord[] }>(`/coaches?${qs.toString()}`);
    setCoaches(res.coaches);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [search, statusFilter, syncVersion]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (c: CoachRecord) => {
    setEditing(c);
    setForm({
      full_name: c.full_name,
      email: c.email,
      password: '',
      phone: c.phone || '',
      avatar_url: c.avatar_url || '',
      specialization: c.specialization,
      experience_years: c.experience_years,
      bio: c.bio || '',
      certifications: c.certifications || '',
      status: c.status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api(`/coaches/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        notify('Coach updated successfully.');
      } else {
        await api('/coaches', { method: 'POST', body: JSON.stringify(form) });
        notify('New coach account created.');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (c: CoachRecord) => {
    const next = c.status === 'active' ? 'inactive' : 'active';
    try {
      await api(`/coaches/${c.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
      notify(`${c.full_name} marked ${next}.`);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const openDetails = async (c: CoachRecord) => {
    const res = await api(`/coaches/${c.id}`);
    setDetailCoach(res);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    try {
      await api(`/coaches/${resetTarget.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      });
      notify(`Password reset for ${resetTarget.full_name}.`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api(`/coaches/${deleteTarget.id}`, { method: 'DELETE' });
      notify('Coach account deleted.');
      setDeleteTarget(null);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Coach Management"
        subtitle="Create, activate, evaluate, and manage subordinate coaching accounts."
        actions={
          <button onClick={openCreate} className="ft-btn-primary">
            <Plus className="w-4 h-4" /> Add Coach
          </button>
        }
      />

      {/* Search & Filter */}
      <div className="ft-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            className="ft-input pl-10"
            placeholder="Search by name, email, or specialization..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="ft-input sm:w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : coaches.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="No coaches found"
          description="Add a subordinate coach to start assigning clients and delegating workout & diet plans."
          action={<button onClick={openCreate} className="ft-btn-primary"><Plus className="w-4 h-4" /> Add First Coach</button>}
        />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {coaches.map((c) => (
            <div key={c.id} className="ft-card-hover p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={c.full_name} url={c.avatar_url} size="lg" />
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-white truncate">{c.full_name}</h3>
                      <p className="text-xs text-neon-400 font-semibold truncate">{c.specialization}</p>
                      <div className="flex items-center gap-1 mt-1 text-xs text-amber-300">
                        <Star className="w-3.5 h-3.5 fill-amber-300" /> {Number(c.rating).toFixed(1)}
                        <span className="text-slate-500 ml-1">• {c.experience_years} yrs exp</span>
                      </div>
                    </div>
                  </div>
                  <StatusBadge status={c.status} />
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-400">
                  <p className="flex items-center gap-2 truncate"><Mail className="w-3.5 h-3.5 text-slate-500" /> {c.email}</p>
                  <p className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-500" /> {c.phone || 'Not provided'}</p>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4">
                  <div className="p-2.5 rounded-xl bg-obsidian-900 border border-obsidian-700/60 text-center">
                    <p className="text-lg font-extrabold text-white">{c.assigned_clients_count || 0}</p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Clients</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-obsidian-900 border border-obsidian-700/60 text-center">
                    <p className="text-lg font-extrabold text-neon-400">{c.workout_plans_count || 0}</p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Workouts</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-obsidian-900 border border-obsidian-700/60 text-center">
                    <p className="text-lg font-extrabold text-lime-400">{c.diet_plans_count || 0}</p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Diets</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-3 border-t border-obsidian-700/60">
                <button onClick={() => openDetails(c)} className="ft-btn-secondary py-1.5 px-3 text-xs flex-1">
                  <Eye className="w-3.5 h-3.5" /> Details
                </button>
                <button onClick={() => openEdit(c)} className="ft-btn-secondary py-1.5 px-2.5 text-xs" title="Edit Coach">
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => toggleStatus(c)} className="ft-btn-secondary py-1.5 px-2.5 text-xs" title="Activate/Deactivate">
                  <Power className={`w-3.5 h-3.5 ${c.status === 'active' ? 'text-neon-400' : 'text-rose-400'}`} />
                </button>
                <button onClick={() => setResetTarget(c)} className="ft-btn-secondary py-1.5 px-2.5 text-xs" title="Reset Password">
                  <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                </button>
                <button onClick={() => setDeleteTarget(c)} className="ft-btn-danger py-1.5 px-2.5 text-xs" title="Delete Coach">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Coach Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Coach Account' : 'Add New Coach'}
        subtitle="Each coach receives an independent login account scoped to their assigned clients."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="ft-label">Full Name *</label>
              <input className="ft-input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
            </div>
            <div>
              <label className="ft-label">Email Address *</label>
              <input
                type="email"
                className="ft-input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                disabled={Boolean(editing)}
                required
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {!editing && (
              <div>
                <label className="ft-label">Temporary Password *</label>
                <input
                  type="password"
                  className="ft-input"
                  minLength={6}
                  placeholder="Min 6 characters"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                />
              </div>
            )}
            <div>
              <label className="ft-label">Phone Number</label>
              <input className="ft-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Profile Image URL</label>
              <input className="ft-input" placeholder="https://..." value={form.avatar_url} onChange={(e) => setForm({ ...form, avatar_url: e.target.value })} />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="ft-label">Specialization</label>
              <input className="ft-input" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Experience (Years)</label>
              <input type="number" min={0} className="ft-input" value={form.experience_years} onChange={(e) => setForm({ ...form, experience_years: Number(e.target.value) })} />
            </div>
            <div>
              <label className="ft-label">Status</label>
              <select className="ft-input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'active' | 'inactive' })}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label className="ft-label">Certifications</label>
            <input className="ft-input" placeholder="CSCS, ACE-CPT, PN1..." value={form.certifications} onChange={(e) => setForm({ ...form, certifications: e.target.value })} />
          </div>
          <div>
            <label className="ft-label">Bio / Coaching Focus</label>
            <textarea className="ft-input h-20" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-obsidian-700/70">
            <button type="button" onClick={() => setModalOpen(false)} className="ft-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="ft-btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Coach Account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Coach Details Modal */}
      <Modal
        open={Boolean(detailCoach)}
        onClose={() => setDetailCoach(null)}
        title={detailCoach?.coach?.full_name || 'Coach Details'}
        subtitle="Performance summary & currently assigned clients"
      >
        {detailCoach && (
          <div className="space-y-5">
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-obsidian-900 border border-obsidian-700">
              <Avatar name={detailCoach.coach.full_name} url={detailCoach.coach.avatar_url} size="lg" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-bold text-white">{detailCoach.coach.full_name}</h3>
                  <StatusBadge status={detailCoach.coach.status} />
                </div>
                <p className="text-xs text-neon-400 font-semibold mt-0.5">{detailCoach.coach.specialization}</p>
                {detailCoach.coach.certifications && (
                  <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-amber-400" /> {detailCoach.coach.certifications}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Clients', val: detailCoach.stats.total_clients },
                { label: 'Workouts', val: detailCoach.stats.total_workouts },
                { label: 'Diets', val: detailCoach.stats.total_diets },
                { label: 'Completed Eval', val: detailCoach.stats.completed_assessments },
              ].map((s) => (
                <div key={s.label} className="p-3 rounded-xl bg-obsidian-900 border border-obsidian-700 text-center">
                  <p className="text-xl font-extrabold text-neon-400">{s.val}</p>
                  <p className="text-[11px] text-slate-400">{s.label}</p>
                </div>
              ))}
            </div>

            <div>
              <h4 className="text-sm font-bold text-white mb-2 flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-neon-400" /> Assigned Clients ({detailCoach.assignedClients.length})
              </h4>
              {detailCoach.assignedClients.length === 0 ? (
                <p className="text-xs text-slate-400 p-4 rounded-xl bg-obsidian-900">No clients assigned yet.</p>
              ) : (
                <div className="space-y-2">
                  {detailCoach.assignedClients.map((cl: any) => (
                    <div key={cl.id} className="flex items-center justify-between p-3 rounded-xl bg-obsidian-900 border border-obsidian-700/60">
                      <div>
                        <p className="text-sm font-semibold text-white">{cl.full_name}</p>
                        <p className="text-xs text-slate-400">{cl.fitness_goals || cl.email}</p>
                      </div>
                      <Badge variant="green">Assigned</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Reset Password Modal */}
      <Modal open={Boolean(resetTarget)} onClose={() => setResetTarget(null)} title={`Reset Password — ${resetTarget?.full_name}`} size="md">
        <form onSubmit={handleResetPassword} className="space-y-4">
          <p className="text-xs text-slate-400">All existing login sessions for this coach will be revoked immediately.</p>
          <div>
            <label className="ft-label">New Password *</label>
            <input type="password" className="ft-input" minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResetTarget(null)} className="ft-btn-secondary">Cancel</button>
            <button type="submit" className="ft-btn-primary">Reset Password</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Coach Account?"
        message={`This will permanently remove ${deleteTarget?.full_name} and unlink their login access. You can deactivate them instead to preserve history.`}
        confirmLabel="Delete Coach"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
