import { Router } from 'express';
import { db, logActivity, getHeadCoachUserIds } from '../db.js';
import { requireAuth, requireRole } from '../auth.js';
import { broadcastEvent } from '../events.js';

const router = Router();

// Role-specific Dashboard KPIs & Overview
router.get('/dashboard', requireAuth, (req, res) => {
  const today = new Date().toISOString().slice(0, 10);

  if (req.user.role === 'HEAD_COACH') {
    const kpis = {
      totalCoaches: db.prepare('SELECT COUNT(*) AS c FROM coaches').get().c,
      activeCoaches: db.prepare("SELECT COUNT(*) AS c FROM coaches WHERE status = 'active'").get().c,
      inactiveCoaches: db.prepare("SELECT COUNT(*) AS c FROM coaches WHERE status = 'inactive'").get().c,
      totalClients: db.prepare('SELECT COUNT(*) AS c FROM clients').get().c,
      activeClients: db.prepare("SELECT COUNT(*) AS c FROM clients WHERE status = 'active'").get().c,
      inactiveClients: db.prepare("SELECT COUNT(*) AS c FROM clients WHERE status = 'inactive'").get().c,
      unassignedClients: db
        .prepare('SELECT COUNT(*) AS c FROM clients c WHERE NOT EXISTS (SELECT 1 FROM client_assignments ca WHERE ca.client_id = c.id AND ca.is_active = 1)')
        .get().c,
      pendingAssessments: db.prepare("SELECT COUNT(*) AS c FROM assessments WHERE status IN ('Pending', 'In Review')").get().c,
      completedAssessments: db.prepare("SELECT COUNT(*) AS c FROM assessments WHERE status = 'Completed'").get().c,
      workoutsToday: db.prepare('SELECT COUNT(*) AS c FROM workout_plans WHERE workout_date = ?').get(today).c,
      totalWorkouts: db.prepare('SELECT COUNT(*) AS c FROM workout_plans').get().c,
      totalDiets: db.prepare('SELECT COUNT(*) AS c FROM diet_plans').get().c,
      totalRevenue: db.prepare("SELECT COALESCE(SUM(price), 0) AS s FROM memberships WHERE status = 'active'").get().s,
    };

    const recentClients = db
      .prepare(
        `SELECT c.id, u.full_name, u.email, c.status, c.fitness_goals, c.created_at,
                m.membership_type, cu.full_name AS assigned_coach_name
         FROM clients c
         JOIN users u ON u.id = c.user_id
         LEFT JOIN memberships m ON m.id = (SELECT id FROM memberships WHERE client_id = c.id ORDER BY id DESC LIMIT 1)
         LEFT JOIN client_assignments ca ON ca.client_id = c.id AND ca.is_active = 1
         LEFT JOIN coaches co ON co.id = ca.coach_id
         LEFT JOIN users cu ON cu.id = co.user_id
         ORDER BY c.id DESC LIMIT 6`
      )
      .all();

    const recentActivity = db
      .prepare(
        `SELECT al.*, u.full_name AS actor_name
         FROM activity_logs al
         LEFT JOIN users u ON u.id = al.actor_user_id
         ORDER BY al.id DESC LIMIT 12`
      )
      .all();

    const coachPerformance = db
      .prepare(
        `SELECT co.id, u.full_name AS name, co.specialization, co.rating,
                (SELECT COUNT(*) FROM client_assignments ca WHERE ca.coach_id = co.id AND ca.is_active = 1) AS clients,
                (SELECT COUNT(*) FROM workout_plans wp WHERE wp.coach_id = co.id) AS workouts,
                (SELECT COUNT(*) FROM diet_plans dp WHERE dp.coach_id = co.id) AS diets
         FROM coaches co
         JOIN users u ON u.id = co.user_id
         ORDER BY clients DESC`
      )
      .all();

    const activityTrend = db
      .prepare(
        `SELECT record_date AS date,
                COUNT(*) AS entries,
                ROUND(AVG(COALESCE(steps, 0))) AS avg_steps,
                ROUND(AVG(COALESCE(calories, 0))) AS avg_calories
         FROM progress_records
         GROUP BY record_date
         ORDER BY record_date ASC
         LIMIT 14`
      )
      .all();

    return res.json({ role: 'HEAD_COACH', kpis, recentClients, recentActivity, coachPerformance, activityTrend });
  }

  if (req.user.role === 'COACH') {
    const coachId = req.user.coach_id;
    const kpis = {
      assignedClients: db.prepare('SELECT COUNT(*) AS c FROM client_assignments WHERE coach_id = ? AND is_active = 1').get(coachId).c,
      activeClients: db
        .prepare(
          `SELECT COUNT(*) AS c FROM client_assignments ca JOIN clients c ON c.id = ca.client_id
           WHERE ca.coach_id = ? AND ca.is_active = 1 AND c.status = 'active'`
        )
        .get(coachId).c,
      pendingAssessments: db
        .prepare(
          `SELECT COUNT(*) AS c FROM assessments a
           JOIN client_assignments ca ON ca.client_id = a.client_id AND ca.is_active = 1
           WHERE ca.coach_id = ? AND a.status IN ('Pending', 'In Review')`
        )
        .get(coachId).c,
      completedAssessments: db
        .prepare(
          `SELECT COUNT(*) AS c FROM assessments a
           JOIN client_assignments ca ON ca.client_id = a.client_id AND ca.is_active = 1
           WHERE ca.coach_id = ? AND a.status = 'Completed'`
        )
        .get(coachId).c,
      workoutsToday: db
        .prepare('SELECT COUNT(*) AS c FROM workout_plans WHERE coach_id = ? AND workout_date = ?')
        .get(coachId, today).c,
      totalWorkouts: db.prepare('SELECT COUNT(*) AS c FROM workout_plans WHERE coach_id = ?').get(coachId).c,
      totalDiets: db.prepare('SELECT COUNT(*) AS c FROM diet_plans WHERE coach_id = ?').get(coachId).c,
    };

    const recentClients = db
      .prepare(
        `SELECT c.id, u.full_name, u.email, c.fitness_goals, c.weight_kg, c.target_weight_kg, c.status, ca.assigned_at
         FROM client_assignments ca
         JOIN clients c ON c.id = ca.client_id
         JOIN users u ON u.id = c.user_id
         WHERE ca.coach_id = ? AND ca.is_active = 1
         ORDER BY ca.assigned_at DESC LIMIT 6`
      )
      .all(coachId);

    const recentActivity = db
      .prepare(
        `SELECT al.*, u.full_name AS actor_name
         FROM activity_logs al
         LEFT JOIN users u ON u.id = al.actor_user_id
         WHERE al.actor_user_id = ?
            OR al.actor_user_id IN (
              SELECT c.user_id FROM client_assignments ca
              JOIN clients c ON c.id = ca.client_id
              WHERE ca.coach_id = ? AND ca.is_active = 1
            )
         ORDER BY al.id DESC LIMIT 10`
      )
      .all(req.user.id, coachId);

    const clientProgressTrend = db
      .prepare(
        `SELECT pr.record_date AS date,
                ROUND(AVG(COALESCE(pr.steps, 0))) AS avg_steps,
                ROUND(AVG(COALESCE(pr.calories, 0))) AS avg_calories,
                COUNT(*) AS checkins
         FROM progress_records pr
         JOIN client_assignments ca ON ca.client_id = pr.client_id AND ca.is_active = 1
         WHERE ca.coach_id = ?
         GROUP BY pr.record_date
         ORDER BY pr.record_date ASC
         LIMIT 10`
      )
      .all(coachId);

    return res.json({ role: 'COACH', kpis, recentClients, recentActivity, clientProgressTrend });
  }

  // CLIENT dashboard
  const clientId = req.user.client_id;
  const client = db
    .prepare(
      `SELECT c.*, u.full_name, u.email, u.phone,
              m.membership_type, m.start_date AS membership_start, m.end_date AS membership_end, m.status AS membership_status
       FROM clients c
       JOIN users u ON u.id = c.user_id
       LEFT JOIN memberships m ON m.id = (SELECT id FROM memberships WHERE client_id = c.id ORDER BY id DESC LIMIT 1)
       WHERE c.id = ?`
    )
    .get(clientId);

  const coach = db
    .prepare(
      `SELECT co.id, u.full_name, u.email, u.phone, co.specialization, co.experience_years, co.bio, co.certifications, co.rating
       FROM client_assignments ca
       JOIN coaches co ON co.id = ca.coach_id
       JOIN users u ON u.id = co.user_id
       WHERE ca.client_id = ? AND ca.is_active = 1
       LIMIT 1`
    )
    .get(clientId);

  const workouts = db
    .prepare('SELECT * FROM workout_plans WHERE client_id = ? ORDER BY workout_date DESC, id DESC LIMIT 7')
    .all(clientId);
  const exStmt = db.prepare('SELECT * FROM workout_exercises WHERE workout_plan_id = ? ORDER BY sort_order ASC, id ASC');
  const workoutsWithEx = workouts.map((w) => ({ ...w, exercises: exStmt.all(w.id) }));
  const todayWorkout = workoutsWithEx.find((w) => w.workout_date === today) || workoutsWithEx[0] || null;

  const dietPlan = db.prepare('SELECT * FROM diet_plans WHERE client_id = ? ORDER BY updated_at DESC, id DESC LIMIT 1').get(clientId) || null;
  const todayProgress = db.prepare('SELECT * FROM progress_records WHERE client_id = ? AND record_date = ? ORDER BY id DESC LIMIT 1').get(clientId, today) || null;
  const progressHistory = db
    .prepare('SELECT * FROM progress_records WHERE client_id = ? ORDER BY record_date ASC LIMIT 14')
    .all(clientId);
  const assessmentHistory = db
    .prepare('SELECT * FROM assessments WHERE client_id = ? ORDER BY assessment_date DESC, id DESC LIMIT 5')
    .all(clientId);

  res.json({
    role: 'CLIENT',
    client,
    coach: coach || null,
    todayWorkout,
    workouts: workoutsWithEx,
    dietPlan,
    todayProgress,
    progressHistory,
    assessmentHistory,
  });
});

