import { Router } from 'express';
import {
  db,
  getRoleId,
  logActivity,
  createNotification,
  notifyAllHeadCoaches,
  getHeadCoachUserIds,
} from '../db.js';
import { hashPassword, revokeUserSessions, requireAuth, requireRole } from '../auth.js';
import { broadcastEvent } from '../events.js';

const router = Router();

// List all coaches (HEAD_COACH sees full management details; others get read-only directory info)
router.get('/', requireAuth, requireRole('HEAD_COACH', 'COACH'), (req, res) => {
  const { search = '', status = '' } = req.query;
  const params = [];
  let where = 'WHERE 1=1';

  if (status && ['active', 'inactive'].includes(status)) {
    where += ' AND co.status = ?';
    params.push(status);
  }
  if (search) {
    where += ' AND (lower(u.full_name) LIKE ? OR lower(u.email) LIKE ? OR lower(co.specialization) LIKE ?)';
    const like = `%${search.toLowerCase()}%`;
    params.push(like, like, like);
  }

  const rows = db
    .prepare(
      `SELECT co.id, co.user_id, u.full_name, u.email, u.phone, u.avatar_url, u.last_login_at,
              co.specialization, co.experience_years, co.bio, co.certifications, co.rating, co.status,
              co.created_at, co.updated_at,
              (SELECT COUNT(*) FROM client_assignments ca WHERE ca.coach_id = co.id AND ca.is_active = 1) AS assigned_clients_count,
              (SELECT COUNT(*) FROM workout_plans wp WHERE wp.coach_id = co.id) AS workout_plans_count,
              (SELECT COUNT(*) FROM diet_plans dp WHERE dp.coach_id = co.id) AS diet_plans_count,
              (SELECT COUNT(*) FROM assessments a WHERE a.coach_id = co.id AND a.status = 'Pending') AS pending_assessments_count
       FROM coaches co
       JOIN users u ON u.id = co.user_id
       ${where}
       ORDER BY co.id DESC`
    )
    .all(...params);

  res.json({ coaches: rows });
});

