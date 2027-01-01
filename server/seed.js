import { db, initSchema, getRoleId } from './db.js';
import { hashPassword } from './auth.js';

function isoDaysOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function seedDatabase({ reset = false } = {}) {
  initSchema();

  if (reset) {
    const tables = [
      'password_resets',
      'sessions',
      'owner_reviews',
      'activity_logs',
      'notifications',
      'progress_records',
      'assessments',
      'diet_plans',
      'workout_exercises',
      'workout_plans',
      'client_assignments',
      'memberships',
      'clients',
      'coaches',
      'users',
    ];
    for (const t of tables) {
      db.prepare(`DELETE FROM ${t}`).run();
    }
  }

  const existing = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (existing.count > 0 && !reset) {
    return false;
  }

  const headCoachRoleId = getRoleId('HEAD_COACH');
  const coachRoleId = getRoleId('COACH');
  const clientRoleId = getRoleId('CLIENT');

  const insertUser = db.prepare(`
    INSERT INTO users (email, password_hash, role_id, full_name, phone, avatar_url, status, last_login_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertCoach = db.prepare(`
    INSERT INTO coaches (user_id, specialization, experience_years, bio, certifications, rating, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertClient = db.prepare(`
    INSERT INTO clients (
      user_id, date_of_birth, gender, address, fitness_goals, fitness_experience,
      workout_preferences, training_schedule, dietary_preferences, emergency_contact,
      height_cm, weight_kg, target_weight_kg, target_calories, target_steps, target_water_ml, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertMembership = db.prepare(`
    INSERT INTO memberships (client_id, membership_type, start_date, end_date, status, price, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertAssignment = db.prepare(`
    INSERT INTO client_assignments (client_id, coach_id, assigned_by_user_id, is_active, assigned_at, reason)
    VALUES (?, ?, ?, ?, datetime('now', ?), ?)
  `);

  // 1. Head Coach (Gym Owner)
  const ownerRes = insertUser.run(
    'owner@fittrack.com',
    hashPassword('Admin@123'),
    headCoachRoleId,
    'Vikram Rathore',
    '+91 98201 44500',
    '',
    'active',
    new Date().toISOString()
  );
  const ownerId = Number(ownerRes.lastInsertRowid);

  // 2. Coaches
  const c1User = insertUser.run(
    'arjun@fittrack.com',
    hashPassword('Coach@123'),
    coachRoleId,
    'Arjun Mehta',
    '+91 98765 11220',
    '',
    'active',
    new Date(Date.now() - 3600000 * 2).toISOString()
  );
  const coach1Id = Number(
    insertCoach.run(
      Number(c1User.lastInsertRowid),
      'Strength & Hypertrophy',
      8,
      'CSCS-certified strength coach specializing in progressive overload and athletic conditioning.',
      'CSCS, NSCA-CPT, Precision Nutrition L1',
      4.9,
      'active'
    ).lastInsertRowid
  );

  const c2User = insertUser.run(
    'priya@fittrack.com',
    hashPassword('Coach@123'),
    coachRoleId,
    'Priya Nair',
    '+91 98765 33445',
    '',
    'active',
    new Date(Date.now() - 3600000 * 5).toISOString()
  );
  const coach2Id = Number(
    insertCoach.run(
      Number(c2User.lastInsertRowid),
      'Fat Loss & Metabolic Conditioning',
      6,
      'Specializes in sustainable body recomposition, HIIT, and habit-based nutrition.',
      'ACE-CPT, PN1, Kettlebell L2',
      4.8,
      'active'
    ).lastInsertRowid
  );

  const c3User = insertUser.run(
    'rohan@fittrack.com',
    hashPassword('Coach@123'),
    coachRoleId,
    'Rohan Kapoor',
    '+91 98765 77889',
    '',
    'inactive',
    new Date(Date.now() - 86400000 * 14).toISOString()
  );
  const coach3Id = Number(
    insertCoach.run(
      Number(c3User.lastInsertRowid),
      'Mobility & Functional Training',
      5,
      'Currently on sabbatical. Focuses on injury prevention and joint resilience.',
      'FMS L2, FRCms',
      4.6,
      'inactive'
    ).lastInsertRowid
  );

  // 3. Clients
  const clientSeeds = [
    {
      email: 'aisha@fittrack.com',
      name: 'Aisha Sharma',
      phone: '+91 99100 22334',
      status: 'active',
      dob: '1996-04-12',
      gender: 'Female',
      address: 'Indiranagar, Bengaluru',
      goals: 'Fat loss, lean muscle definition, and 5K endurance',
      exp: 'Intermediate',
      workoutPref: 'Strength + HIIT',
      schedule: 'Mon, Tue, Thu, Fri - 6:30 AM',
      dietPref: 'High Protein Vegetarian',
      emergency: 'Suresh Sharma (+91 99100 99001)',
      height: 165,
      weight: 64.2,
      targetWeight: 59.0,
      targetCal: 1850,
      targetSteps: 10000,
      targetWater: 3000,
      memType: 'Annual Pro',
      memStart: isoDaysOffset(-90),
      memEnd: isoDaysOffset(275),
      memPrice: 36000,
      coachId: coach1Id,
    },
    {
      email: 'kabir@fittrack.com',
      name: 'Kabir Malhotra',
      phone: '+91 99200 55441',
      status: 'active',
      dob: '1992-09-21',
      gender: 'Male',
      address: 'Bandra West, Mumbai',
      goals: 'Lean hypertrophy and bench press 100kg',
      exp: 'Advanced',
      workoutPref: 'Push / Pull / Legs',
      schedule: 'Mon–Fri - 7:00 PM',
      dietPref: 'Non-Vegetarian High Protein',
      emergency: 'Neha Malhotra (+91 99200 99002)',
      height: 179,
      weight: 78.5,
      targetWeight: 82.0,
      targetCal: 2750,
      targetSteps: 9000,
      targetWater: 3800,
      memType: 'Quarterly Elite',
      memStart: isoDaysOffset(-40),
      memEnd: isoDaysOffset(50),
      memPrice: 12000,
      coachId: coach1Id,
    },
    {
      email: 'meera@fittrack.com',
      name: 'Meera Krishnan',
      phone: '+91 99300 66778',
      status: 'active',
      dob: '1998-01-15',
      gender: 'Female',
      address: 'Adyar, Chennai',
      goals: 'Weight management, posture correction, core strength',
      exp: 'Beginner',
      workoutPref: 'Full Body Functional',
      schedule: 'Mon, Wed, Fri - 7:30 AM',
      dietPref: 'Eggetarian',
      emergency: 'Ravi Krishnan (+91 99300 99003)',
      height: 160,
      weight: 68.0,
      targetWeight: 60.0,
      targetCal: 1700,
      targetSteps: 8500,
      targetWater: 2800,
      memType: 'Annual Pro',
      memStart: isoDaysOffset(-60),
      memEnd: isoDaysOffset(305),
      memPrice: 36000,
      coachId: coach2Id,
    },
    {
      email: 'dev@fittrack.com',
      name: 'Dev Patel',
      phone: '+91 99400 88991',
      status: 'active',
      dob: '1990-11-08',
      gender: 'Male',
      address: 'Navrangpura, Ahmedabad',
      goals: 'Reduce waist size by 3 inches and boost daily stamina',
      exp: 'Intermediate',
      workoutPref: 'Metabolic Circuits & Walking',
      schedule: 'Tue, Thu, Sat - 6:00 AM',
      dietPref: 'Vegetarian',
      emergency: 'Riya Patel (+91 99400 99004)',
      height: 175,
      weight: 86.4,
      targetWeight: 77.0,
      targetCal: 2050,
      targetSteps: 12000,
      targetWater: 3500,
      memType: 'Monthly Standard',
      memStart: isoDaysOffset(-15),
      memEnd: isoDaysOffset(15),
      memPrice: 4500,
      coachId: coach2Id,
    },
    {
      email: 'sana@fittrack.com',
      name: 'Sana Siddiqui',
      phone: '+91 99500 11229',
      status: 'inactive',
      dob: '1995-07-03',
      gender: 'Female',
      address: 'Jubilee Hills, Hyderabad',
      goals: 'Return to consistent strength training after travel',
      exp: 'Beginner',
      workoutPref: 'Low Impact & Mobility',
      schedule: 'Flexible evenings',
      dietPref: 'Balanced Halal',
      emergency: 'Imran Siddiqui (+91 99500 99005)',
      height: 162,
      weight: 61.5,
      targetWeight: 58.0,
      targetCal: 1800,
      targetSteps: 8000,
      targetWater: 2500,
      memType: 'Monthly Standard',
      memStart: isoDaysOffset(-75),
      memEnd: isoDaysOffset(-15),
      memPrice: 4500,
      coachId: null,
    },
  ];

  const createdClients = [];
  for (let i = 0; i < clientSeeds.length; i++) {
    const cs = clientSeeds[i];
    const uRes = insertUser.run(
      cs.email,
      hashPassword('Client@123'),
      clientRoleId,
      cs.name,
      cs.phone,
      '',
      cs.status,
      new Date(Date.now() - 3600000 * (i + 1) * 3).toISOString()
    );
    const uid = Number(uRes.lastInsertRowid);
    const cRes = insertClient.run(
      uid,
      cs.dob,
      cs.gender,
      cs.address,
      cs.goals,
      cs.exp,
      cs.workoutPref,
      cs.schedule,
      cs.dietPref,
      cs.emergency,
      cs.height,
      cs.weight,
      cs.targetWeight,
      cs.targetCal,
      cs.targetSteps,
      cs.targetWater,
      cs.status
    );
    const cid = Number(cRes.lastInsertRowid);
    insertMembership.run(
      cid,
      cs.memType,
      cs.memStart,
      cs.memEnd,
      cs.status === 'active' ? 'active' : 'expired',
      cs.memPrice,
      cs.status === 'active' ? 'Paid in full' : 'Renewal pending'
    );
    if (cs.coachId) {
      insertAssignment.run(cid, cs.coachId, ownerId, 1, `-${30 - i * 5} days`, 'Initial onboarding assignment');
    }
    createdClients.push({ ...cs, userId: uid, clientId: cid });
  }

  // Historical reassignment example for Dev Patel
  db.prepare(
    `INSERT INTO client_assignments (client_id, coach_id, assigned_by_user_id, is_active, assigned_at, unassigned_at, reason)
     VALUES (?, ?, ?, 0, datetime('now', '-55 days'), datetime('now', '-15 days'), 'Switched to Fat Loss specialist')`
  ).run(createdClients[3].clientId, coach3Id, ownerId);

  // 4. Workout Plans & Exercises
  const insertWorkout = db.prepare(`
    INSERT INTO workout_plans (client_id, coach_id, title, category, day_of_week, workout_date, duration_minutes, instructions, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertExercise = db.prepare(`
    INSERT INTO workout_exercises (workout_plan_id, exercise_name, sets, repetitions, duration, rest_time, notes, completed, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const today = isoDaysOffset(0);
  const w1 = Number(
    insertWorkout.run(
      createdClients[0].clientId,
      coach1Id,
      'Upper Body Power & Core',
      'Strength',
      'Monday',
      today,
      55,
      'Warm up shoulders for 5 minutes. Keep RPE around 8 on main compound lifts and control the eccentric phase.',
      'active'
    ).lastInsertRowid
  );
  insertExercise.run(w1, 'Incline Dumbbell Press', 4, '8-10', '12 min', '90s', '2-sec pause at bottom', 1, 1);
  insertExercise.run(w1, 'Chest-Supported Row', 4, '10-12', '10 min', '75s', 'Squeeze shoulder blades', 1, 2);
  insertExercise.run(w1, 'Seated Overhead Press', 3, '10', '8 min', '75s', 'Brace core tightly', 0, 3);
  insertExercise.run(w1, 'Face Pulls', 3, '15', '6 min', '45s', 'External rotation focus', 0, 4);
  insertExercise.run(w1, 'Hanging Knee Raises', 3, '12-15', '6 min', '45s', 'No swinging', 0, 5);

  const w2 = Number(
    insertWorkout.run(
      createdClients[0].clientId,
      coach1Id,
      'Lower Body Strength & Glutes',
      'Hypertrophy',
      'Wednesday',
      isoDaysOffset(2),
      60,
      'Drive through mid-foot on squats and maintain neutral spine during RDLs.',
      'active'
    ).lastInsertRowid
  );
  insertExercise.run(w2, 'Barbell Back Squat', 4, '6-8', '14 min', '120s', 'Full depth controlled', 0, 1);
  insertExercise.run(w2, 'Romanian Deadlift', 4, '10', '12 min', '90s', 'Feel hamstring stretch', 0, 2);
  insertExercise.run(w2, 'Walking Lunges', 3, '12/leg', '10 min', '60s', 'Long stride', 0, 3);
  insertExercise.run(w2, 'Plank Hold', 3, '60s', '5 min', '45s', 'Max tension', 0, 4);

  const w3 = Number(
    insertWorkout.run(
      createdClients[1].clientId,
      coach1Id,
      'Heavy Push Day (Chest/Shoulders/Tri)',
      'Strength',
      'Monday',
      today,
      70,
      'Progressive overload week 4. Add 2.5kg to top set if all reps are clean.',
      'active'
    ).lastInsertRowid
  );
  insertExercise.run(w3, 'Barbell Bench Press', 5, '5', '15 min', '150s', 'Top set at 87.5kg', 1, 1);
  insertExercise.run(w3, 'Overhead Barbell Press', 4, '6-8', '12 min', '120s', 'Strict form', 0, 2);
  insertExercise.run(w3, 'Weighted Dips', 3, '8-10', '10 min', '90s', 'Slight forward lean', 0, 3);
  insertExercise.run(w3, 'Cable Lateral Raise', 4, '15', '8 min', '45s', 'Constant tension', 0, 4);

  const w4 = Number(
    insertWorkout.run(
      createdClients[2].clientId,
      coach2Id,
      'Metabolic Conditioning Circuit',
      'HIIT',
      'Tuesday',
      today,
      45,
      'Keep rest strictly timed. Focus on crisp breathing between rounds.',
      'active'
    ).lastInsertRowid
  );
  insertExercise.run(w4, 'Goblet Squats', 4, '15', '8 min', '45s', '12kg kettlebell', 0, 1);
  insertExercise.run(w4, 'Kettlebell Swings', 4, '20', '8 min', '45s', 'Explosive hip hinge', 0, 2);
  insertExercise.run(w4, 'Incline Push-Ups', 3, '12', '6 min', '45s', 'Chest to bench', 0, 3);
  insertExercise.run(w4, 'Dead Bug', 3, '10/side', '6 min', '30s', 'Press lower back down', 0, 4);

  const w5 = Number(
    insertWorkout.run(
      createdClients[3].clientId,
      coach2Id,
      'Fat Loss Full Body Blast',
      'Conditioning',
      'Thursday',
      isoDaysOffset(1),
      50,
      'Maintain steady heart rate in Zone 3–4 during finishers.',
      'active'
    ).lastInsertRowid
  );
  insertExercise.run(w5, 'Trap Bar Deadlift', 4, '8', '12 min', '90s', 'Neutral grip', 0, 1);
  insertExercise.run(w5, 'Dumbbell Thrusters', 3, '12', '8 min', '60s', 'Smooth rhythm', 0, 2);
  insertExercise.run(w5, 'Assault Bike Finisher', 5, '30s hard', '10 min', '60s', 'All-out intervals', 0, 3);

  // 5. Diet Plans
  const insertDiet = db.prepare(`
    INSERT INTO diet_plans (
      client_id, coach_id, title, breakfast, morning_snack, lunch, evening_snack, dinner,
      food_recommendations, dietary_restrictions, additional_instructions, target_calories, protein_g, carbs_g, fats_g
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertDiet.run(
    createdClients[0].clientId,
    coach1Id,
    'Lean Recomposition Plan (Veg)',
    '50g rolled oats with 1 scoop whey protein, chia seeds, and blueberries',
    '150g Greek yogurt with 10 almonds and cinnamon',
    '150g grilled paneer tikka, 1 cup quinoa, mixed salad with olive oil dressing',
    'Roasted makhana (30g) + green tea + 1 apple',
    'Moong dal chilla (2 medium) with mint chutney and sautéed broccoli & tofu',
    'Paneer, tofu, Greek yogurt, lentils, oats, berries, leafy greens',
    'No deep-fried snacks, avoid sugary beverages after 6 PM',
    'Drink 500ml water immediately upon waking. Hit at least 115g protein daily.',
    1850,
    118,
    190,
    62
  );

  insertDiet.run(
    createdClients[1].clientId,
    coach1Id,
    'Clean Lean Bulk Protocol',
    '4 whole eggs + 2 egg whites, 2 sourdough toast slices, 1 banana',
    'Protein shake (1.5 scoops) + peanut butter rice cakes',
    '220g grilled chicken breast, 1.5 cups jasmine rice, roasted veggies',
    'Trail mix (35g) + cold coffee (unsweetened)',
    '200g salmon or lean mutton, sweet potato mash (200g), asparagus',
    'Eggs, chicken breast, fatty fish, rice, potatoes, olive oil',
    'Limit alcohol to 1 occasion per month; minimize ultra-processed sauces',
    'Take 5g creatine monohydrate post-workout with dinner carbs.',
    2750,
    185,
    310,
    78
  );

  insertDiet.run(
    createdClients[2].clientId,
    coach2Id,
    'Balanced Fat Loss Plan',
    '2 boiled eggs + veggie omelette with 1 multigrain toast',
    '1 seasonal fruit + 6 walnuts',
    '1 cup brown rice, dal tadka (low oil), grilled veggies, cucumber raita',
    'Sprouts chaat with lemon & coriander',
    'Vegetable soup + 2 egg white bhurji wraps in jowar roti',
    'Eggs, sprouts, raita, millets, cruciferous vegetables',
    'No refined sugar; keep dinner 2.5 hours before sleep',
    'Aim for 15 minutes light walk after lunch and dinner.',
    1700,
    95,
    185,
    55
  );

  insertDiet.run(
    createdClients[3].clientId,
    coach2Id,
    'Metabolic Reset Vegetarian Plan',
    'Besan chilla with grated paneer (100g) and green chutney',
    'Buttermilk (chaas) with roasted cumin + handful of chana',
    '2 phulkas, palak paneer (light oil), kachumber salad',
    '1 scoop plant protein shake + pear',
    'Tofu stir-fry with bell peppers, mushrooms, and cauliflower rice',
    'High-fiber vegetables, paneer, tofu, chickpeas, buttermilk',
    'Avoid white bread, bakery items, and late-night snacking',
    'Track daily step count and hit 3.5L water consistently.',
    2050,
    125,
    210,
    65
  );

  // 6. Assessments
  const insertAssessment = db.prepare(`
    INSERT INTO assessments (
      client_id, coach_id, assessment_date, fitness_goals, training_experience,
      fitness_activity, weight_kg, body_fat_pct, progress_notes, coach_comments, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertAssessment.run(
    createdClients[0].clientId,
    coach1Id,
    isoDaysOffset(-3),
    'Drop 5kg body fat while keeping upper body strength high',
    '2 years consistent lifting',
    '4x strength/week + 10k daily steps',
    64.2,
    24.1,
    'Energy is strong during morning workouts. Slightly sore after squat day.',
    'Excellent adherence. Slightly increase protein by 10g on leg days.',
    'Completed'
  );
  insertAssessment.run(
    createdClients[0].clientId,
    coach1Id,
    today,
    'Improve pull-up strength and 5K pace below 27 minutes',
    '2 years consistent lifting',
    '4x strength + 2x Zone 2 runs',
    63.8,
    23.8,
    'Hit new PR on incline DB press (16kg x 10). Ready for next phase.',
    '',
    'Pending'
  );
  insertAssessment.run(
    createdClients[1].clientId,
    coach1Id,
    isoDaysOffset(-1),
    'Reach 100kg bench press with clean pause',
    '4 years lifting',
    '5x Push/Pull/Legs split',
    78.5,
    14.5,
    'Sleep averaged 7.2 hrs. Elbows feel recovered.',
    'Solid progression. Reviewing bar speed before peaking cycle.',
    'In Review'
  );
  insertAssessment.run(
    createdClients[2].clientId,
    coach2Id,
    isoDaysOffset(-2),
    'Build core endurance and fix desk-related shoulder tightness',
    '6 months',
    '3x full body functional training',
    68.0,
    29.0,
    'Back stiffness reduced significantly this week!',
    '',
    'Pending'
  );
  insertAssessment.run(
    createdClients[3].clientId,
    coach2Id,
    isoDaysOffset(-10),
    'Lose 9kg sustainably over 5 months',
    '1.5 years on and off',
    '3x circuits + daily brisk walk',
    86.4,
    26.2,
    'Consistent 11k steps/day for two weeks straight.',
    'Great momentum! Keep calories steady around 2050.',
    'Completed'
  );

  // 7. Progress Records (last 14 days for Aisha, 7 days for others)
  const insertProgress = db.prepare(`
    INSERT INTO progress_records (
      client_id, recorded_by_user_id, record_date, weight_kg, body_fat_pct,
      muscle_mass_kg, calories, steps, water_ml, energy_level, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (let d = 13; d >= 0; d--) {
    const dt = isoDaysOffset(-d);
    const w = Number((65.6 - (13 - d) * 0.11 + Math.sin(d) * 0.1).toFixed(1));
    insertProgress.run(
      createdClients[0].clientId,
      createdClients[0].userId,
      dt,
      w,
      Number((24.9 - (13 - d) * 0.08).toFixed(1)),
      Number((27.8 + (13 - d) * 0.04).toFixed(1)),
      Math.round(1760 + Math.sin(d * 1.3) * 140),
      Math.round(8800 + ((13 - d) % 4) * 950),
      Math.round(2500 + ((13 - d) % 3) * 350),
      7 + (d % 3),
      d === 0 ? 'Great morning session, hit water target early!' : ''
    );
  }

  for (let d = 6; d >= 0; d--) {
    const dt = isoDaysOffset(-d);
    insertProgress.run(
      createdClients[1].clientId,
      createdClients[1].userId,
      dt,
      Number((77.9 + (6 - d) * 0.1).toFixed(1)),
      14.5,
      36.4,
      2720 + (d % 3) * 80,
      8900 + d * 250,
      3600,
      8,
      ''
    );
    insertProgress.run(
      createdClients[2].clientId,
      createdClients[2].userId,
      dt,
      Number((68.6 - (6 - d) * 0.1).toFixed(1)),
      29.0,
      24.2,
      1680 + (d % 2) * 90,
      8400 + (6 - d) * 350,
      2700,
      7,
      ''
    );
    insertProgress.run(
      createdClients[3].clientId,
      createdClients[3].userId,
      dt,
      Number((87.1 - (6 - d) * 0.12).toFixed(1)),
      26.2,
      32.5,
      2020 + (d % 3) * 60,
      11500 + d * 200,
      3300,
      8,
      ''
    );
  }

  // 8. Owner Reviews
  const insertReview = db.prepare(`
    INSERT INTO owner_reviews (author_user_id, target_type, target_id, rating, title, comment, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertReview.run(
    ownerId,
    'coach',
    coach1Id,
    5,
    'Outstanding Q4 Client Retention',
    'Arjun maintained 96% client adherence and updated workout progressions consistently every week.',
    'Reviewed'
  );
  insertReview.run(
    ownerId,
    'coach',
    coach2Id,
    5,
    'Strong Transformation Results',
    'Priya’s metabolic conditioning clients show measurable fat loss and high assessment engagement.',
    'Actioned'
  );
  insertReview.run(
    ownerId,
    'client',
    createdClients[4].clientId,
    3,
    'Membership Renewal Follow-up',
    'Sana’s monthly pass expired 15 days ago. Reach out with a welcome-back quarterly offer.',
    'Open'
  );

  // 9. Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, title, message, type, is_read, link)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertNotif.run(ownerId, 'Assessment Submitted', 'Aisha Sharma submitted a new fitness assessment for review.', 'assessment', 0, 'assessments');
  insertNotif.run(ownerId, 'Client Assigned', 'Dev Patel was reassigned to Priya Nair.', 'assignment', 0, 'clients');
  insertNotif.run(ownerId, 'Coach Performance Milestone', 'Arjun Mehta reached 4.9★ average rating this month.', 'info', 1, 'coaches');

  insertNotif.run(Number(c1User.lastInsertRowid), 'New Assessment Submitted', 'Aisha Sharma submitted a new assessment.', 'assessment', 0, 'assessments');
  insertNotif.run(Number(c1User.lastInsertRowid), 'Progress Updated', 'Kabir Malhotra logged today’s calories and weight.', 'progress', 0, 'progress');

  insertNotif.run(Number(c2User.lastInsertRowid), 'New Client Assigned', 'Dev Patel has been assigned to your coaching roster.', 'assignment', 0, 'clients');

  insertNotif.run(createdClients[0].userId, 'Workout Plan Updated', 'Arjun Mehta updated your Upper Body Power & Core routine.', 'workout', 0, 'workout');
  insertNotif.run(createdClients[0].userId, 'Diet Plan Updated', 'Your Lean Recomposition Plan macros are live.', 'diet', 0, 'diet');

  // 10. Activity Logs
  const insertLog = db.prepare(`
    INSERT INTO activity_logs (actor_user_id, actor_role, action, entity_type, entity_id, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now', ?))
  `);
  insertLog.run(ownerId, 'HEAD_COACH', 'SYSTEM_INITIALIZED', 'system', null, 'FitTrack database seeded with demo roster', '-10 days');
  insertLog.run(ownerId, 'HEAD_COACH', 'COACH_CREATED', 'coach', coach1Id, 'Created coach account: Arjun Mehta', '-9 days');
  insertLog.run(ownerId, 'HEAD_COACH', 'COACH_CREATED', 'coach', coach2Id, 'Created coach account: Priya Nair', '-9 days');
  insertLog.run(ownerId, 'HEAD_COACH', 'CLIENT_CREATED', 'client', createdClients[0].clientId, 'Registered client: Aisha Sharma', '-7 days');
  insertLog.run(ownerId, 'HEAD_COACH', 'CLIENT_ASSIGNED', 'assignment', createdClients[0].clientId, 'Assigned Aisha Sharma → Arjun Mehta', '-7 days');
  insertLog.run(Number(c1User.lastInsertRowid), 'COACH', 'WORKOUT_CREATED', 'workout', w1, 'Created Upper Body Power & Core for Aisha Sharma', '-3 days');
  insertLog.run(Number(c2User.lastInsertRowid), 'COACH', 'DIET_UPDATED', 'diet', 3, 'Updated Balanced Fat Loss Plan for Meera Krishnan', '-2 days');
  insertLog.run(createdClients[0].userId, 'CLIENT', 'ASSESSMENT_SUBMITTED', 'assessment', 2, 'Aisha Sharma submitted a new fitness assessment', '-1 hours');

  return true;
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const reset = process.argv.includes('--reset');
  const ran = seedDatabase({ reset });
  console.log(ran ? 'Database seeded successfully.' : 'Database already seeded (use --reset to reseed).');
}
