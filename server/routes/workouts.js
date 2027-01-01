import { Router } from 'express';
import {
  db,
  isClientAssignedToCoach,
  getActiveCoachIdForClient,
  logActivity,
  createNotification,
  getHeadCoachUserIds,
} from '../db.js';
import { requireAuth, requireRole } from '../auth.js';
import { broadcastEvent } from '../events.js';

const router = Router();

function attachExercises(plans) {
  if (!plans.length) return [];
  const stmt = db.prepare('SELECT * FROM workout_exercises WHERE workout_plan_id = ? ORDER BY sort_order ASC, id ASC');
  return plans.map((p) => ({
    ...p,
    exercises: stmt.all(p.id),
  }));
}

// List workout plans (scoped strictly by role)
router.get('/', requireAuth, (req, res) => {
  const { clientId = '', day = '', category = '' } = req.query;
  const params = [];
  let where = 'WHERE 1=1';

  if (req.user.role === 'COACH') {
    where += ` AND wp.client_id IN (SELECT client_id FROM client_assignments WHERE coach_id = ? AND is_active = 1)`;
    params.push(req.user.coach_id);
  } else if (req.user.role === 'CLIENT') {
    where += ' AND wp.client_id = ?';
    params.push(req.user.client_id);
  }

  if (clientId && req.user.role !== 'CLIENT') {
    where += ' AND wp.client_id = ?';
    params.push(Number(clientId));
  }
  if (day) {
    where += ' AND wp.day_of_week = ?';
    params.push(day);
  }
  if (category) {
    where += ' AND wp.category = ?';
    params.push(category);
  }

  const plans = db
    .prepare(
      `SELECT wp.*, cu.full_name AS client_name, cou.full_name AS coach_name
       FROM workout_plans wp
       JOIN clients c ON c.id = wp.client_id
       JOIN users cu ON cu.id = c.user_id
       JOIN coaches co ON co.id = wp.coach_id
       JOIN users cou ON cou.id = co.user_id
       ${where}
       ORDER BY wp.workout_date DESC, wp.id DESC`
    )
    .all(...params);

  res.json({ workouts: attachExercises(plans) });
});

// Create workout plan (HEAD_COACH or assigned COACH)
router.post('/', requireAuth, requireRole('HEAD_COACH', 'COACH'), (req, res) => {
  const {
    client_id,
    title,
    category = 'Strength',
    day_of_week = 'Monday',
    workout_date = new Date().toISOString().slice(0, 10),
    duration_minutes = 60,
    instructions = '',
    status = 'active',
    exercises = [],
  } = req.body || {};

  const cid = Number(client_id);
  if (!cid || !title?.trim()) {
    return res.status(400).json({ error: 'Client and workout title are required.' });
  }

  if (req.user.role === 'COACH' && !isClientAssignedToCoach(cid, req.user.coach_id)) {
    return res.status(403).json({ error: 'Access denied. You can only create workouts for your assigned clients.' });
  }

  const client = db.prepare('SELECT c.id, c.user_id, u.full_name FROM clients c JOIN users u ON u.id = c.user_id WHERE c.id = ?').get(cid);
  if (!client) return res.status(404).json({ error: 'Client not found.' });

  const coachId =
    req.user.role === 'COACH'
      ? req.user.coach_id
      : Number(req.body.coach_id) || getActiveCoachIdForClient(cid) || db.prepare('SELECT id FROM coaches LIMIT 1').get()?.id;

  if (!coachId) {
    return res.status(400).json({ error: 'Please assign a coach to this client first.' });
  }

  const wRes = db
    .prepare(
      `INSERT INTO workout_plans (client_id, coach_id, title, category, day_of_week, workout_date, duration_minutes, instructions, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(cid, coachId, title.trim(), category, day_of_week, workout_date, Number(duration_minutes) || 60, instructions, status);

  const planId = Number(wRes.lastInsertRowid);
  const insertEx = db.prepare(
    `INSERT INTO workout_exercises (workout_plan_id, exercise_name, sets, repetitions, duration, rest_time, notes, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  (Array.isArray(exercises) ? exercises : []).forEach((ex, idx) => {
    if (ex.exercise_name?.trim()) {
      insertEx.run(
        planId,
        ex.exercise_name.trim(),
        Number(ex.sets) || 3,
        String(ex.repetitions || '10-12'),
        String(ex.duration || ''),
        String(ex.rest_time || '60s'),
        String(ex.notes || ''),
        idx + 1
      );
    }
  });

  createNotification({
    userId: client.user_id,
    title: 'New Workout Plan',
    message: `${req.user.full_name} created "${title.trim()}" for ${day_of_week}.`,
    type: 'workout',
    link: 'workout',
  });

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'WORKOUT_CREATED',
    entityType: 'workout',
    entityId: planId,
    details: `Created "${title.trim()}" for ${client.full_name}`,
  });

  const coachUser = db.prepare('SELECT user_id FROM coaches WHERE id = ?').get(coachId);
  broadcastEvent({
    resource: 'workouts',
    action: 'created',
    targetUserIds: [...getHeadCoachUserIds(), client.user_id, ...(coachUser ? [coachUser.user_id] : [])],
    payload: { planId, clientId: cid },
  });

  res.status(201).json({ id: planId });
});

