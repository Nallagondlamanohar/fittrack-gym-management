import { Router } from 'express';
import {
  db,
  getRoleId,
  isClientAssignedToCoach,
  logActivity,
  createNotification,
  notifyAllHeadCoaches,
  getHeadCoachUserIds,
} from '../db.js';
import { hashPassword, revokeUserSessions, requireAuth, requireRole } from '../auth.js';
import { broadcastEvent } from '../events.js';

const router = Router();

function clientSelectSql() {
  return `
    SELECT c.*, u.full_name, u.email, u.phone, u.avatar_url, u.last_login_at,
           m.id AS membership_id, m.membership_type, m.start_date AS membership_start,
           m.end_date AS membership_end, m.status AS membership_status, m.price AS membership_price,
           ca.coach_id AS assigned_coach_id, ca.assigned_at,
           cu.full_name AS assigned_coach_name, cu.email AS assigned_coach_email, cu.phone AS assigned_coach_phone,
           co.specialization AS assigned_coach_specialization,
           (SELECT COUNT(*) FROM workout_plans wp WHERE wp.client_id = c.id) AS workout_plans_count,
           (SELECT COUNT(*) FROM diet_plans dp WHERE dp.client_id = c.id) AS diet_plans_count,
           (SELECT COUNT(*) FROM assessments a WHERE a.client_id = c.id AND a.status = 'Pending') AS pending_assessments_count
    FROM clients c
    JOIN users u ON u.id = c.user_id
    LEFT JOIN memberships m ON m.id = (SELECT id FROM memberships WHERE client_id = c.id ORDER BY id DESC LIMIT 1)
    LEFT JOIN client_assignments ca ON ca.client_id = c.id AND ca.is_active = 1
    LEFT JOIN coaches co ON co.id = ca.coach_id
    LEFT JOIN users cu ON cu.id = co.user_id
  `;
}

// List clients - strictly scoped by role!
// HEAD_COACH: all clients
// COACH: ONLY actively assigned clients
// CLIENT: blocked (must use /me or /:ownId)
router.get('/', requireAuth, requireRole('HEAD_COACH', 'COACH'), (req, res) => {
  const { search = '', status = '', coachId = '' } = req.query;
  const params = [];
  let where = 'WHERE 1=1';

  if (req.user.role === 'COACH') {
    where += ' AND ca.coach_id = ?';
    params.push(req.user.coach_id);
  } else if (coachId === 'unassigned') {
    where += ' AND ca.coach_id IS NULL';
  } else if (coachId) {
    where += ' AND ca.coach_id = ?';
    params.push(Number(coachId));
  }

  if (status && ['active', 'inactive'].includes(status)) {
    where += ' AND c.status = ?';
    params.push(status);
  }

  if (search) {
    where += ' AND (lower(u.full_name) LIKE ? OR lower(u.email) LIKE ? OR lower(u.phone) LIKE ? OR lower(c.fitness_goals) LIKE ?)';
    const like = `%${search.toLowerCase()}%`;
    params.push(like, like, like, like);
  }

  const rows = db.prepare(`${clientSelectSql()} ${where} ORDER BY c.id DESC`).all(...params);
  res.json({ clients: rows });
});

