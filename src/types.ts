export type UserRole = 'HEAD_COACH' | 'COACH' | 'CLIENT';

export interface AuthUser {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  avatar_url?: string;
  status: 'active' | 'inactive';
  role: UserRole;
  coach_id?: number | null;
  client_id?: number | null;
  last_login_at?: string;
}

export interface CoachRecord {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone: string;
  avatar_url: string;
  specialization: string;
  experience_years: number;
  bio: string;
  certifications: string;
  rating: number;
  status: 'active' | 'inactive';
  assigned_clients_count?: number;
  workout_plans_count?: number;
  diet_plans_count?: number;
  pending_assessments_count?: number;
  last_login_at?: string;
  created_at?: string;
}

export interface ClientRecord {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone: string;
  avatar_url: string;
  date_of_birth: string;
  gender: string;
  address: string;
  fitness_goals: string;
  fitness_experience: string;
  workout_preferences: string;
  training_schedule: string;
  dietary_preferences: string;
  emergency_contact: string;
  height_cm: number | null;
  weight_kg: number | null;
  target_weight_kg: number | null;
  target_calories: number;
  target_steps: number;
  target_water_ml: number;
  status: 'active' | 'inactive';
  membership_type?: string;
  membership_start?: string;
  membership_end?: string;
  membership_status?: string;
  membership_price?: number;
  assigned_coach_id?: number | null;
  assigned_coach_name?: string | null;
  assigned_coach_email?: string | null;
  assigned_coach_phone?: string | null;
  assigned_coach_specialization?: string | null;
  assigned_at?: string | null;
  workout_plans_count?: number;
  diet_plans_count?: number;
  pending_assessments_count?: number;
  created_at?: string;
}

export interface WorkoutExercise {
  id?: number;
  exercise_name: string;
  sets: number;
  repetitions: string;
  duration: string;
  rest_time: string;
  notes: string;
  completed?: number | boolean;
}

export interface WorkoutPlan {
  id: number;
  client_id: number;
  coach_id: number;
  client_name?: string;
  coach_name?: string;
  title: string;
  category: string;
  day_of_week: string;
  workout_date: string;
  duration_minutes: number;
  instructions: string;
  status: string;
  exercises: WorkoutExercise[];
  created_at?: string;
}

export interface DietPlan {
  id: number;
  client_id: number;
  coach_id: number;
  client_name?: string;
  coach_name?: string;
  title: string;
  breakfast: string;
  morning_snack: string;
  lunch: string;
  evening_snack: string;
  dinner: string;
  food_recommendations: string;
  dietary_restrictions: string;
  additional_instructions: string;
  target_calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  updated_at?: string;
}

export interface AssessmentRecord {
  id: number;
  client_id: number;
  coach_id: number | null;
  client_name?: string;
  coach_name?: string;
  assessment_date: string;
  fitness_goals: string;
  training_experience: string;
  fitness_activity: string;
  weight_kg: number | null;
  body_fat_pct: number | null;
  progress_notes: string;
  coach_comments: string;
  status: 'Pending' | 'In Review' | 'Completed';
}

export interface ProgressRecord {
  id: number;
  client_id: number;
  client_name?: string;
  recorded_by_name?: string;
  record_date: string;
  weight_kg: number | null;
  body_fat_pct: number | null;
  muscle_mass_kg: number | null;
  calories: number | null;
  steps: number | null;
  water_ml: number | null;
  energy_level: number | null;
  notes: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  is_read: number;
  link: string;
  created_at: string;
}

export interface ActivityLog {
  id: number;
  actor_name: string | null;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: number | null;
  details: string;
  created_at: string;
}

export interface OwnerReview {
  id: number;
  author_name: string;
  target_type: 'coach' | 'client' | 'gym';
  target_id: number | null;
  target_name: string;
  rating: number;
  title: string;
  comment: string;
  status: 'Open' | 'Reviewed' | 'Actioned';
  created_at: string;
}