// Notifications
router.get('/notifications', requireAuth, (req, res) => {
  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 40')
    .all(req.user.id);
  const unreadCount = db
    .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user.id).count;
  res.json({ notifications, unreadCount });
});

router.patch('/notifications/:id/read', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.user.id);
  res.json({ ok: true });
});

router.post('/notifications/read-all', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

// Activity / Audit logs (HEAD_COACH only)
router.get('/activity-logs', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const { entity = '', limit = 50 } = req.query;
  const params = [];
  let where = '';
  if (entity) {
    where = 'WHERE al.entity_type = ?';
    params.push(entity);
  }
  params.push(Math.min(Number(limit) || 50, 200));
  const logs = db
    .prepare(
      `SELECT al.*, u.full_name AS actor_name, u.email AS actor_email
       FROM activity_logs al
       LEFT JOIN users u ON u.id = al.actor_user_id
       ${where}
       ORDER BY al.id DESC
       LIMIT ?`
    )
    .all(...params);
  res.json({ logs });
});

// Owner Reviews (HEAD_COACH only)
router.get('/reviews', requireAuth, requireRole('HEAD_COACH'), (_req, res) => {
  const reviews = db
    .prepare(
      `SELECT r.*, u.full_name AS author_name,
              CASE
                WHEN r.target_type = 'coach' THEN (SELECT cu.full_name FROM coaches co JOIN users cu ON cu.id = co.user_id WHERE co.id = r.target_id)
                WHEN r.target_type = 'client' THEN (SELECT clu.full_name FROM clients cl JOIN users clu ON clu.id = cl.user_id WHERE cl.id = r.target_id)
                ELSE 'FitTrack Gym'
              END AS target_name
       FROM owner_reviews r
       JOIN users u ON u.id = r.author_user_id
       ORDER BY r.id DESC`
    )
    .all();
  res.json({ reviews });
});