// Get single client full profile + assignment history
router.get('/:id', requireAuth, (req, res) => {
  const clientId = Number(req.params.id);

  if (req.user.role === 'COACH' && !isClientAssignedToCoach(clientId, req.user.coach_id)) {
    return res.status(403).json({ error: 'Access denied. Client is not assigned to you.' });
  }
  if (req.user.role === 'CLIENT' && req.user.client_id !== clientId) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const client = db.prepare(`${clientSelectSql()} WHERE c.id = ?`).get(clientId);
  if (!client) return res.status(404).json({ error: 'Client not found.' });

  const assignmentHistory = db
    .prepare(
      `SELECT ca.id, ca.coach_id, ca.is_active, ca.assigned_at, ca.unassigned_at, ca.reason,
              cu.full_name AS coach_name, co.specialization, au.full_name AS assigned_by_name
       FROM client_assignments ca
       JOIN coaches co ON co.id = ca.coach_id
       JOIN users cu ON cu.id = co.user_id
       LEFT JOIN users au ON au.id = ca.assigned_by_user_id
       WHERE ca.client_id = ?
       ORDER BY ca.id DESC`
    )
    .all(clientId);

  const recentProgress = db
    .prepare('SELECT * FROM progress_records WHERE client_id = ? ORDER BY record_date DESC, id DESC LIMIT 14')
    .all(clientId);

  const workoutsCount = db.prepare('SELECT COUNT(*) AS count FROM workout_plans WHERE client_id = ?').get(clientId).count;
  const dietsCount = db.prepare('SELECT COUNT(*) AS count FROM diet_plans WHERE client_id = ?').get(clientId).count;
  const assessments = db
    .prepare('SELECT * FROM assessments WHERE client_id = ? ORDER BY assessment_date DESC, id DESC LIMIT 5')
    .all(clientId);

  res.json({
    client,
    assignmentHistory,
    recentProgress,
    workoutsCount,
    dietsCount,
    assessments,
  });
});

