import React, { useEffect, useState } from 'react';
import { Star, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { api, formatDateTime } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { OwnerReview, CoachRecord, ClientRecord } from '../types';
import { PageHeader, LoadingState, StatusBadge, Modal, EmptyState, Badge } from '../components/ui';

export const OwnerReviewsView: React.FC = () => {
  const { syncVersion } = useAuth();
  const { notify } = useToast();
  const [reviews, setReviews] = useState<OwnerReview[]>([]);
  const [coaches, setCoaches] = useState<CoachRecord[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    target_type: 'coach' as 'coach' | 'client' | 'gym',
    target_id: '',
    rating: 5,
    title: '',
    comment: '',
    status: 'Open' as 'Open' | 'Reviewed' | 'Actioned',
  });

  const load = async () => {
    const [rRes, coRes, clRes] = await Promise.all([
      api<{ reviews: OwnerReview[] }>('/reviews'),
      api<{ coaches: CoachRecord[] }>('/coaches'),
      api<{ clients: ClientRecord[] }>('/clients'),
    ]);
    setReviews(rRes.reviews);
    setCoaches(coRes.coaches);
    setClients(clRes.clients);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [syncVersion]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/reviews', {
        method: 'POST',
        body: JSON.stringify({ ...form, target_id: form.target_id ? Number(form.target_id) : null }),
      });
      notify('Owner review logged.');
      setModalOpen(false);
      setForm({ target_type: 'coach', target_id: '', rating: 5, title: '', comment: '', status: 'Open' });
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const updateStatus = async (id: number, status: string) => {
    await api(`/reviews/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    notify(`Review marked ${status}.`);
    load();
  };

  const handleDelete = async (id: number) => {
    await api(`/reviews/${id}`, { method: 'DELETE' });
    notify('Review removed.');
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owner Reviews"
        subtitle="Track executive quality reviews, coach performance notes, and client follow-ups."
        actions={
          <button onClick={() => setModalOpen(true)} className="ft-btn-primary">
            <Plus className="w-4 h-4" /> Add Owner Review
          </button>
        }
      />

      {loading ? (
        <LoadingState />
      ) : reviews.length === 0 ? (
        <EmptyState
          icon={<Star className="w-6 h-6" />}
          title="No reviews logged yet"
          description="Record performance evaluations for coaches, clients, or overall gym operations."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {reviews.map((r) => (
            <div key={r.id} className="ft-card-hover p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="sky">{r.target_type}</Badge>
                      <span className="text-xs font-semibold text-neon-400">{r.target_name}</span>
                    </div>
                    <h3 className="text-base font-bold text-white">{r.title}</h3>
                  </div>
                  <StatusBadge status={r.status} />
                </div>

                <div className="flex items-center gap-1 mt-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} className={`w-4 h-4 ${n <= r.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-700'}`} />
                  ))}
                </div>
                <p className="text-sm text-slate-300 mt-3 leading-relaxed">{r.comment}</p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-obsidian-700/60">
                <span className="text-[11px] text-slate-500">{formatDateTime(r.created_at)}</span>
                <div className="flex items-center gap-2">
                  {r.status !== 'Actioned' && (
                    <button
                      onClick={() => updateStatus(r.id, r.status === 'Open' ? 'Reviewed' : 'Actioned')}
                      className="ft-btn-secondary py-1 px-2.5 text-xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-neon-400" />
                      {r.status === 'Open' ? 'Mark Reviewed' : 'Mark Actioned'}
                    </button>
                  )}
                  <button onClick={() => handleDelete(r.id)} className="ft-btn-danger py-1 px-2 text-xs">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Owner Review" size="md">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="ft-label">Target Type</label>
              <select className="ft-input" value={form.target_type} onChange={(e) => setForm({ ...form, target_type: e.target.value as any, target_id: '' })}>
                <option value="coach">Coach</option>
                <option value="client">Client</option>
                <option value="gym">Gym Operations</option>
              </select>
            </div>
            <div>
              <label className="ft-label">Rating</label>
              <select className="ft-input" value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n} Stars</option>
                ))}
              </select>
            </div>
          </div>

          {form.target_type !== 'gym' && (
            <div>
              <label className="ft-label">Select {form.target_type}</label>
              <select className="ft-input" value={form.target_id} onChange={(e) => setForm({ ...form, target_id: e.target.value })} required>
                <option value="">Choose...</option>
                {(form.target_type === 'coach' ? coaches : clients).map((x) => (
                  <option key={x.id} value={x.id}>{x.full_name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="ft-label">Review Title *</label>
            <input className="ft-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div>
            <label className="ft-label">Detailed Notes *</label>
            <textarea className="ft-input h-24" value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} required />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="ft-btn-secondary">Cancel</button>
            <button type="submit" className="ft-btn-primary">Save Review</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