// Update workout plan
router.put('/:id', requireAuth, requireRole('HEAD_COACH', 'COACH'), (req, res) => {
  const planId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM workout_plans WHERE id = ?').get(planId);
  if (!existing) return res.status(404).json({ error: 'Workout plan not found.' });

  if (req.user.role === 'COACH' && !isClientAssignedToCoach(existing.client_id, req.user.coach_id)) {
    return res.status(403).json({ error: 'Access denied. You can only edit workouts for your assigned clients.' });
  }

  const { title, category, day_of_week, workout_date, duration_minutes, instructions, status, exercises } = req.body || {};

  db.prepare(
    `UPDATE workout_plans SET
      title = COALESCE(?, title),
      category = COALESCE(?, category),
      day_of_week = COALESCE(?, day_of_week),
      workout_date = COALESCE(?, workout_date),
      duration_minutes = COALESCE(?, duration_minutes),
      instructions = COALESCE(?, instructions),
      status = COALESCE(?, status),
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    title !== undefined ? title.trim() : null,
    category ?? null,
    day_of_week ?? null,
    workout_date ?? null,
    duration_minutes !== undefined ? Number(duration_minutes) : null,
    instructions ?? null,
    status ?? null,
    planId
  );

  if (Array.isArray(exercises)) {
    db.prepare('DELETE FROM workout_exercises WHERE workout_plan_id = ?').run(planId);
    const insertEx = db.prepare(
      `INSERT INTO workout_exercises (workout_plan_id, exercise_name, sets, repetitions, duration, rest_time, notes, completed, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    exercises.forEach((ex, idx) => {
      if (ex.exercise_name?.trim()) {
        insertEx.run(
          planId,
          ex.exercise_name.trim(),
          Number(ex.sets) || 3,
          String(ex.repetitions || '10-12'),
          String(ex.duration || ''),
          String(ex.rest_time || '60s'),
          String(ex.notes || ''),
          ex.completed ? 1 : 0,
          idx + 1
        );
      }
    });
  }

  const client = db.prepare('SELECT user_id, (SELECT full_name FROM users WHERE id = clients.user_id) AS name FROM clients WHERE id = ?').get(existing.client_id);
  if (client) {
    createNotification({
      userId: client.user_id,
      title: 'Workout Plan Updated',
      message: `${title || existing.title} has been updated by ${req.user.full_name}.`,
      type: 'workout',
      link: 'workout',
    });
  }

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'WORKOUT_UPDATED',
    entityType: 'workout',
    entityId: planId,
    details: `Updated workout "${title || existing.title}"`,
  });

  const coachUser = db.prepare('SELECT user_id FROM coaches WHERE id = ?').get(existing.coach_id);
  broadcastEvent({
    resource: 'workouts',
    action: 'updated',
    targetUserIds: [...getHeadCoachUserIds(), ...(client ? [client.user_id] : []), ...(coachUser ? [coachUser.user_id] : [])],
    payload: { planId, clientId: existing.client_id },
  });

  res.json({ ok: true });
});

// Client toggles exercise completion
router.patch('/exercises/:exerciseId/toggle', requireAuth, (req, res) => {
  const exerciseId = Number(req.params.exerciseId);
  const ex = db
    .prepare(
      `SELECT we.*, wp.client_id, wp.coach_id FROM workout_exercises we
       JOIN workout_plans wp ON wp.id = we.workout_plan_id
       WHERE we.id = ?`
    )
    .get(exerciseId);

  if (!ex) return res.status(404).json({ error: 'Exercise not found.' });
  if (req.user.role === 'CLIENT' && ex.client_id !== req.user.client_id) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  if (req.user.role === 'COACH' && !isClientAssignedToCoach(ex.client_id, req.user.coach_id)) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const next = ex.completed ? 0 : 1;
  db.prepare('UPDATE workout_exercises SET completed = ? WHERE id = ?').run(next, exerciseId);

  const client = db.prepare('SELECT user_id FROM clients WHERE id = ?').get(ex.client_id);
  const coach = db.prepare('SELECT user_id FROM coaches WHERE id = ?').get(ex.coach_id);
  broadcastEvent({
    resource: 'workouts',
    action: 'exercise_toggled',
    targetUserIds: [...getHeadCoachUserIds(), ...(client ? [client.user_id] : []), ...(coach ? [coach.user_id] : [])],
    payload: { exerciseId, completed: Boolean(next) },
  });

  res.json({ ok: true, completed: Boolean(next) });
});

// Delete workout plan
router.delete('/:id', requireAuth, requireRole('HEAD_COACH', 'COACH'), (req, res) => {
  const planId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM workout_plans WHERE id = ?').get(planId);
  if (!existing) return res.status(404).json({ error: 'Workout plan not found.' });

  if (req.user.role === 'COACH' && !isClientAssignedToCoach(existing.client_id, req.user.coach_id)) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  db.prepare('DELETE FROM workout_plans WHERE id = ?').run(planId);
  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'WORKOUT_DELETED',
    entityType: 'workout',
    entityId: planId,
    details: `Deleted workout "${existing.title}"`,
  });

  const client = db.prepare('SELECT user_id FROM clients WHERE id = ?').get(existing.client_id);
  const coach = db.prepare('SELECT user_id FROM coaches WHERE id = ?').get(existing.coach_id);
  broadcastEvent({
    resource: 'workouts',
    action: 'deleted',
    targetUserIds: [...getHeadCoachUserIds(), ...(client ? [client.user_id] : []), ...(coach ? [coach.user_id] : [])],
    payload: { planId },
  });

  res.json({ ok: true });
});

export default router;
