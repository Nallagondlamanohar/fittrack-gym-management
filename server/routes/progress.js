import { Router } from 'express';
import {
  db,
  isClientAssignedToCoach,
  getActiveCoachIdForClient,
  logActivity,
  createNotification,
  getHeadCoachUserIds,
} from '../db.js';
import { requireAuth } from '../auth.js';
import { broadcastEvent } from '../events.js';

const router = Router();

// Get progress records (weight, body fat, calories, steps, water, notes)
router.get('/', requireAuth, (req, res) => {
  const { clientId = '', limit = 30 } = req.query;
  let targetClientId = null;

  if (req.user.role === 'CLIENT') {
    targetClientId = req.user.client_id;
  } else if (clientId) {
    targetClientId = Number(clientId);
    if (req.user.role === 'COACH' && !isClientAssignedToCoach(targetClientId, req.user.coach_id)) {
      return res.status(403).json({ error: 'Access denied.' });
    }
  }

  let rows;
  if (targetClientId) {
    rows = db
      .prepare(
        `SELECT pr.*, cu.full_name AS client_name, ru.full_name AS recorded_by_name
         FROM progress_records pr
         JOIN clients c ON c.id = pr.client_id
         JOIN users cu ON cu.id = c.user_id
         JOIN users ru ON ru.id = pr.recorded_by_user_id
         WHERE pr.client_id = ?
         ORDER BY pr.record_date DESC, pr.id DESC
         LIMIT ?`
      )
      .all(targetClientId, Math.min(Number(limit) || 30, 120));
  } else if (req.user.role === 'COACH') {
    rows = db
      .prepare(
        `SELECT pr.*, cu.full_name AS client_name, ru.full_name AS recorded_by_name
         FROM progress_records pr
         JOIN clients c ON c.id = pr.client_id
         JOIN users cu ON cu.id = c.user_id
         JOIN users ru ON ru.id = pr.recorded_by_user_id
         WHERE pr.client_id IN (SELECT client_id FROM client_assignments WHERE coach_id = ? AND is_active = 1)
         ORDER BY pr.record_date DESC, pr.id DESC
         LIMIT ?`
      )
      .all(req.user.coach_id, Math.min(Number(limit) || 30, 120));
  } else {
    rows = db
      .prepare(
        `SELECT pr.*, cu.full_name AS client_name, ru.full_name AS recorded_by_name
         FROM progress_records pr
         JOIN clients c ON c.id = pr.client_id
         JOIN users cu ON cu.id = c.user_id
         JOIN users ru ON ru.id = pr.recorded_by_user_id
         ORDER BY pr.record_date DESC, pr.id DESC
         LIMIT ?`
      )
      .all(Math.min(Number(limit) || 30, 120));
  }

  res.json({ records: rows });
});

