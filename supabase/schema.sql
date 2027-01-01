-- ============================================================================
-- FitTrack – Complete Gym Management System
-- Production PostgreSQL / Supabase Schema + Strict Row Level Security (RLS)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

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
  phone TEXT DEFAULT '',
  avatar_url TEXT DEFAULT '',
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
  bio TEXT DEFAULT '',
  certifications TEXT DEFAULT '',
  rating NUMERIC(3,2) NOT NULL DEFAULT 4.80,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. CLIENTS
CREATE TABLE IF NOT EXISTS public.clients (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  date_of_birth DATE,
  gender TEXT DEFAULT '',
  address TEXT DEFAULT '',
  fitness_goals TEXT DEFAULT '',
  fitness_experience TEXT DEFAULT 'Beginner',
  workout_preferences TEXT DEFAULT '',
  training_schedule TEXT DEFAULT '',
  dietary_preferences TEXT DEFAULT '',
  emergency_contact TEXT DEFAULT '',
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
  notes TEXT DEFAULT '',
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
  reason TEXT DEFAULT 'Initial assignment',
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
  instructions TEXT DEFAULT '',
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
  duration TEXT DEFAULT '',
  rest_time TEXT NOT NULL DEFAULT '60s',
  notes TEXT DEFAULT '',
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
  morning_snack TEXT DEFAULT '',
  lunch TEXT NOT NULL DEFAULT '',
  evening_snack TEXT DEFAULT '',
  dinner TEXT NOT NULL DEFAULT '',
  food_recommendations TEXT DEFAULT '',
  dietary_restrictions TEXT DEFAULT '',
  additional_instructions TEXT DEFAULT '',
  target_calories INT DEFAULT 2200,
  protein_g INT DEFAULT 150,
  carbs_g INT DEFAULT 220,
  fats_g INT DEFAULT 70,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. ASSESSMENTS
CREATE TABLE IF NOT EXISTS public.assessments (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  coach_id BIGINT REFERENCES public.coaches(id) ON DELETE SET NULL,
  assessment_date DATE NOT NULL,
  fitness_goals TEXT DEFAULT '',
  training_experience TEXT DEFAULT '',
  fitness_activity TEXT DEFAULT '',
  weight_kg NUMERIC(5,2),
  body_fat_pct NUMERIC(4,2),
  progress_notes TEXT DEFAULT '',
  coach_comments TEXT DEFAULT '',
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
  energy_level INT CHECK (energy_level BETWEEN 1 AND 10),
  notes TEXT DEFAULT '',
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
  link TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 13. ACTIVITY LOGS
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  actor_role TEXT DEFAULT 'SYSTEM',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id BIGINT,
  details TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Helper Security Definer Functions
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT r.name FROM public.users u
  JOIN public.roles r ON r.id = u.role_id
  WHERE u.id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_coach_id()
RETURNS BIGINT LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT id FROM public.coaches WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_client_id()
RETURNS BIGINT LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT id FROM public.clients WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_assigned_to_current_coach(target_client_id BIGINT)
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.client_assignments
    WHERE client_id = target_client_id
      AND coach_id = public.current_coach_id()
      AND is_active = TRUE
  );
$$;

-- Enable Row Level Security on all tables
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

-- Policies
CREATE POLICY head_coach_all_users ON public.users FOR ALL USING (public.current_user_role() = 'HEAD_COACH');
CREATE POLICY self_read_users ON public.users FOR SELECT USING (id = auth.uid());

CREATE POLICY head_coach_all_clients ON public.clients FOR ALL USING (public.current_user_role() = 'HEAD_COACH');
CREATE POLICY coach_read_assigned_clients ON public.clients FOR SELECT USING (
  public.current_user_role() = 'COACH' AND public.is_assigned_to_current_coach(id)
);
CREATE POLICY client_own_row ON public.clients FOR SELECT USING (user_id = auth.uid());

CREATE POLICY workouts_access ON public.workout_plans FOR ALL USING (
  public.current_user_role() = 'HEAD_COACH'
  OR (public.current_user_role() = 'COACH' AND public.is_assigned_to_current_coach(client_id))
  OR (public.current_user_role() = 'CLIENT' AND client_id = public.current_client_id())
);

CREATE POLICY diets_access ON public.diet_plans FOR ALL USING (
  public.current_user_role() = 'HEAD_COACH'
  OR (public.current_user_role() = 'COACH' AND public.is_assigned_to_current_coach(client_id))
  OR (public.current_user_role() = 'CLIENT' AND client_id = public.current_client_id())
);

CREATE POLICY assessments_access ON public.assessments FOR ALL USING (
  public.current_user_role() = 'HEAD_COACH'
  OR (public.current_user_role() = 'COACH' AND public.is_assigned_to_current_coach(client_id))
  OR (public.current_user_role() = 'CLIENT' AND client_id = public.current_client_id())
);

CREATE POLICY progress_access ON public.progress_records FOR ALL USING (
  public.current_user_role() = 'HEAD_COACH'
  OR (public.current_user_role() = 'COACH' AND public.is_assigned_to_current_coach(client_id))
  OR (public.current_user_role() = 'CLIENT' AND client_id = public.current_client_id())
);

CREATE POLICY notifications_own ON public.notifications FOR ALL USING (user_id = auth.uid());
CREATE POLICY activity_logs_head_coach ON public.activity_logs FOR SELECT USING (public.current_user_role() = 'HEAD_COACH');