router.post('/reviews', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const { target_type = 'gym', target_id = null, rating = 5, title, comment, status = 'Open' } = req.body || {};
  if (!title?.trim() || !comment?.trim()) {
    return res.status(400).json({ error: 'Title and comment are required.' });
  }
  const r = db
    .prepare(
      `INSERT INTO owner_reviews (author_user_id, target_type, target_id, rating, title, comment, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      ['coach', 'client', 'gym'].includes(target_type) ? target_type : 'gym',
      target_id ? Number(target_id) : null,
      Math.max(1, Math.min(5, Number(rating) || 5)),
      title.trim(),
      comment.trim(),
      ['Open', 'Reviewed', 'Actioned'].includes(status) ? status : 'Open'
    );
  const reviewId = Number(r.lastInsertRowid);
  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'REVIEW_CREATED',
    entityType: 'review',
    entityId: reviewId,
    details: `Added owner review: ${title.trim()}`,
  });
  broadcastEvent({ resource: 'reviews', action: 'created', targetUserIds: getHeadCoachUserIds(), payload: { reviewId } });
  res.status(201).json({ id: reviewId });
});

router.patch('/reviews/:id', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  if (!['Open', 'Reviewed', 'Actioned'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  db.prepare(`UPDATE owner_reviews SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(status, id);
  res.json({ ok: true });
});

router.delete('/reviews/:id', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM owner_reviews WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Gym Settings
router.get('/settings', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM gym_settings').all();
  const settings = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({ settings });
});

router.put('/settings', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const updates = req.body || {};
  const stmt = db.prepare(
    `INSERT INTO gym_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  );
  for (const [k, v] of Object.entries(updates)) {
    if (typeof k === 'string' && v !== undefined && v !== null) {
      stmt.run(k, String(v));
    }
  }
  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'SETTINGS_UPDATED',
    entityType: 'settings',
    details: 'Updated gym configuration settings',
  });
  broadcastEvent({ resource: 'settings', action: 'updated' });
  res.json({ ok: true });
});

export default router;
