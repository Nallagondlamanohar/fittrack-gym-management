import React, { useEffect, useState } from 'react';
import { ClipboardCheck, Plus, MessageSquareText } from 'lucide-react';
import { api, formatDate } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { AssessmentRecord, ClientRecord } from '../types';
import { PageHeader, LoadingState, StatusBadge, Modal, EmptyState } from '../components/ui';

export const AssessmentsView: React.FC = () => {
  const { user, syncVersion } = useAuth();
  const { notify } = useToast();
  const isStaff = user?.role === 'HEAD_COACH' || user?.role === 'COACH';

  const [assessments, setAssessments] = useState<AssessmentRecord[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    client_id: '',
    assessment_date: new Date().toISOString().slice(0, 10),
    fitness_goals: '',
    training_experience: '',
    fitness_activity: '',
    weight_kg: '',
    body_fat_pct: '',
    progress_notes: '',
  });

  const [reviewTarget, setReviewTarget] = useState<AssessmentRecord | null>(null);
  const [reviewStatus, setReviewStatus] = useState<'Pending' | 'In Review' | 'Completed'>('In Review');
  const [reviewComments, setReviewComments] = useState('');

  const load = async () => {
    const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
    const [aRes, cRes] = await Promise.all([
      api<{ assessments: AssessmentRecord[] }>(`/assessments${qs}`),
      isStaff ? api<{ clients: ClientRecord[] }>('/clients') : Promise.resolve({ clients: [] }),
    ]);
    setAssessments(aRes.assessments);
    setClients(cRes.clients);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [statusFilter, syncVersion]);

  const handleSubmitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/assessments', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          client_id: user?.role === 'CLIENT' ? user.client_id : Number(form.client_id),
        }),
      });
      notify('Fitness assessment submitted!');
      setCreateOpen(false);
      setForm({
        client_id: '',
        assessment_date: new Date().toISOString().slice(0, 10),
        fitness_goals: '',
        training_experience: '',
        fitness_activity: '',
        weight_kg: '',
        body_fat_pct: '',
        progress_notes: '',
      });
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleReviewSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    try {
      await api(`/assessments/${reviewTarget.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: reviewStatus, coach_comments: reviewComments }),
      });
      notify(`Assessment marked ${reviewStatus}.`);
      setReviewTarget(null);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={user?.role === 'CLIENT' ? 'Fitness Assessments' : 'Assessment Management'}
        subtitle="Track Pending, In Review, and Completed client fitness evaluations."
        actions={
          <button onClick={() => setCreateOpen(true)} className="ft-btn-primary">
            <Plus className="w-4 h-4" /> Submit Assessment
          </button>
        }
      />

      <div className="flex gap-2 flex-wrap">
        {['', 'Pending', 'In Review', 'Completed'].map((st) => (
          <button
            key={st || 'all'}
            onClick={() => setStatusFilter(st)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
              statusFilter === st
                ? 'bg-neon-500 text-obsidian-950 border-neon-500'
                : 'bg-obsidian-850 text-slate-300 border-obsidian-700 hover:border-obsidian-600'
            }`}
          >
            {st || 'All Assessments'}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState />
      ) : assessments.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="w-6 h-6" />}
          title="No assessments found"
          description="Submit a fitness assessment to evaluate goals, body metrics, and progress."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {assessments.map((a) => (
            <div key={a.id} className="ft-card-hover p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-white">{a.client_name}</h3>
                    <p className="text-xs text-slate-400">
                      {formatDate(a.assessment_date)} • Coach: <span className="text-neon-400">{a.coach_name || 'Unassigned'}</span>
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>

                <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
                  <div className="p-2.5 rounded-xl bg-obsidian-900 border border-obsidian-700/60">
                    <p className="text-[10px] uppercase text-slate-500 font-bold">Weight / Body Fat</p>
                    <p className="text-white font-semibold mt-0.5">
                      {a.weight_kg ? `${a.weight_kg} kg` : '—'} • {a.body_fat_pct ? `${a.body_fat_pct}%` : '—'}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-obsidian-900 border border-obsidian-700/60">
                    <p className="text-[10px] uppercase text-slate-500 font-bold">Experience</p>
                    <p className="text-white font-semibold mt-0.5 truncate">{a.training_experience || '—'}</p>
                  </div>
                </div>

                <div className="mt-3 space-y-2 text-xs">
                  <div>
                    <span className="text-slate-500 font-bold uppercase text-[10px]">Goals: </span>
                    <span className="text-slate-200">{a.fitness_goals || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-bold uppercase text-[10px]">Activity: </span>
                    <span className="text-slate-300">{a.fitness_activity || '—'}</span>
                  </div>
                  {a.progress_notes && (
                    <p className="p-2.5 rounded-xl bg-obsidian-900 text-slate-300 leading-relaxed">{a.progress_notes}</p>
                  )}
                  {a.coach_comments && (
                    <div className="p-2.5 rounded-xl bg-neon-500/10 border border-neon-500/25 text-neon-200">
                      <span className="font-bold text-neon-400">Coach Feedback: </span>
                      {a.coach_comments}
                    </div>
                  )}
                </div>
              </div>

              {isStaff && (
                <div className="flex justify-end pt-3 border-t border-obsidian-700/60">
                  <button
                    onClick={() => {
                      setReviewTarget(a);
                      setReviewStatus(a.status);
                      setReviewComments(a.coach_comments || '');
                    }}
                    className="ft-btn-secondary py-1.5 px-3 text-xs"
                  >
                    <MessageSquareText className="w-3.5 h-3.5 text-neon-400" /> Review & Comment
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Submit Assessment Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Submit Fitness Assessment">
        <form onSubmit={handleSubmitAssessment} className="space-y-4">
          {isStaff && (
            <div>
              <label className="ft-label">Client *</label>
              <select className="ft-input" value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value })} required>
                <option value="">Select client...</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
              </select>
            </div>
          )}
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="ft-label">Assessment Date</label>
              <input type="date" className="ft-input" value={form.assessment_date} onChange={(e) => setForm({ ...form, assessment_date: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Weight (kg)</label>
              <input type="number" step="0.1" className="ft-input" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Body Fat (%)</label>
              <input type="number" step="0.1" className="ft-input" value={form.body_fat_pct} onChange={(e) => setForm({ ...form, body_fat_pct: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="ft-label">Fitness Goals *</label>
            <input className="ft-input" value={form.fitness_goals} onChange={(e) => setForm({ ...form, fitness_goals: e.target.value })} required />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="ft-label">Training Experience</label>
              <input className="ft-input" placeholder="e.g., 1.5 years" value={form.training_experience} onChange={(e) => setForm({ ...form, training_experience: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Current Activity</label>
              <input className="ft-input" placeholder="e.g., 4x lifting + walking" value={form.fitness_activity} onChange={(e) => setForm({ ...form, fitness_activity: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="ft-label">Progress Notes</label>
            <textarea className="ft-input h-20" value={form.progress_notes} onChange={(e) => setForm({ ...form, progress_notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="ft-btn-secondary">Cancel</button>
            <button type="submit" className="ft-btn-primary">Submit Assessment</button>
          </div>
        </form>
      </Modal>

      {/* Coach / Head Coach Review Modal */}
      <Modal open={Boolean(reviewTarget)} onClose={() => setReviewTarget(null)} title={`Review Assessment — ${reviewTarget?.client_name}`} size="md">
        <form onSubmit={handleReviewSave} className="space-y-4">
          <div>
            <label className="ft-label">Assessment Status</label>
            <select className="ft-input" value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value as any)}>
              <option value="Pending">Pending</option>
              <option value="In Review">In Review</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
          <div>
            <label className="ft-label">Coach Comments / Next Steps</label>
            <textarea className="ft-input h-28" value={reviewComments} onChange={(e) => setReviewComments(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReviewTarget(null)} className="ft-btn-secondary">Cancel</button>
            <button type="submit" className="ft-btn-primary">Save Review</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
