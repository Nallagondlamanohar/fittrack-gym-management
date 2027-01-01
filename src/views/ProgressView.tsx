import React, { useEffect, useState } from 'react';
import { TrendingUp, Plus, Flame, Footprints, Droplets, Scale } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api, formatDate } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { ProgressRecord, ClientRecord } from '../types';
import { PageHeader, LoadingState, Modal } from '../components/ui';

export const ProgressView: React.FC = () => {
  const { user, syncVersion } = useAuth();
  const { notify } = useToast();
  const isStaff = user?.role === 'HEAD_COACH' || user?.role === 'COACH';

  const [records, setRecords] = useState<ProgressRecord[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [selectedClient, setSelectedClient] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    client_id: '',
    record_date: new Date().toISOString().slice(0, 10),
    weight_kg: '',
    body_fat_pct: '',
    calories: '',
    steps: '',
    water_ml: '',
    energy_level: 8,
    notes: '',
  });

  const load = async () => {
    const qs = selectedClient ? `?clientId=${selectedClient}&limit=30` : '?limit=30';
    const [pRes, cRes] = await Promise.all([
      api<{ records: ProgressRecord[] }>(`/progress${qs}`),
      isStaff ? api<{ clients: ClientRecord[] }>('/clients') : Promise.resolve({ clients: [] }),
    ]);
    setRecords(pRes.records);
    setClients(cRes.clients);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [selectedClient, syncVersion]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/progress', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          client_id: user?.role === 'CLIENT' ? user.client_id : Number(form.client_id),
        }),
      });
      notify('Progress record saved & synced!');
      setModalOpen(false);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const chartData = [...records].reverse();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Progress Tracking"
        subtitle="Monitor weight trends, body composition, daily adherence, and coaching notes."
        actions={
          <div className="flex items-center gap-2.5 flex-wrap">
            {isStaff && (
              <select className="ft-input w-48" value={selectedClient} onChange={(e) => setSelectedClient(e.target.value)}>
                <option value="">All Accessible Clients</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
              </select>
            )}
            <button
              onClick={() => {
                setForm((f) => ({ ...f, client_id: selectedClient || String(clients[0]?.id || '') }));
                setModalOpen(true);
              }}
              className="ft-btn-primary"
            >
              <Plus className="w-4 h-4" /> Log Progress / Note
            </button>
          </div>
        }
      />

      {loading ? (
        <LoadingState />
      ) : (
        <>
          <div className="ft-card p-5">
            <h3 className="text-base font-bold text-white flex items-center gap-2 mb-4">
              <TrendingUp className="w-4 h-4 text-neon-400" /> Weight & Body Fat Trend
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="record_date" tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(v) => String(v).slice(5)} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} domain={['auto', 'auto']} />
                  <Tooltip contentStyle={{ backgroundColor: '#0f1419', border: '1px solid #222c37', borderRadius: 12, color: '#fff' }} />
                  <Line type="monotone" dataKey="weight_kg" name="Weight (kg)" stroke="#22c55e" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
                  <Line type="monotone" dataKey="body_fat_pct" name="Body Fat (%)" stroke="#a3e635" strokeWidth={2} dot={{ r: 2 }} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="ft-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-obsidian-900 border-b border-obsidian-700 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="px-5 py-3">Date</th>
                    {isStaff && <th className="px-4 py-3">Client</th>}
                    <th className="px-4 py-3"><span className="inline-flex items-center gap-1"><Scale className="w-3.5 h-3.5" /> Weight</span></th>
                    <th className="px-4 py-3"><span className="inline-flex items-center gap-1"><Flame className="w-3.5 h-3.5 text-amber-400" /> Calories</span></th>
                    <th className="px-4 py-3"><span className="inline-flex items-center gap-1"><Footprints className="w-3.5 h-3.5 text-neon-400" /> Steps</span></th>
                    <th className="px-4 py-3"><span className="inline-flex items-center gap-1"><Droplets className="w-3.5 h-3.5 text-sky-400" /> Water</span></th>
                    <th className="px-5 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-obsidian-700/50">
                  {records.map((r) => (
                    <tr key={r.id} className="hover:bg-obsidian-800/40">
                      <td className="px-5 py-3 text-xs font-semibold text-white">{formatDate(r.record_date)}</td>
                      {isStaff && <td className="px-4 py-3 text-xs text-neon-400 font-semibold">{r.client_name}</td>}
                      <td className="px-4 py-3 text-xs text-slate-200">{r.weight_kg ? `${r.weight_kg} kg` : '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-200">{r.calories ? `${r.calories} kcal` : '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-200">{r.steps ? r.steps.toLocaleString() : '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-200">{r.water_ml ? `${(r.water_ml / 1000).toFixed(2)} L` : '—'}</td>
                      <td className="px-5 py-3 text-xs text-slate-400 max-w-xs truncate">{r.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Log Progress Record / Note">
        <form onSubmit={handleSave} className="space-y-4">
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
              <label className="ft-label">Date</label>
              <input type="date" className="ft-input" value={form.record_date} onChange={(e) => setForm({ ...form, record_date: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Weight (kg)</label>
              <input type="number" step="0.1" className="ft-input" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Body Fat (%)</label>
              <input type="number" step="0.1" className="ft-input" value={form.body_fat_pct} onChange={(e) => setForm({ ...form, body_fat_pct: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Calories (kcal)</label>
              <input type="number" className="ft-input" value={form.calories} onChange={(e) => setForm({ ...form, calories: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Steps</label>
              <input type="number" className="ft-input" value={form.steps} onChange={(e) => setForm({ ...form, steps: e.target.value })} />
            </div>
            <div>
              <label className="ft-label">Water (ml)</label>
              <input type="number" className="ft-input" value={form.water_ml} onChange={(e) => setForm({ ...form, water_ml: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="ft-label">Progress / Coaching Note</label>
            <textarea className="ft-input h-20" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="ft-btn-secondary">Cancel</button>
            <button type="submit" className="ft-btn-primary">Save Entry</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