// Get single coach details + assigned clients + performance
router.get('/:id', requireAuth, (req, res) => {
  const coachId = Number(req.params.id);
  if (req.user.role === 'COACH' && req.user.coach_id !== coachId) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  if (req.user.role === 'CLIENT') {
    const active = db
      .prepare('SELECT 1 FROM client_assignments WHERE client_id = ? AND coach_id = ? AND is_active = 1')
      .get(req.user.client_id, coachId);
    if (!active) return res.status(403).json({ error: 'Access denied.' });
  }

  const coach = db
    .prepare(
      `SELECT co.id, co.user_id, u.full_name, u.email, u.phone, u.avatar_url, u.last_login_at,
              co.specialization, co.experience_years, co.bio, co.certifications, co.rating, co.status,
              co.created_at, co.updated_at
       FROM coaches co
       JOIN users u ON u.id = co.user_id
       WHERE co.id = ?`
    )
    .get(coachId);

  if (!coach) return res.status(404).json({ error: 'Coach not found.' });

  const assignedClients =
    req.user.role === 'CLIENT'
      ? []
      : db
          .prepare(
            `SELECT c.id, u.full_name, u.email, u.phone, c.fitness_goals, c.status, ca.assigned_at
             FROM client_assignments ca
             JOIN clients c ON c.id = ca.client_id
             JOIN users u ON u.id = c.user_id
             WHERE ca.coach_id = ? AND ca.is_active = 1
             ORDER BY ca.assigned_at DESC`
          )
          .all(coachId);

  const stats = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM client_assignments WHERE coach_id = ? AND is_active = 1) AS total_clients,
        (SELECT COUNT(*) FROM workout_plans WHERE coach_id = ?) AS total_workouts,
        (SELECT COUNT(*) FROM diet_plans WHERE coach_id = ?) AS total_diets,
        (SELECT COUNT(*) FROM assessments WHERE coach_id = ? AND status = 'Completed') AS completed_assessments,
        (SELECT COUNT(*) FROM assessments WHERE coach_id = ? AND status = 'Pending') AS pending_assessments`
    )
    .get(coachId, coachId, coachId, coachId, coachId);

  res.json({ coach, assignedClients, stats });
});

// Create coach (HEAD_COACH only)
router.post('/', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const {
    full_name,
    email,
    password,
    phone = '',
    avatar_url = '',
    specialization = 'General Fitness',
    experience_years = 0,
    bio = '',
    certifications = '',
    status = 'active',
  } = req.body || {};

  if (!full_name?.trim() || !email?.trim() || !password || password.length < 6) {
    return res.status(400).json({ error: 'Full name, email address, and password (min 6 chars) are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const exists = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(normalizedEmail);
  if (exists) {
    return res.status(409).json({ error: 'An account with this email address already exists.' });
  }

  const coachRoleId = getRoleId('COACH');
  const validStatus = status === 'inactive' ? 'inactive' : 'active';

  const uRes = db
    .prepare(
      `INSERT INTO users (email, password_hash, role_id, full_name, phone, avatar_url, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(normalizedEmail, hashPassword(password), coachRoleId, full_name.trim(), phone.trim(), avatar_url.trim(), validStatus);

  const userId = Number(uRes.lastInsertRowid);
  const cRes = db
    .prepare(
      `INSERT INTO coaches (user_id, specialization, experience_years, bio, certifications, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(userId, specialization.trim(), Number(experience_years) || 0, bio.trim(), certifications.trim(), validStatus);

  const coachId = Number(cRes.lastInsertRowid);

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'COACH_CREATED',
    entityType: 'coach',
    entityId: coachId,
    details: `Created coach account: ${full_name.trim()} (${normalizedEmail})`,
  });

  notifyAllHeadCoaches({
    title: 'Coach Account Created',
    message: `${full_name.trim()} (${specialization}) has been added to the coaching team.`,
    type: 'coach',
    link: 'coaches',
  });

  broadcastEvent({
    resource: 'coaches',
    action: 'created',
    targetUserIds: getHeadCoachUserIds(),
    payload: { coachId },
  });

  res.status(201).json({
    id: coachId,
    user_id: userId,
    full_name: full_name.trim(),
    email: normalizedEmail,
    status: validStatus,
  });
});

// Update coach (HEAD_COACH can edit any; COACH can update own bio/phone/avatar)
router.put('/:id', requireAuth, requireRole('HEAD_COACH', 'COACH'), (req, res) => {
  const coachId = Number(req.params.id);
  const existing = db
    .prepare('SELECT co.*, u.full_name, u.email FROM coaches co JOIN users u ON u.id = co.user_id WHERE co.id = ?')
    .get(coachId);
  if (!existing) return res.status(404).json({ error: 'Coach not found.' });

  if (req.user.role === 'COACH' && req.user.coach_id !== coachId) {
    return res.status(403).json({ error: 'You can only update your own profile.' });
  }

  const { full_name, phone, avatar_url, specialization, experience_years, bio, certifications, status, rating } =
    req.body || {};

  const nextName = full_name !== undefined ? full_name.trim() : existing.full_name;
  const nextStatus =
    req.user.role === 'HEAD_COACH' && status && ['active', 'inactive'].includes(status) ? status : existing.status;

  db.prepare(
    `UPDATE users SET full_name = ?, phone = COALESCE(?, phone), avatar_url = COALESCE(?, avatar_url), status = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(nextName, phone !== undefined ? phone.trim() : null, avatar_url !== undefined ? avatar_url.trim() : null, nextStatus, existing.user_id);

  db.prepare(
    `UPDATE coaches
     SET specialization = COALESCE(?, specialization),
         experience_years = COALESCE(?, experience_years),
         bio = COALESCE(?, bio),
         certifications = COALESCE(?, certifications),
         rating = COALESCE(?, rating),
         status = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    specialization !== undefined ? specialization.trim() : null,
    experience_years !== undefined ? Number(experience_years) : null,
    bio !== undefined ? bio.trim() : null,
    certifications !== undefined ? certifications.trim() : null,
    req.user.role === 'HEAD_COACH' && rating !== undefined ? Number(rating) : null,
    nextStatus,
    coachId
  );

  if (nextStatus === 'inactive') {
    revokeUserSessions(existing.user_id);
  }

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'COACH_UPDATED',
    entityType: 'coach',
    entityId: coachId,
    details: `Updated coach profile: ${nextName} (status: ${nextStatus})`,
  });

  broadcastEvent({
    resource: 'coaches',
    action: 'updated',
    targetUserIds: [...getHeadCoachUserIds(), existing.user_id],
    payload: { coachId },
  });

  res.json({ ok: true });
});

// Reset coach password (HEAD_COACH only)
router.post('/:id/reset-password', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const coachId = Number(req.params.id);
  const { newPassword } = req.body || {};
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  const coach = db.prepare('SELECT user_id FROM coaches WHERE id = ?').get(coachId);
  if (!coach) return res.status(404).json({ error: 'Coach not found.' });

  db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
    hashPassword(newPassword),
    coach.user_id
  );
  revokeUserSessions(coach.user_id);

  createNotification({
    userId: coach.user_id,
    title: 'Password Reset by Head Coach',
    message: 'Your account password was reset by the administrator.',
    type: 'security',
  });

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'COACH_PASSWORD_RESET',
    entityType: 'coach',
    entityId: coachId,
    details: 'Head Coach reset password for coach account',
  });

  res.json({ ok: true, message: 'Coach password reset successfully.' });
});

// Toggle coach status (HEAD_COACH only)
router.patch('/:id/status', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const coachId = Number(req.params.id);
  const { status } = req.body || {};
  if (!['active', 'inactive'].includes(status)) {
    return res.status(400).json({ error: 'Status must be active or inactive.' });
  }
  const coach = db.prepare('SELECT co.user_id, u.full_name FROM coaches co JOIN users u ON u.id = co.user_id WHERE co.id = ?').get(coachId);
  if (!coach) return res.status(404).json({ error: 'Coach not found.' });

  db.prepare(`UPDATE coaches SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(status, coachId);
  db.prepare(`UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(status, coach.user_id);
  if (status === 'inactive') revokeUserSessions(coach.user_id);

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: status === 'active' ? 'COACH_ACTIVATED' : 'COACH_DEACTIVATED',
    entityType: 'coach',
    entityId: coachId,
    details: `${coach.full_name} marked ${status}`,
  });

  broadcastEvent({
    resource: 'coaches',
    action: 'status_changed',
    targetUserIds: [...getHeadCoachUserIds(), coach.user_id],
    payload: { coachId, status },
  });

  res.json({ ok: true, status });
});

// Delete coach (HEAD_COACH only)
router.delete('/:id', requireAuth, requireRole('HEAD_COACH'), (req, res) => {
  const coachId = Number(req.params.id);
  const coach = db
    .prepare('SELECT co.user_id, u.full_name FROM coaches co JOIN users u ON u.id = co.user_id WHERE co.id = ?')
    .get(coachId);
  if (!coach) return res.status(404).json({ error: 'Coach not found.' });

  db.prepare('DELETE FROM users WHERE id = ?').run(coach.user_id);
  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'COACH_DELETED',
    entityType: 'coach',
    entityId: coachId,
    details: `Deleted coach account: ${coach.full_name}`,
  });

  broadcastEvent({
    resource: 'coaches',
    action: 'deleted',
    targetUserIds: getHeadCoachUserIds(),
    payload: { coachId },
  });

  res.json({ ok: true });
});

export default router;