// Create client (HEAD_COACH only)
router.post('/', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const {
    full_name,
    email,
    password = '',
    phone = '',
    avatar_url = '',
    date_of_birth = '',
    gender = '',
    address = '',
    fitness_goals = '',
    fitness_experience = 'Beginner',
    workout_preferences = '',
    training_schedule = '',
    dietary_preferences = '',
    emergency_contact = '',
    height_cm = null,
    weight_kg = null,
    target_weight_kg = null,
    target_calories = 2200,
    target_steps = 10000,
    target_water_ml = 3000,
    status = 'active',
    membership_type = 'Monthly Standard',
    membership_start = new Date().toISOString().slice(0, 10),
    membership_end = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    membership_status = 'active',
    membership_price = 0,
    assigned_coach_id = null,
  } = req.body || {};

  if (!full_name?.trim() || !email?.trim()) {
    return res.status(400).json({ error: 'Full name and email address are required.' });
  }
  const initialPassword = password && password.length >= 6 ? password : null;
  if (!initialPassword) {
    return res.status(400).json({ error: 'Please provide an initial client password (minimum 6 characters).' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const exists = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(normalizedEmail);
  if (exists) {
    return res.status(409).json({ error: 'A user with this email address already exists.' });
  }

  const clientRoleId = getRoleId('CLIENT');
  const validStatus = status === 'inactive' ? 'inactive' : 'active';

  const uRes = db
    .prepare(
      `INSERT INTO users (email, password_hash, role_id, full_name, phone, avatar_url, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(normalizedEmail, hashPassword(initialPassword), clientRoleId, full_name.trim(), phone.trim(), avatar_url.trim(), validStatus);
  const userId = Number(uRes.lastInsertRowid);

  const cRes = db
    .prepare(
      `INSERT INTO clients (
        user_id, date_of_birth, gender, address, fitness_goals, fitness_experience,
        workout_preferences, training_schedule, dietary_preferences, emergency_contact,
        height_cm, weight_kg, target_weight_kg, target_calories, target_steps, target_water_ml, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      userId,
      date_of_birth,
      gender,
      address,
      fitness_goals,
      fitness_experience,
      workout_preferences,
      training_schedule,
      dietary_preferences,
      emergency_contact,
      height_cm ? Number(height_cm) : null,
      weight_kg ? Number(weight_kg) : null,
      target_weight_kg ? Number(target_weight_kg) : null,
      Number(target_calories) || 2200,
      Number(target_steps) || 10000,
      Number(target_water_ml) || 3000,
      validStatus
    );
  const clientId = Number(cRes.lastInsertRowid);

  db.prepare(
    `INSERT INTO memberships (client_id, membership_type, start_date, end_date, status, price)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    clientId,
    membership_type,
    membership_start,
    membership_end,
    ['active', 'expired', 'pending', 'cancelled'].includes(membership_status) ? membership_status : 'active',
    Number(membership_price) || 0
  );

  const targetUserIds = [...getHeadCoachUserIds(), userId];
  let coachUserId = null;

  if (assigned_coach_id) {
    const coach = db.prepare('SELECT co.id, co.user_id, u.full_name FROM coaches co JOIN users u ON u.id = co.user_id WHERE co.id = ?').get(Number(assigned_coach_id));
    if (coach) {
      db.prepare(
        `INSERT INTO client_assignments (client_id, coach_id, assigned_by_user_id, is_active, reason)
         VALUES (?, ?, ?, 1, 'Assigned during registration')`
      ).run(clientId, coach.id, req.user.id);
      coachUserId = coach.user_id;
      targetUserIds.push(coach.user_id);

      createNotification({
        userId: coach.user_id,
        title: 'New Client Assigned',
        message: `${full_name.trim()} has been assigned to you.`,
        type: 'assignment',
        link: 'clients',
      });
      createNotification({
        userId,
        title: 'Coach Assigned',
        message: `${coach.full_name} is now your personal coach on FitTrack.`,
        type: 'assignment',
        link: 'coach',
      });
    }
  }

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'CLIENT_CREATED',
    entityType: 'client',
    entityId: clientId,
    details: `Registered client: ${full_name.trim()} (${normalizedEmail})`,
  });

  notifyAllHeadCoaches({
    title: 'New Client Registered',
    message: `${full_name.trim()} joined under ${membership_type}.`,
    type: 'client',
    link: 'clients',
  });

  broadcastEvent({
    resource: 'clients',
    action: 'created',
    targetUserIds,
    payload: { clientId, coachUserId },
  });

  res.status(201).json({ id: clientId, user_id: userId, full_name: full_name.trim(), email: normalizedEmail });
});

// Update client (HEAD_COACH can update everything; CLIENT can update permitted personal/goal fields only)
router.put('/:id', requireAuth, requireRole('HEAD_COACH', 'CLIENT'), (req, res) => {
  const clientId = Number(req.params.id);
  if (req.user.role === 'CLIENT' && req.user.client_id !== clientId) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const existing = db.prepare('SELECT c.*, u.full_name FROM clients c JOIN users u ON u.id = c.user_id WHERE c.id = ?').get(clientId);
  if (!existing) return res.status(404).json({ error: 'Client not found.' });

  const b = req.body || {};
  const isOwner = req.user.role === 'HEAD_COACH';
  const nextStatus = isOwner && b.status && ['active', 'inactive'].includes(b.status) ? b.status : existing.status;

  db.prepare(
    `UPDATE users SET full_name = COALESCE(?, full_name), phone = COALESCE(?, phone),
      avatar_url = COALESCE(?, avatar_url), status = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    b.full_name !== undefined ? b.full_name.trim() : null,
    b.phone !== undefined ? b.phone.trim() : null,
    b.avatar_url !== undefined ? b.avatar_url.trim() : null,
    nextStatus,
    existing.user_id
  );

  db.prepare(
    `UPDATE clients SET
      date_of_birth = COALESCE(?, date_of_birth),
      gender = COALESCE(?, gender),
      address = COALESCE(?, address),
      fitness_goals = COALESCE(?, fitness_goals),
      fitness_experience = COALESCE(?, fitness_experience),
      workout_preferences = COALESCE(?, workout_preferences),
      training_schedule = COALESCE(?, training_schedule),
      dietary_preferences = COALESCE(?, dietary_preferences),
      emergency_contact = COALESCE(?, emergency_contact),
      height_cm = COALESCE(?, height_cm),
      weight_kg = COALESCE(?, weight_kg),
      target_weight_kg = COALESCE(?, target_weight_kg),
      target_calories = COALESCE(?, target_calories),
      target_steps = COALESCE(?, target_steps),
      target_water_ml = COALESCE(?, target_water_ml),
      status = ?,
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    b.date_of_birth ?? null,
    b.gender ?? null,
    b.address ?? null,
    b.fitness_goals ?? null,
    b.fitness_experience ?? null,
    b.workout_preferences ?? null,
    b.training_schedule ?? null,
    b.dietary_preferences ?? null,
    b.emergency_contact ?? null,
    b.height_cm !== undefined && b.height_cm !== '' && b.height_cm !== null ? Number(b.height_cm) : null,
    b.weight_kg !== undefined && b.weight_kg !== '' && b.weight_kg !== null ? Number(b.weight_kg) : null,
    b.target_weight_kg !== undefined && b.target_weight_kg !== '' && b.target_weight_kg !== null ? Number(b.target_weight_kg) : null,
    b.target_calories !== undefined ? Number(b.target_calories) : null,
    b.target_steps !== undefined ? Number(b.target_steps) : null,
    b.target_water_ml !== undefined ? Number(b.target_water_ml) : null,
    nextStatus,
    clientId
  );

  if (isOwner && (b.membership_type || b.membership_start || b.membership_end || b.membership_status)) {
    const latestMem = db.prepare('SELECT id FROM memberships WHERE client_id = ? ORDER BY id DESC LIMIT 1').get(clientId);
    if (latestMem) {
      db.prepare(
        `UPDATE memberships SET
          membership_type = COALESCE(?, membership_type),
          start_date = COALESCE(?, start_date),
          end_date = COALESCE(?, end_date),
          status = COALESCE(?, status),
          price = COALESCE(?, price),
          updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        b.membership_type ?? null,
        b.membership_start ?? null,
        b.membership_end ?? null,
        b.membership_status ?? null,
        b.membership_price !== undefined ? Number(b.membership_price) : null,
        latestMem.id
      );
    }
  }

  if (nextStatus === 'inactive') {
    revokeUserSessions(existing.user_id);
  }

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'CLIENT_UPDATED',
    entityType: 'client',
    entityId: clientId,
    details: `Updated client profile: ${b.full_name || existing.full_name}`,
  });

  const activeCoach = db
    .prepare('SELECT co.user_id FROM client_assignments ca JOIN coaches co ON co.id = ca.coach_id WHERE ca.client_id = ? AND ca.is_active = 1')
    .get(clientId);

  broadcastEvent({
    resource: 'clients',
    action: 'updated',
    targetUserIds: [...getHeadCoachUserIds(), existing.user_id, ...(activeCoach ? [activeCoach.user_id] : [])],
    payload: { clientId },
  });

  res.json({ ok: true });
});

