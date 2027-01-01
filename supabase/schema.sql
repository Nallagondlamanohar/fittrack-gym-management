-- ============================================================================
-- FitTrack – Complete Gym Management System
-- Production PostgreSQL / Supabase Schema + Hardened Row Level Security (RLS)
-- Applied to Supabase project: fittrack-gym-management (wqnwbtxyaisgsrsxgawj)
-- Region: ap-south-1 (Mumbai)
-- Security Advisor: 0 lints | RLS enabled on all 15 public tables
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE SCHEMA IF NOT EXISTS private;

REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. ROLES
CREATE TABLE IF NOT EXISTS public.roles (
  id BIGSERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL CHECK (name IN ('HEAD_COACH', 'COACH', 'CLIENT')),
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.roles (name, description) VALUES
  ('HEAD_COACH', 'Gym owner and full system administrator'),
  ('COACH', 'Subordinate coach managing assigned clients'),
  ('CLIENT', 'Registered gym client with personal workspace')
ON CONFLICT (name) DO NOTHING;

-- 2. USERS (linked to Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  role_id BIGINT NOT NULL REFERENCES public.roles(id),
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. COACHES
CREATE TABLE IF NOT EXISTS public.coaches (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  specialization TEXT NOT NULL DEFAULT 'General Fitness',
  experience_years INT NOT NULL DEFAULT 0,
  bio TEXT NOT NULL DEFAULT '',
  certifications TEXT NOT NULL DEFAULT '',
  rating NUMERIC(3,2) NOT NULL DEFAULT 4.80 CHECK (rating BETWEEN 0 AND 5),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. CLIENTS
CREATE TABLE IF NOT EXISTS public.clients (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  date_of_birth DATE,
  gender TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  fitness_goals TEXT NOT NULL DEFAULT '',
  fitness_experience TEXT NOT NULL DEFAULT 'Beginner',
  workout_preferences TEXT NOT NULL DEFAULT '',
  training_schedule TEXT NOT NULL DEFAULT '',
  dietary_preferences TEXT NOT NULL DEFAULT '',
  emergency_contact TEXT NOT NULL DEFAULT '',
  height_cm NUMERIC(5,2),
  weight_kg NUMERIC(5,2),
  target_weight_kg NUMERIC(5,2),
  target_calories INT NOT NULL DEFAULT 2200,
  target_steps INT NOT NULL DEFAULT 10000,
  target_water_ml INT NOT NULL DEFAULT 3000,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. MEMBERSHIPS
CREATE TABLE IF NOT EXISTS public.memberships (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  membership_type TEXT NOT NULL DEFAULT 'Monthly',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'pending', 'cancelled')),
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. CLIENT ASSIGNMENTS (preserves full history)
CREATE TABLE IF NOT EXISTS public.client_assignments (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  coach_id BIGINT NOT NULL REFERENCES public.coaches(id) ON DELETE CASCADE,
  assigned_by_user_id UUID NOT NULL REFERENCES public.users(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  unassigned_at TIMESTAMPTZ,
  reason TEXT NOT NULL DEFAULT 'Initial assignment',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_client_assignment
  ON public.client_assignments (client_id) WHERE is_active = TRUE;

-- 7. WORKOUT PLANS
CREATE TABLE IF NOT EXISTS public.workout_plans (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  coach_id BIGINT NOT NULL REFERENCES public.coaches(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Strength',
  day_of_week TEXT NOT NULL DEFAULT 'Monday',
  workout_date DATE NOT NULL,
  duration_minutes INT NOT NULL DEFAULT 60,
  instructions TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. WORKOUT EXERCISES
CREATE TABLE IF NOT EXISTS public.workout_exercises (
  id BIGSERIAL PRIMARY KEY,
  workout_plan_id BIGINT NOT NULL REFERENCES public.workout_plans(id) ON DELETE CASCADE,
  exercise_name TEXT NOT NULL,
  sets INT NOT NULL DEFAULT 3,
  repetitions TEXT NOT NULL DEFAULT '10-12',
  duration TEXT NOT NULL DEFAULT '',
  rest_time TEXT NOT NULL DEFAULT '60s',
  notes TEXT NOT NULL DEFAULT '',
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. DIET PLANS
CREATE TABLE IF NOT EXISTS public.diet_plans (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  coach_id BIGINT NOT NULL REFERENCES public.coaches(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Daily Nutrition Plan',
  breakfast TEXT NOT NULL DEFAULT '',
  morning_snack TEXT NOT NULL DEFAULT '',
  lunch TEXT NOT NULL DEFAULT '',
  evening_snack TEXT NOT NULL DEFAULT '',
  dinner TEXT NOT NULL DEFAULT '',
  food_recommendations TEXT NOT NULL DEFAULT '',
  dietary_restrictions TEXT NOT NULL DEFAULT '',
  additional_instructions TEXT NOT NULL DEFAULT '',
  target_calories INT NOT NULL DEFAULT 2200,
  protein_g INT NOT NULL DEFAULT 150,
  carbs_g INT NOT NULL DEFAULT 220,
  fats_g INT NOT NULL DEFAULT 70,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. ASSESSMENTS
CREATE TABLE IF NOT EXISTS public.assessments (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  coach_id BIGINT REFERENCES public.coaches(id) ON DELETE SET NULL,
  assessment_date DATE NOT NULL,
  fitness_goals TEXT NOT NULL DEFAULT '',
  training_experience TEXT NOT NULL DEFAULT '',
  fitness_activity TEXT NOT NULL DEFAULT '',
  weight_kg NUMERIC(5,2),
  body_fat_pct NUMERIC(4,2),
  progress_notes TEXT NOT NULL DEFAULT '',
  coach_comments TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Review', 'Completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 11. PROGRESS RECORDS
CREATE TABLE IF NOT EXISTS public.progress_records (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  recorded_by_user_id UUID NOT NULL REFERENCES public.users(id),
  record_date DATE NOT NULL,
  weight_kg NUMERIC(5,2),
  body_fat_pct NUMERIC(4,2),
  muscle_mass_kg NUMERIC(5,2),
  calories INT,
  steps INT,
  water_ml INT,
  energy_level INT CHECK (energy_level IS NULL OR (energy_level BETWEEN 1 AND 10)),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  link TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 13. ACTIVITY LOGS
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL DEFAULT 'SYSTEM',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id BIGINT,
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 14. OWNER REVIEWS
CREATE TABLE IF NOT EXISTS public.owner_reviews (
  id BIGSERIAL PRIMARY KEY,
  author_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('coach', 'client', 'gym')),
  target_id BIGINT,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT NOT NULL,
  comment TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Reviewed', 'Actioned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 15. GYM SETTINGS
CREATE TABLE IF NOT EXISTS public.gym_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.gym_settings (key, value) VALUES
  ('gym_name', 'FitTrack Elite Performance'),
  ('gym_tagline', 'Precision Coaching. Measurable Results.'),
  ('support_email', 'support@fittrack.local'),
  ('timezone', 'Asia/Kolkata'),
  ('default_calories_goal', '2200'),
  ('default_steps_goal', '10000'),
  ('default_water_goal_ml', '3000')
ON CONFLICT (key) DO NOTHING;

-- Foreign key & query performance indexes
CREATE INDEX IF NOT EXISTS idx_users_role_id ON public.users(role_id);
CREATE INDEX IF NOT EXISTS idx_memberships_client_id ON public.memberships(client_id);
CREATE INDEX IF NOT EXISTS idx_assignments_coach_active ON public.client_assignments(coach_id, is_active);
CREATE INDEX IF NOT EXISTS idx_assignments_assigned_by ON public.client_assignments(assigned_by_user_id);
CREATE INDEX IF NOT EXISTS idx_workout_plans_client_id ON public.workout_plans(client_id);
CREATE INDEX IF NOT EXISTS idx_workout_plans_coach_id ON public.workout_plans(coach_id);
CREATE INDEX IF NOT EXISTS idx_workout_exercises_plan_id ON public.workout_exercises(workout_plan_id);
CREATE INDEX IF NOT EXISTS idx_diet_plans_client_id ON public.diet_plans(client_id);
CREATE INDEX IF NOT EXISTS idx_diet_plans_coach_id ON public.diet_plans(coach_id);
CREATE INDEX IF NOT EXISTS idx_assessments_client_id ON public.assessments(client_id);
CREATE INDEX IF NOT EXISTS idx_assessments_coach_id ON public.assessments(coach_id);
CREATE INDEX IF NOT EXISTS idx_progress_client_date ON public.progress_records(client_id, record_date DESC);
CREATE INDEX IF NOT EXISTS idx_progress_recorded_by ON public.progress_records(recorded_by_user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor ON public.activity_logs(actor_user_id);
CREATE INDEX IF NOT EXISTS idx_owner_reviews_author ON public.owner_reviews(author_user_id);

-- updated_at triggers
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER trg_coaches_updated_at BEFORE UPDATE ON public.coaches FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER trg_clients_updated_at BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER trg_memberships_updated_at BEFORE UPDATE ON public.memberships FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER trg_workout_plans_updated_at BEFORE UPDATE ON public.workout_plans FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER trg_diet_plans_updated_at BEFORE UPDATE ON public.diet_plans FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER trg_assessments_updated_at BEFORE UPDATE ON public.assessments FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER trg_owner_reviews_updated_at BEFORE UPDATE ON public.owner_reviews FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER trg_gym_settings_updated_at BEFORE UPDATE ON public.gym_settings FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- SECURITY DEFINER helpers live in private schema (not exposed via Data API)
CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS TEXT LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT r.name FROM public.users u
  JOIN public.roles r ON r.id = u.role_id
  WHERE u.id = (select auth.uid()) AND u.status = 'active';
$$;

CREATE OR REPLACE FUNCTION private.current_coach_id()
RETURNS BIGINT LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT id FROM public.coaches WHERE user_id = (select auth.uid()) AND status = 'active' LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.current_client_id()
RETURNS BIGINT LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT id FROM public.clients WHERE user_id = (select auth.uid()) AND status = 'active' LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.is_assigned_to_current_coach(target_client_id BIGINT)
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.client_assignments
    WHERE client_id = target_client_id
      AND coach_id = private.current_coach_id()
      AND is_active = TRUE
  );
$$;

REVOKE EXECUTE ON FUNCTION private.current_user_role() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION private.current_coach_id() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION private.current_client_id() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION private.is_assigned_to_current_coach(BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION private.current_coach_id() TO authenticated;
GRANT EXECUTE ON FUNCTION private.current_client_id() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_assigned_to_current_coach(BIGINT) TO authenticated;

-- Enable RLS on all 15 public tables
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coaches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diet_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owner_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gym_settings ENABLE ROW LEVEL SECURITY;

-- Policies (explicit TO authenticated + WITH CHECK on writes)
CREATE POLICY roles_read_authenticated ON public.roles FOR SELECT TO authenticated USING (true);

CREATE POLICY users_head_coach_all ON public.users FOR ALL TO authenticated
  USING (private.current_user_role() = 'HEAD_COACH') WITH CHECK (private.current_user_role() = 'HEAD_COACH');
CREATE POLICY users_self_select ON public.users FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY users_coach_read_assigned_clients ON public.users FOR SELECT TO authenticated
  USING (private.current_user_role() = 'COACH' AND EXISTS (
    SELECT 1 FROM public.clients c WHERE c.user_id = users.id AND private.is_assigned_to_current_coach(c.id)
  ));
CREATE POLICY users_client_read_assigned_coach ON public.users FOR SELECT TO authenticated
  USING (private.current_user_role() = 'CLIENT' AND EXISTS (
    SELECT 1 FROM public.coaches co JOIN public.client_assignments ca ON ca.coach_id = co.id
    WHERE co.user_id = users.id AND ca.client_id = private.current_client_id() AND ca.is_active = TRUE
  ));
CREATE POLICY users_self_update ON public.users FOR UPDATE TO authenticated
  USING (id = (select auth.uid()))
  WITH CHECK (id = (select auth.uid()) AND role_id = (SELECT u.role_id FROM public.users u WHERE u.id = (select auth.uid())));

CREATE POLICY coaches_head_coach_all ON public.coaches FOR ALL TO authenticated
  USING (private.current_user_role() = 'HEAD_COACH') WITH CHECK (private.current_user_role() = 'HEAD_COACH');
CREATE POLICY coaches_self_read_update ON public.coaches FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY coaches_self_update ON public.coaches FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY coaches_client_read_assigned ON public.coaches FOR SELECT TO authenticated
  USING (private.current_user_role() = 'CLIENT' AND EXISTS (
    SELECT 1 FROM public.client_assignments ca
    WHERE ca.coach_id = coaches.id AND ca.client_id = private.current_client_id() AND ca.is_active = TRUE
  ));

CREATE POLICY clients_head_coach_all ON public.clients FOR ALL TO authenticated
  USING (private.current_user_role() = 'HEAD_COACH') WITH CHECK (private.current_user_role() = 'HEAD_COACH');
CREATE POLICY clients_coach_read_assigned ON public.clients FOR SELECT TO authenticated
  USING (private.current_user_role() = 'COACH' AND private.is_assigned_to_current_coach(id));
CREATE POLICY clients_self_select ON public.clients FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY clients_self_update ON public.clients FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY memberships_head_coach_all ON public.memberships FOR ALL TO authenticated
  USING (private.current_user_role() = 'HEAD_COACH') WITH CHECK (private.current_user_role() = 'HEAD_COACH');
CREATE POLICY memberships_client_read ON public.memberships FOR SELECT TO authenticated USING (client_id = private.current_client_id());
CREATE POLICY memberships_coach_read_assigned ON public.memberships FOR SELECT TO authenticated
  USING (private.current_user_role() = 'COACH' AND private.is_assigned_to_current_coach(client_id));

CREATE POLICY assignments_head_coach_all ON public.client_assignments FOR ALL TO authenticated
  USING (private.current_user_role() = 'HEAD_COACH') WITH CHECK (private.current_user_role() = 'HEAD_COACH');
CREATE POLICY assignments_coach_read_own ON public.client_assignments FOR SELECT TO authenticated USING (coach_id = private.current_coach_id());
CREATE POLICY assignments_client_read_own ON public.client_assignments FOR SELECT TO authenticated USING (client_id = private.current_client_id());

CREATE POLICY workouts_head_coach_all ON public.workout_plans FOR ALL TO authenticated
  USING (private.current_user_role() = 'HEAD_COACH') WITH CHECK (private.current_user_role() = 'HEAD_COACH');
CREATE POLICY workouts_coach_assigned ON public.workout_plans FOR ALL TO authenticated
  USING (private.current_user_role() = 'COACH' AND private.is_assigned_to_current_coach(client_id))
  WITH CHECK (private.current_user_role() = 'COACH' AND private.is_assigned_to_current_coach(client_id));
CREATE POLICY workouts_client_read ON public.workout_plans FOR SELECT TO authenticated USING (client_id = private.current_client_id());

CREATE POLICY exercises_head_coach_all ON public.workout_exercises FOR ALL TO authenticated
  USING (private.current_user_role() = 'HEAD_COACH') WITH CHECK (private.current_user_role() = 'HEAD_COACH');
CREATE POLICY exercises_coach_assigned ON public.workout_exercises FOR ALL TO authenticated
  USING (private.current_user_role() = 'COACH' AND EXISTS (
    SELECT 1 FROM public.workout_plans wp WHERE wp.id = workout_exercises.workout_plan_id AND private.is_assigned_to_current_coach(wp.client_id)
  ))
  WITH CHECK (private.current_user_role() = 'COACH' AND EXISTS (
    SELECT 1 FROM public.workout_plans wp WHERE wp.id = workout_exercises.workout_plan_id AND private.is_assigned_to_current_coach(wp.client_id)
  ));
CREATE POLICY exercises_client_read ON public.workout_exercises FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.workout_plans wp WHERE wp.id = workout_exercises.workout_plan_id AND wp.client_id = private.current_client_id()
  ));
CREATE POLICY exercises_client_toggle_complete ON public.workout_exercises FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.workout_plans wp WHERE wp.id = workout_exercises.workout_plan_id AND wp.client_id = private.current_client_id()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.workout_plans wp WHERE wp.id = workout_exercises.workout_plan_id AND wp.client_id = private.current_client_id()
  ));

CREATE POLICY diets_head_coach_all ON public.diet_plans FOR ALL TO authenticated
  USING (private.current_user_role() = 'HEAD_COACH') WITH CHECK (private.current_user_role() = 'HEAD_COACH');
CREATE POLICY diets_coach_assigned ON public.diet_plans FOR ALL TO authenticated
  USING (private.current_user_role() = 'COACH' AND private.is_assigned_to_current_coach(client_id))
  WITH CHECK (private.current_user_role() = 'COACH' AND private.is_assigned_to_current_coach(client_id));
CREATE POLICY diets_client_read ON public.diet_plans FOR SELECT TO authenticated USING (client_id = private.current_client_id());

CREATE POLICY assessments_head_coach_all ON public.assessments FOR ALL TO authenticated
  USING (private.current_user_role() = 'HEAD_COACH') WITH CHECK (private.current_user_role() = 'HEAD_COACH');
CREATE POLICY assessments_coach_assigned ON public.assessments FOR ALL TO authenticated
  USING (private.current_user_role() = 'COACH' AND private.is_assigned_to_current_coach(client_id))
  WITH CHECK (private.current_user_role() = 'COACH' AND private.is_assigned_to_current_coach(client_id));
CREATE POLICY assessments_client_read ON public.assessments FOR SELECT TO authenticated USING (client_id = private.current_client_id());
CREATE POLICY assessments_client_insert ON public.assessments FOR INSERT TO authenticated
  WITH CHECK (client_id = private.current_client_id() AND status = 'Pending');

CREATE POLICY progress_head_coach_all ON public.progress_records FOR ALL TO authenticated
  USING (private.current_user_role() = 'HEAD_COACH') WITH CHECK (private.current_user_role() = 'HEAD_COACH');
CREATE POLICY progress_coach_assigned ON public.progress_records FOR ALL TO authenticated
  USING (private.current_user_role() = 'COACH' AND private.is_assigned_to_current_coach(client_id))
  WITH CHECK (private.current_user_role() = 'COACH' AND private.is_assigned_to_current_coach(client_id));
CREATE POLICY progress_client_read_write ON public.progress_records FOR SELECT TO authenticated USING (client_id = private.current_client_id());
CREATE POLICY progress_client_insert ON public.progress_records FOR INSERT TO authenticated
  WITH CHECK (client_id = private.current_client_id() AND recorded_by_user_id = (select auth.uid()));
CREATE POLICY progress_client_update ON public.progress_records FOR UPDATE TO authenticated
  USING (client_id = private.current_client_id()) WITH CHECK (client_id = private.current_client_id());

CREATE POLICY notifications_own_select ON public.notifications FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY notifications_own_update ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY notifications_head_coach_all ON public.notifications FOR ALL TO authenticated
  USING (private.current_user_role() = 'HEAD_COACH') WITH CHECK (private.current_user_role() = 'HEAD_COACH');

CREATE POLICY activity_logs_head_coach_read ON public.activity_logs FOR SELECT TO authenticated USING (private.current_user_role() = 'HEAD_COACH');
CREATE POLICY activity_logs_coach_read_own ON public.activity_logs FOR SELECT TO authenticated
  USING (private.current_user_role() = 'COACH' AND (
    actor_user_id = (select auth.uid())
    OR actor_user_id IN (
      SELECT c.user_id FROM public.client_assignments ca
      JOIN public.clients c ON c.id = ca.client_id
      WHERE ca.coach_id = private.current_coach_id() AND ca.is_active = TRUE
    )
  ));

CREATE POLICY owner_reviews_head_coach_all ON public.owner_reviews FOR ALL TO authenticated
  USING (private.current_user_role() = 'HEAD_COACH') WITH CHECK (private.current_user_role() = 'HEAD_COACH');

CREATE POLICY gym_settings_read_authenticated ON public.gym_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY gym_settings_head_coach_write ON public.gym_settings FOR ALL TO authenticated
  USING (private.current_user_role() = 'HEAD_COACH') WITH CHECK (private.current_user_role() = 'HEAD_COACH');
