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

router.get('/', requireAuth, (req, res) => {
  const { clientId = '' } = req.query;
  const params = [];
  let where = 'WHERE 1=1';

  if (req.user.role === 'COACH') {
    where += ` AND dp.client_id IN (SELECT client_id FROM client_assignments WHERE coach_id = ? AND is_active = 1)`;
    params.push(req.user.coach_id);
  } else if (req.user.role === 'CLIENT') {
    where += ' AND dp.client_id = ?';
    params.push(req.user.client_id);
  }

  if (clientId && req.user.role !== 'CLIENT') {
    where += ' AND dp.client_id = ?';
    params.push(Number(clientId));
  }

  const diets = db
    .prepare(
      `SELECT dp.*, cu.full_name AS client_name, cou.full_name AS coach_name
       FROM diet_plans dp
       JOIN clients c ON c.id = dp.client_id
       JOIN users cu ON cu.id = c.user_id
       JOIN coaches co ON co.id = dp.coach_id
       JOIN users cou ON cou.id = co.user_id
       ${where}
       ORDER BY dp.updated_at DESC, dp.id DESC`
    )
    .all(...params);

  res.json({ diets });
});

router.post('/', requireAuth, requireRole('HEAD_COACH', 'COACH'), (req, res) => {
  const b = req.body || {};
  const cid = Number(b.client_id);
  if (!cid || !b.breakfast?.trim()) {
    return res.status(400).json({ error: 'Client and at least breakfast details are required.' });
  }

  if (req.user.role === 'COACH' && !isClientAssignedToCoach(cid, req.user.coach_id)) {
    return res.status(403).json({ error: 'Access denied. Client is not assigned to you.' });
  }

  const client = db.prepare('SELECT c.id, c.user_id, u.full_name FROM clients c JOIN users u ON u.id = c.user_id WHERE c.id = ?').get(cid);
  if (!client) return res.status(404).json({ error: 'Client not found.' });

  const coachId =
    req.user.role === 'COACH'
      ? req.user.coach_id
      : Number(b.coach_id) || getActiveCoachIdForClient(cid) || db.prepare('SELECT id FROM coaches LIMIT 1').get()?.id;

  if (!coachId) return res.status(400).json({ error: 'Assign a coach to this client first.' });

  const dRes = db
    .prepare(
      `INSERT INTO diet_plans (
        client_id, coach_id, title, breakfast, morning_snack, lunch, evening_snack, dinner,
        food_recommendations, dietary_restrictions, additional_instructions,
        target_calories, protein_g, carbs_g, fats_g
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      cid,
      coachId,
      (b.title || 'Daily Nutrition Plan').trim(),
      b.breakfast.trim(),
      b.morning_snack || '',
      b.lunch || '',
      b.evening_snack || '',
      b.dinner || '',
      b.food_recommendations || '',
      b.dietary_restrictions || '',
      b.additional_instructions || '',
      Number(b.target_calories) || 2200,
      Number(b.protein_g) || 140,
      Number(b.carbs_g) || 220,
      Number(b.fats_g) || 65
    );

  const dietId = Number(dRes.lastInsertRowid);

  createNotification({
    userId: client.user_id,
    title: 'New Diet Plan Ready',
    message: `${req.user.full_name} created your "${b.title || 'Daily Nutrition Plan'}" diet plan.`,
    type: 'diet',
    link: 'diet',
  });

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'DIET_CREATED',
    entityType: 'diet',
    entityId: dietId,
    details: `Created diet plan for ${client.full_name}`,
  });

  const coachUser = db.prepare('SELECT user_id FROM coaches WHERE id = ?').get(coachId);
  broadcastEvent({
    resource: 'diets',
    action: 'created',
    targetUserIds: [...getHeadCoachUserIds(), client.user_id, ...(coachUser ? [coachUser.user_id] : [])],
    payload: { dietId, clientId: cid },
  });

  res.status(201).json({ id: dietId });
});

router.put('/:id', requireAuth, requireRole('HEAD_COACH', 'COACH'), (req, res) => {
  const dietId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM diet_plans WHERE id = ?').get(dietId);
  if (!existing) return res.status(404).json({ error: 'Diet plan not found.' });

  if (req.user.role === 'COACH' && !isClientAssignedToCoach(existing.client_id, req.user.coach_id)) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const b = req.body || {};
  db.prepare(
    `UPDATE diet_plans SET
      title = COALESCE(?, title),
      breakfast = COALESCE(?, breakfast),
      morning_snack = COALESCE(?, morning_snack),
      lunch = COALESCE(?, lunch),
      evening_snack = COALESCE(?, evening_snack),
      dinner = COALESCE(?, dinner),
      food_recommendations = COALESCE(?, food_recommendations),
      dietary_restrictions = COALESCE(?, dietary_restrictions),
      additional_instructions = COALESCE(?, additional_instructions),
      target_calories = COALESCE(?, target_calories),
      protein_g = COALESCE(?, protein_g),
      carbs_g = COALESCE(?, carbs_g),
      fats_g = COALESCE(?, fats_g),
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    b.title ?? null,
    b.breakfast ?? null,
    b.morning_snack ?? null,
    b.lunch ?? null,
    b.evening_snack ?? null,
    b.dinner ?? null,
    b.food_recommendations ?? null,
    b.dietary_restrictions ?? null,
    b.additional_instructions ?? null,
    b.target_calories !== undefined ? Number(b.target_calories) : null,
    b.protein_g !== undefined ? Number(b.protein_g) : null,
    b.carbs_g !== undefined ? Number(b.carbs_g) : null,
    b.fats_g !== undefined ? Number(b.fats_g) : null,
    dietId
  );

  const client = db.prepare('SELECT user_id FROM clients WHERE id = ?').get(existing.client_id);
  if (client) {
    createNotification({
      userId: client.user_id,
      title: 'Diet Plan Updated',
      message: `${req.user.full_name} updated your nutrition plan.`,
      type: 'diet',
      link: 'diet',
    });
  }

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'DIET_UPDATED',
    entityType: 'diet',
    entityId: dietId,
    details: `Updated diet plan "${b.title || existing.title}"`,
  });

  const coachUser = db.prepare('SELECT user_id FROM coaches WHERE id = ?').get(existing.coach_id);
  broadcastEvent({
    resource: 'diets',
    action: 'updated',
    targetUserIds: [...getHeadCoachUserIds(), ...(client ? [client.user_id] : []), ...(coachUser ? [coachUser.user_id] : [])],
    payload: { dietId, clientId: existing.client_id },
  });

  res.json({ ok: true });
});

router.delete('/:id', requireAuth, requireRole('HEAD_COACH', 'COACH'), (req, res) => {
  const dietId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM diet_plans WHERE id = ?').get(dietId);
  if (!existing) return res.status(404).json({ error: 'Diet plan not found.' });

  if (req.user.role === 'COACH' && !isClientAssignedToCoach(existing.client_id, req.user.coach_id)) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  db.prepare('DELETE FROM diet_plans WHERE id = ?').run(dietId);
  const client = db.prepare('SELECT user_id FROM clients WHERE id = ?').get(existing.client_id);
  const coachUser = db.prepare('SELECT user_id FROM coaches WHERE id = ?').get(existing.coach_id);
  broadcastEvent({
    resource: 'diets',
    action: 'deleted',
    targetUserIds: [...getHeadCoachUserIds(), ...(client ? [client.user_id] : []), ...(coachUser ? [coachUser.user_id] : [])],
    payload: { dietId },
  });
  res.json({ ok: true });
});

export default router;
