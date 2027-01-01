import { Router } from 'express';
import {
  db,
  isClientAssignedToCoach,
  getActiveCoachIdForClient,
  logActivity,
  createNotification,
  notifyAllHeadCoaches,
  getHeadCoachUserIds,
} from '../db.js';
import { requireAuth, requireRole } from '../auth.js';
import { broadcastEvent } from '../events.js';

const router = Router();

router.get('/', requireAuth, (req, res) => {
  const { status = '', clientId = '' } = req.query;
  const params = [];
  let where = 'WHERE 1=1';

  if (req.user.role === 'COACH') {
    where += ` AND a.client_id IN (SELECT client_id FROM client_assignments WHERE coach_id = ? AND is_active = 1)`;
    params.push(req.user.coach_id);
  } else if (req.user.role === 'CLIENT') {
    where += ' AND a.client_id = ?';
    params.push(req.user.client_id);
  }

  if (status && ['Pending', 'In Review', 'Completed'].includes(status)) {
    where += ' AND a.status = ?';
    params.push(status);
  }
  if (clientId && req.user.role !== 'CLIENT') {
    where += ' AND a.client_id = ?';
    params.push(Number(clientId));
  }

  const assessments = db
    .prepare(
      `SELECT a.*, cu.full_name AS client_name, cou.full_name AS coach_name
       FROM assessments a
       JOIN clients c ON c.id = a.client_id
       JOIN users cu ON cu.id = c.user_id
       LEFT JOIN coaches co ON co.id = a.coach_id
       LEFT JOIN users cou ON cou.id = co.user_id
       ${where}
       ORDER BY a.assessment_date DESC, a.id DESC`
    )
    .all(...params);

  res.json({ assessments });
});

router.post('/', requireAuth, (req, res) => {
  const b = req.body || {};
  const cid = req.user.role === 'CLIENT' ? req.user.client_id : Number(b.client_id);
  if (!cid) return res.status(400).json({ error: 'Client ID is required.' });

  if (req.user.role === 'COACH' && !isClientAssignedToCoach(cid, req.user.coach_id)) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const client = db.prepare('SELECT c.id, c.user_id, u.full_name FROM clients c JOIN users u ON u.id = c.user_id WHERE c.id = ?').get(cid);
  if (!client) return res.status(404).json({ error: 'Client not found.' });

  const coachId = getActiveCoachIdForClient(cid);
  const status = req.user.role === 'CLIENT' ? 'Pending' : ['Pending', 'In Review', 'Completed'].includes(b.status) ? b.status : 'Pending';

  const aRes = db
    .prepare(
      `INSERT INTO assessments (
        client_id, coach_id, assessment_date, fitness_goals, training_experience,
        fitness_activity, weight_kg, body_fat_pct, progress_notes, coach_comments, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      cid,
      coachId,
      b.assessment_date || new Date().toISOString().slice(0, 10),
      b.fitness_goals || '',
      b.training_experience || '',
      b.fitness_activity || '',
      b.weight_kg !== undefined && b.weight_kg !== '' ? Number(b.weight_kg) : null,
      b.body_fat_pct !== undefined && b.body_fat_pct !== '' ? Number(b.body_fat_pct) : null,
      b.progress_notes || '',
      req.user.role === 'CLIENT' ? '' : b.coach_comments || '',
      status
    );

  const assessmentId = Number(aRes.lastInsertRowid);

  notifyAllHeadCoaches({
    title: 'Assessment Submitted',
    message: `${client.full_name} submitted a fitness assessment.`,
    type: 'assessment',
    link: 'assessments',
  });

  const targetUserIds = [...getHeadCoachUserIds(), client.user_id];
  if (coachId) {
    const coach = db.prepare('SELECT user_id FROM coaches WHERE id = ?').get(coachId);
    if (coach) {
      targetUserIds.push(coach.user_id);
      createNotification({
        userId: coach.user_id,
        title: 'Client Assessment Submitted',
        message: `${client.full_name} submitted a new assessment for review.`,
        type: 'assessment',
        link: 'assessments',
      });
    }
  }

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'ASSESSMENT_SUBMITTED',
    entityType: 'assessment',
    entityId: assessmentId,
    details: `Assessment submitted for ${client.full_name} (${status})`,
  });

  broadcastEvent({ resource: 'assessments', action: 'created', targetUserIds, payload: { assessmentId, clientId: cid } });
  res.status(201).json({ id: assessmentId });
});

// Review / update assessment (HEAD_COACH or assigned COACH)
router.put('/:id', requireAuth, requireRole('HEAD_COACH', 'COACH'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM assessments WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Assessment not found.' });

  if (req.user.role === 'COACH' && !isClientAssignedToCoach(existing.client_id, req.user.coach_id)) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const { status, coach_comments, progress_notes } = req.body || {};
  const nextStatus = status && ['Pending', 'In Review', 'Completed'].includes(status) ? status : existing.status;

  db.prepare(
    `UPDATE assessments SET status = ?, coach_comments = COALESCE(?, coach_comments), progress_notes = COALESCE(?, progress_notes), updated_at = datetime('now')
     WHERE id = ?`
  ).run(nextStatus, coach_comments ?? null, progress_notes ?? null, id);

  const client = db.prepare('SELECT user_id FROM clients WHERE id = ?').get(existing.client_id);
  if (client) {
    createNotification({
      userId: client.user_id,
      title: 'Assessment Reviewed',
      message: `${req.user.full_name} marked your assessment as ${nextStatus}.`,
      type: 'assessment',
      link: 'assessments',
    });
  }

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'ASSESSMENT_UPDATED',
    entityType: 'assessment',
    entityId: id,
    details: `Assessment #${id} updated to ${nextStatus}`,
  });

  const targetUserIds = [...getHeadCoachUserIds(), ...(client ? [client.user_id] : [])];
  if (existing.coach_id) {
    const coach = db.prepare('SELECT user_id FROM coaches WHERE id = ?').get(existing.coach_id);
    if (coach) targetUserIds.push(coach.user_id);
  }
  broadcastEvent({ resource: 'assessments', action: 'updated', targetUserIds, payload: { id, status: nextStatus } });

  res.json({ ok: true });
});

router.delete('/:id', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM assessments WHERE id = ?').run(id);
  broadcastEvent({ resource: 'assessments', action: 'deleted', targetUserIds: getHeadCoachUserIds(), payload: { id } });
  res.json({ ok: true });
});

export default router;