// Assign / Reassign Client to Coach (HEAD_COACH only) — preserves assignment history!
router.post('/:id/assign', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const clientId = Number(req.params.id);
  const { coach_id, reason = 'Assigned by Head Coach' } = req.body || {};

  const client = db
    .prepare('SELECT c.id, c.user_id, u.full_name FROM clients c JOIN users u ON u.id = c.user_id WHERE c.id = ?')
    .get(clientId);
  if (!client) return res.status(404).json({ error: 'Client not found.' });

  const prev = db
    .prepare(
      `SELECT ca.id, ca.coach_id, co.user_id AS coach_user_id, cu.full_name AS coach_name
       FROM client_assignments ca
       JOIN coaches co ON co.id = ca.coach_id
       JOIN users cu ON cu.id = co.user_id
       WHERE ca.client_id = ? AND ca.is_active = 1`
    )
    .get(clientId);

  // Deactivate previous active assignment
  if (prev) {
    db.prepare(`UPDATE client_assignments SET is_active = 0, unassigned_at = datetime('now') WHERE id = ?`).run(prev.id);
  }

  const targetUserIds = [...getHeadCoachUserIds(), client.user_id];
  if (prev) targetUserIds.push(prev.coach_user_id);

  if (!coach_id) {
    logActivity({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'CLIENT_UNASSIGNED',
      entityType: 'assignment',
      entityId: clientId,
      details: `Unassigned ${client.full_name}`,
    });
    broadcastEvent({ resource: 'assignments', action: 'unassigned', targetUserIds, payload: { clientId } });
    return res.json({ ok: true, assigned: false });
  }

  const coach = db
    .prepare('SELECT co.id, co.user_id, co.status, u.full_name FROM coaches co JOIN users u ON u.id = co.user_id WHERE co.id = ?')
    .get(Number(coach_id));
  if (!coach) return res.status(404).json({ error: 'Selected coach not found.' });

  db.prepare(
    `INSERT INTO client_assignments (client_id, coach_id, assigned_by_user_id, is_active, reason)
     VALUES (?, ?, ?, 1, ?)`
  ).run(clientId, coach.id, req.user.id, reason.trim() || 'Assigned by Head Coach');

  // Notify previous coach, new coach, client, and head coaches
  const isReassign = Boolean(prev && prev.coach_id !== coach.id);
  if (prev && prev.coach_id !== coach.id) {
    createNotification({
      userId: prev.coach_user_id,
      title: 'Client Reassigned',
      message: `${client.full_name} has been reassigned to ${coach.full_name}.`,
      type: 'assignment',
      link: 'clients',
    });
  }
  createNotification({
    userId: coach.user_id,
    title: isReassign ? 'Client Reassigned to You' : 'New Client Assigned',
    message: `${client.full_name} is now assigned to your roster.`,
    type: 'assignment',
    link: 'clients',
  });
  createNotification({
    userId: client.user_id,
    title: isReassign ? 'Coach Updated' : 'Coach Assigned',
    message: `${coach.full_name} is now your assigned FitTrack coach.`,
    type: 'assignment',
    link: 'coach',
  });
  notifyAllHeadCoaches({
    title: isReassign ? 'Client Reassigned' : 'Client Assigned to Coach',
    message: `${client.full_name} → ${coach.full_name}`,
    type: 'assignment',
    link: 'clients',
  });

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: isReassign ? 'CLIENT_REASSIGNED' : 'CLIENT_ASSIGNED',
    entityType: 'assignment',
    entityId: clientId,
    details: `${isReassign ? `Reassigned from ${prev.coach_name}` : 'Assigned'} ${client.full_name} → ${coach.full_name}`,
  });

  targetUserIds.push(coach.user_id);
  broadcastEvent({
    resource: 'assignments',
    action: isReassign ? 'reassigned' : 'assigned',
    targetUserIds,
    payload: { clientId, coachId: coach.id },
  });

  res.json({ ok: true, assigned: true, coach_id: coach.id, coach_name: coach.full_name });
});

