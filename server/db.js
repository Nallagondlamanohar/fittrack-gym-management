import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dbPath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.resolve(process.cwd(), 'data', 'fittrack.sqlite');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL CHECK (name IN ('HEAD_COACH', 'COACH', 'CLIENT')),
      description TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role_id INTEGER NOT NULL REFERENCES roles(id),
      full_name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      avatar_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS coaches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      specialization TEXT NOT NULL DEFAULT 'General Fitness',
      experience_years INTEGER NOT NULL DEFAULT 0,
      bio TEXT DEFAULT '',
      certifications TEXT DEFAULT '',
      rating REAL NOT NULL DEFAULT 4.8,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date_of_birth TEXT DEFAULT '',
      gender TEXT DEFAULT '',
      address TEXT DEFAULT '',
      fitness_goals TEXT DEFAULT '',
      fitness_experience TEXT DEFAULT 'Beginner',
      workout_preferences TEXT DEFAULT '',
      training_schedule TEXT DEFAULT '',
      dietary_preferences TEXT DEFAULT '',
      emergency_contact TEXT DEFAULT '',
      height_cm REAL,
      weight_kg REAL,
      target_weight_kg REAL,
      target_calories INTEGER NOT NULL DEFAULT 2200,
      target_steps INTEGER NOT NULL DEFAULT 10000,
      target_water_ml INTEGER NOT NULL DEFAULT 3000,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS memberships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      membership_type TEXT NOT NULL DEFAULT 'Monthly',
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'pending', 'cancelled')),
      price REAL NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS client_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      coach_id INTEGER NOT NULL REFERENCES coaches(id) ON DELETE CASCADE,
      assigned_by_user_id INTEGER NOT NULL REFERENCES users(id),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      assigned_at TEXT NOT NULL DEFAULT (datetime('now')),
      unassigned_at TEXT,
      reason TEXT DEFAULT 'Initial assignment',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workout_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      coach_id INTEGER NOT NULL REFERENCES coaches(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Strength',
      day_of_week TEXT NOT NULL DEFAULT 'Monday',
      workout_date TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 60,
      instructions TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workout_exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workout_plan_id INTEGER NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
      exercise_name TEXT NOT NULL,
      sets INTEGER NOT NULL DEFAULT 3,
      repetitions TEXT NOT NULL DEFAULT '10-12',
      duration TEXT DEFAULT '',
      rest_time TEXT NOT NULL DEFAULT '60s',
      notes TEXT DEFAULT '',
      completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS diet_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      coach_id INTEGER NOT NULL REFERENCES coaches(id) ON DELETE CASCADE,
      title TEXT NOT NULL DEFAULT 'Daily Nutrition Plan',
      breakfast TEXT NOT NULL DEFAULT '',
      morning_snack TEXT DEFAULT '',
      lunch TEXT NOT NULL DEFAULT '',
      evening_snack TEXT DEFAULT '',
      dinner TEXT NOT NULL DEFAULT '',
      food_recommendations TEXT DEFAULT '',
      dietary_restrictions TEXT DEFAULT '',
      additional_instructions TEXT DEFAULT '',
      target_calories INTEGER DEFAULT 2200,
      protein_g INTEGER DEFAULT 150,
      carbs_g INTEGER DEFAULT 220,
      fats_g INTEGER DEFAULT 70,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assessments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      coach_id INTEGER REFERENCES coaches(id) ON DELETE SET NULL,
      assessment_date TEXT NOT NULL,
      fitness_goals TEXT DEFAULT '',
      training_experience TEXT DEFAULT '',
      fitness_activity TEXT DEFAULT '',
      weight_kg REAL,
      body_fat_pct REAL,
      progress_notes TEXT DEFAULT '',
      coach_comments TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Review', 'Completed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS progress_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      recorded_by_user_id INTEGER NOT NULL REFERENCES users(id),
      record_date TEXT NOT NULL,
      weight_kg REAL,
      body_fat_pct REAL,
      muscle_mass_kg REAL,
      calories INTEGER,
      steps INTEGER,
      water_ml INTEGER,
      energy_level INTEGER CHECK (energy_level IS NULL OR (energy_level BETWEEN 1 AND 10)),
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
      link TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_role TEXT DEFAULT 'SYSTEM',
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id INTEGER,
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS owner_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_type TEXT NOT NULL CHECK (target_type IN ('coach', 'client', 'gym')),
      target_id INTEGER,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      title TEXT NOT NULL,
      comment TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Reviewed', 'Actioned')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0 CHECK (used IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gym_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_assignments_client ON client_assignments(client_id, is_active);
    CREATE INDEX IF NOT EXISTS idx_assignments_coach ON client_assignments(coach_id, is_active);
    CREATE INDEX IF NOT EXISTS idx_workouts_client ON workout_plans(client_id);
    CREATE INDEX IF NOT EXISTS idx_workouts_coach ON workout_plans(coach_id);
    CREATE INDEX IF NOT EXISTS idx_diets_client ON diet_plans(client_id);
    CREATE INDEX IF NOT EXISTS idx_assessments_client ON assessments(client_id);
    CREATE INDEX IF NOT EXISTS idx_progress_client ON progress_records(client_id, record_date);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at);
  `);

  const insertRole = db.prepare(`INSERT OR IGNORE INTO roles (name, description) VALUES (?, ?)`);
  insertRole.run('HEAD_COACH', 'Gym owner and full system administrator');
  insertRole.run('COACH', 'Subordinate coach managing assigned clients');
  insertRole.run('CLIENT', 'Registered gym client with personal workspace');

  const insertSetting = db.prepare(`INSERT OR IGNORE INTO gym_settings (key, value) VALUES (?, ?)`);
  insertSetting.run('gym_name', 'FitTrack Elite Performance');
  insertSetting.run('gym_tagline', 'Precision Coaching. Measurable Results.');
  insertSetting.run('support_email', 'support@fittrack.local');
  insertSetting.run('timezone', 'Asia/Kolkata');
  insertSetting.run('default_calories_goal', '2200');
  insertSetting.run('default_steps_goal', '10000');
  insertSetting.run('default_water_goal_ml', '3000');
}

export function getRoleId(roleName) {
  const row = db.prepare('SELECT id FROM roles WHERE name = ?').get(roleName);
  if (!row) throw new Error(`Unknown role: ${roleName}`);
  return row.id;
}

export function getActiveCoachIdForClient(clientId) {
  const row = db
    .prepare('SELECT coach_id FROM client_assignments WHERE client_id = ? AND is_active = 1 LIMIT 1')
    .get(clientId);
  return row ? row.coach_id : null;
}

export function getCoachProfileByUserId(userId) {
  return db.prepare('SELECT * FROM coaches WHERE user_id = ?').get(userId) || null;
}

export function getClientProfileByUserId(userId) {
  return db.prepare('SELECT * FROM clients WHERE user_id = ?').get(userId) || null;
}

export function isClientAssignedToCoach(clientId, coachId) {
  const row = db
    .prepare(
      'SELECT 1 AS ok FROM client_assignments WHERE client_id = ? AND coach_id = ? AND is_active = 1 LIMIT 1'
    )
    .get(clientId, coachId);
  return Boolean(row);
}

export function logActivity({ actorUserId = null, actorRole = 'SYSTEM', action, entityType, entityId = null, details = '' }) {
  db.prepare(
    `INSERT INTO activity_logs (actor_user_id, actor_role, action, entity_type, entity_id, details)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(actorUserId, actorRole, action, entityType, entityId, details);
}

export function createNotification({ userId, title, message, type = 'info', link = '' }) {
  if (!userId) return;
  db.prepare(
    `INSERT INTO notifications (user_id, title, message, type, link)
     VALUES (?, ?, ?, ?, ?)`
  ).run(userId, title, message, type, link);
}

export function notifyAllHeadCoaches({ title, message, type = 'info', link = '' }) {
  const headCoaches = db
    .prepare(
      `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
       WHERE r.name = 'HEAD_COACH' AND u.status = 'active'`
    )
    .all();
  for (const hc of headCoaches) {
    createNotification({ userId: hc.id, title, message, type, link });
  }
}

export function getHeadCoachUserIds() {
  return db
    .prepare(
      `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
       WHERE r.name = 'HEAD_COACH' AND u.status = 'active'`
    )
    .all()
    .map((r) => r.id);
}
