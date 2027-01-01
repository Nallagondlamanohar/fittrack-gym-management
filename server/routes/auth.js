import { Router } from 'express';
import {
  db,
  getRoleId,
  logActivity,
  createNotification,
  getCoachProfileByUserId,
  getClientProfileByUserId,
} from '../db.js';
import {
  hashPassword,
  verifyPassword,
  createSession,
  revokeSession,
  revokeUserSessions,
  generateToken,
  hashToken,
  requireAuth,
} from '../auth.js';

const router = Router();

// Check if initial Head Coach setup is needed
router.get('/setup-status', (_req, res) => {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS count FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'HEAD_COACH'`
    )
    .get();
  res.json({ needsSetup: row.count === 0 });
});

// Secure one-time initial Head Coach creation (only works when zero Head Coaches exist)
router.post('/setup-owner', (req, res) => {
  const existing = db
    .prepare(
      `SELECT COUNT(*) AS count FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'HEAD_COACH'`
    )
    .get();
  if (existing.count > 0) {
    return res.status(403).json({ error: 'Initial Head Coach account already exists.' });
  }

  const { full_name, email, password, phone } = req.body || {};
  if (!full_name?.trim() || !email?.trim() || !password || password.length < 8) {
    return res.status(400).json({ error: 'Full name, valid email, and password (min 8 chars) are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const roleId = getRoleId('HEAD_COACH');
  const result = db
    .prepare(
      `INSERT INTO users (email, password_hash, role_id, full_name, phone, status)
       VALUES (?, ?, ?, ?, ?, 'active')`
    )
    .run(normalizedEmail, hashPassword(password), roleId, full_name.trim(), (phone || '').trim());

  const userId = Number(result.lastInsertRowid);
  logActivity({
    actorUserId: userId,
    actorRole: 'HEAD_COACH',
    action: 'OWNER_SETUP',
    entityType: 'user',
    entityId: userId,
    details: `Initial Head Coach account created: ${normalizedEmail}`,
  });

  const { token, expiresAt } = createSession(userId);
  res.status(201).json({
    token,
    expiresAt,
    user: {
      id: userId,
      email: normalizedEmail,
      full_name: full_name.trim(),
      phone: (phone || '').trim(),
      role: 'HEAD_COACH',
      status: 'active',
    },
  });
});

// Login - backend strictly verifies password AND actual database role against selected portal
router.post('/login', (req, res) => {
  const { email, password, expectedRole } = req.body || {};
  if (!email?.trim() || !password) {
    return res.status(400).json({ error: 'Email address and password are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = db
    .prepare(
      `SELECT u.*, r.name AS role
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE lower(u.email) = ?`
    )
    .get(normalizedEmail);

  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email address or password.' });
  }

  if (user.status !== 'active') {
    return res.status(403).json({ error: 'This account has been deactivated. Contact the Head Coach.' });
  }

  // Strictly reject mismatched portal login so selecting a card never grants different permissions
  if (expectedRole && ['HEAD_COACH', 'COACH', 'CLIENT'].includes(expectedRole) && user.role !== expectedRole) {
    const labels = {
      HEAD_COACH: 'Head Coach',
      COACH: 'Coach',
      CLIENT: 'Client',
    };
    return res.status(403).json({
      error: `Account role mismatch. This email is registered as a ${labels[user.role]}, not ${labels[expectedRole]}.`,
    });
  }

  db.prepare(`UPDATE users SET last_login_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`).run(
    user.id
  );

  const { token, expiresAt } = createSession(user.id);

  let coachId = null;
  let clientId = null;
  if (user.role === 'COACH') {
    const coach = getCoachProfileByUserId(user.id);
    coachId = coach ? coach.id : null;
  } else if (user.role === 'CLIENT') {
    const client = getClientProfileByUserId(user.id);
    clientId = client ? client.id : null;
  }

  logActivity({
    actorUserId: user.id,
    actorRole: user.role,
    action: 'USER_LOGIN',
    entityType: 'user',
    entityId: user.id,
    details: `${user.full_name} signed in (${user.role})`,
  });

  res.json({
    token,
    expiresAt,
    user: {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      phone: user.phone,
      avatar_url: user.avatar_url,
      status: user.status,
      role: user.role,
      coach_id: coachId,
      client_id: clientId,
    },
  });
});

router.post('/logout', requireAuth, (req, res) => {
  revokeSession(req.authToken);
  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'USER_LOGOUT',
    entityType: 'user',
    entityId: req.user.id,
    details: `${req.user.full_name} signed out`,
  });
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  let profile = null;
  if (req.user.role === 'COACH') {
    profile = getCoachProfileByUserId(req.user.id);
  } else if (req.user.role === 'CLIENT') {
    profile = db
      .prepare(
        `SELECT c.*, m.membership_type, m.start_date AS membership_start, m.end_date AS membership_end, m.status AS membership_status
         FROM clients c
         LEFT JOIN memberships m ON m.id = (SELECT id FROM memberships WHERE client_id = c.id ORDER BY id DESC LIMIT 1)
         WHERE c.user_id = ?`
      )
      .get(req.user.id);
  }
  const unreadCount = db
    .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user.id).count;

  res.json({ user: req.user, profile, unreadCount });
});

router.post('/change-password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Current password and new password (min 6 chars) are required.' });
  }
  const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
    hashPassword(newPassword),
    req.user.id
  );
  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'PASSWORD_CHANGED',
    entityType: 'user',
    entityId: req.user.id,
    details: `${req.user.full_name} changed their password`,
  });
  res.json({ ok: true, message: 'Password updated successfully.' });
});

// Forgot password (generates secure single-use reset token — in local demo returns reset token directly)
router.post('/forgot-password', (req, res) => {
  const { email } = req.body || {};
  if (!email?.trim()) {
    return res.status(400).json({ error: 'Please provide your registered email address.' });
  }
  const user = db.prepare('SELECT id, email, full_name FROM users WHERE lower(email) = ?').get(email.trim().toLowerCase());
  if (!user) {
    return res.json({
      ok: true,
      message: 'If that email exists in our system, a password reset link has been generated.',
    });
  }
  const rawToken = generateToken().slice(0, 10).toUpperCase();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(
    user.id,
    hashToken(rawToken),
    expiresAt
  );
  createNotification({
    userId: user.id,
    title: 'Password Reset Requested',
    message: 'A password reset code was generated for your account.',
    type: 'security',
  });
  res.json({
    ok: true,
    message: 'Reset code generated (valid for 30 minutes).',
    // Demo convenience: visible in UI only for local dev environments with no SMTP server
    ...(process.env.NODE_ENV !== 'production' ? { demoResetCode: rawToken } : {}),
  });
});

router.post('/reset-password', (req, res) => {
  const { email, code, newPassword } = req.body || {};
  if (!email?.trim() || !code?.trim() || !newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Email, reset code, and new password (min 6 chars) are required.' });
  }
  const user = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(email.trim().toLowerCase());
  if (!user) {
    return res.status(400).json({ error: 'Invalid reset code or email.' });
  }
  const rec = db
    .prepare(
      `SELECT * FROM password_resets
       WHERE user_id = ? AND token_hash = ? AND used = 0
       ORDER BY id DESC LIMIT 1`
    )
    .get(user.id, hashToken(code.trim().toUpperCase()));

  if (!rec || new Date(rec.expires_at).getTime() < Date.now()) {
    return res.status(400).json({ error: 'Invalid or expired reset code.' });
  }
  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(rec.id);
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
    hashPassword(newPassword),
    user.id
  );
  revokeUserSessions(user.id);
  res.json({ ok: true, message: 'Password reset successfully. You can now sign in.' });
});

export default router;