// Toggle status
router.patch('/:id/status', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const clientId = Number(req.params.id);
  const { status } = req.body || {};
  if (!['active', 'inactive'].includes(status)) {
    return res.status(400).json({ error: 'Status must be active or inactive.' });
  }
  const client = db
    .prepare('SELECT c.user_id, u.full_name FROM clients c JOIN users u ON u.id = c.user_id WHERE c.id = ?')
    .get(clientId);
  if (!client) return res.status(404).json({ error: 'Client not found.' });

  db.prepare(`UPDATE clients SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(status, clientId);
  db.prepare(`UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(status, client.user_id);
  if (status === 'inactive') revokeUserSessions(client.user_id);

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: status === 'active' ? 'CLIENT_ACTIVATED' : 'CLIENT_DEACTIVATED',
    entityType: 'client',
    entityId: clientId,
    details: `${client.full_name} marked ${status}`,
  });

  broadcastEvent({ resource: 'clients', action: 'status_changed', targetUserIds: getHeadCoachUserIds(), payload: { clientId, status } });
  res.json({ ok: true, status });
});

// Delete client (HEAD_COACH only)
router.delete('/:id', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const clientId = Number(req.params.id);
  const client = db
    .prepare('SELECT c.user_id, u.full_name FROM clients c JOIN users u ON u.id = c.user_id WHERE c.id = ?')
    .get(clientId);
  if (!client) return res.status(404).json({ error: 'Client not found.' });

  db.prepare('DELETE FROM users WHERE id = ?').run(client.user_id);
  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'CLIENT_DELETED',
    entityType: 'client',
    entityId: clientId,
    details: `Deleted client: ${client.full_name}`,
  });

  broadcastEvent({ resource: 'clients', action: 'deleted', targetUserIds: getHeadCoachUserIds(), payload: { clientId } });
  res.json({ ok: true });
});

export default router;