// Log or update daily progress (calories, steps, water, weight, notes)
router.post('/', requireAuth, (req, res) => {
  const b = req.body || {};
  const cid = req.user.role === 'CLIENT' ? req.user.client_id : Number(b.client_id);
  if (!cid) return res.status(400).json({ error: 'Client ID is required.' });

  if (req.user.role === 'COACH' && !isClientAssignedToCoach(cid, req.user.coach_id)) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const client = db.prepare('SELECT c.id, c.user_id, u.full_name FROM clients c JOIN users u ON u.id = c.user_id WHERE c.id = ?').get(cid);
  if (!client) return res.status(404).json({ error: 'Client not found.' });

  const recordDate = b.record_date || new Date().toISOString().slice(0, 10);

  // Merge if a record already exists for the same client + date (convenient for incremental calories/steps/water updates!)
  const existing = db
    .prepare('SELECT * FROM progress_records WHERE client_id = ? AND record_date = ? ORDER BY id DESC LIMIT 1')
    .get(cid, recordDate);

  let recordId;
  if (existing && b.merge !== false) {
    const nextCalories = b.add_calories
      ? (existing.calories || 0) + Number(b.add_calories)
      : b.calories !== undefined && b.calories !== ''
      ? Number(b.calories)
      : existing.calories;
    const nextSteps = b.add_steps
      ? (existing.steps || 0) + Number(b.add_steps)
      : b.steps !== undefined && b.steps !== ''
      ? Number(b.steps)
      : existing.steps;
    const nextWater = b.add_water_ml
      ? (existing.water_ml || 0) + Number(b.add_water_ml)
      : b.water_ml !== undefined && b.water_ml !== ''
      ? Number(b.water_ml)
      : existing.water_ml;

    db.prepare(
      `UPDATE progress_records SET
        weight_kg = COALESCE(?, weight_kg),
        body_fat_pct = COALESCE(?, body_fat_pct),
        muscle_mass_kg = COALESCE(?, muscle_mass_kg),
        calories = ?,
        steps = ?,
        water_ml = ?,
        energy_level = COALESCE(?, energy_level),
        notes = CASE WHEN ? != '' THEN ? ELSE notes END
       WHERE id = ?`
    ).run(
      b.weight_kg !== undefined && b.weight_kg !== '' ? Number(b.weight_kg) : null,
      b.body_fat_pct !== undefined && b.body_fat_pct !== '' ? Number(b.body_fat_pct) : null,
      b.muscle_mass_kg !== undefined && b.muscle_mass_kg !== '' ? Number(b.muscle_mass_kg) : null,
      nextCalories,
      nextSteps,
      nextWater,
      b.energy_level !== undefined && b.energy_level !== '' ? Number(b.energy_level) : null,
      b.notes || '',
      b.notes || '',
      existing.id
    );
    recordId = existing.id;
  } else {
    const r = db
      .prepare(
        `INSERT INTO progress_records (
          client_id, recorded_by_user_id, record_date, weight_kg, body_fat_pct,
          muscle_mass_kg, calories, steps, water_ml, energy_level, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        cid,
        req.user.id,
        recordDate,
        b.weight_kg !== undefined && b.weight_kg !== '' ? Number(b.weight_kg) : null,
        b.body_fat_pct !== undefined && b.body_fat_pct !== '' ? Number(b.body_fat_pct) : null,
        b.muscle_mass_kg !== undefined && b.muscle_mass_kg !== '' ? Number(b.muscle_mass_kg) : null,
        b.add_calories ? Number(b.add_calories) : b.calories !== undefined && b.calories !== '' ? Number(b.calories) : null,
        b.add_steps ? Number(b.add_steps) : b.steps !== undefined && b.steps !== '' ? Number(b.steps) : null,
        b.add_water_ml ? Number(b.add_water_ml) : b.water_ml !== undefined && b.water_ml !== '' ? Number(b.water_ml) : null,
        b.energy_level !== undefined && b.energy_level !== '' ? Number(b.energy_level) : null,
        b.notes || ''
      );
    recordId = Number(r.lastInsertRowid);
  }

  // Keep client's current weight synced
  if (b.weight_kg !== undefined && b.weight_kg !== '' && Number(b.weight_kg) > 0) {
    db.prepare(`UPDATE clients SET weight_kg = ?, updated_at = datetime('now') WHERE id = ?`).run(Number(b.weight_kg), cid);
  }

  const coachId = getActiveCoachIdForClient(cid);
  const targetUserIds = [...getHeadCoachUserIds(), client.user_id];
  if (coachId) {
    const coach = db.prepare('SELECT user_id FROM coaches WHERE id = ?').get(coachId);
    if (coach) {
      targetUserIds.push(coach.user_id);
      if (req.user.role === 'CLIENT') {
        createNotification({
          userId: coach.user_id,
          title: 'Client Progress Updated',
          message: `${client.full_name} updated daily tracking for ${recordDate}.`,
          type: 'progress',
          link: 'progress',
        });
      }
    }
  }

  if (req.user.role === 'COACH' && b.notes) {
    createNotification({
      userId: client.user_id,
      title: 'New Coach Progress Note',
      message: `${req.user.full_name}: "${b.notes.slice(0, 80)}"`,
      type: 'progress',
      link: 'progress',
    });
  }

  logActivity({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'PROGRESS_RECORDED',
    entityType: 'progress',
    entityId: recordId,
    details: `Progress logged for ${client.full_name} (${recordDate})`,
  });

  broadcastEvent({ resource: 'progress', action: 'updated', targetUserIds, payload: { clientId: cid, recordId } });
  res.status(201).json({ id: recordId });
});

export default router;
