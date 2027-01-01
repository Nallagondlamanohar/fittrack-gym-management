# FitTrack — Complete Gym Management System

A full-stack, dark-themed, responsive Gym Management & Fitness Tracking platform featuring three independent role workspaces (**Head Coach / Owner**, **Coach**, and **Client**), a centralized relational SQLite database (with production **Supabase PostgreSQL + RLS** schema included), strict backend-enforced RBAC, and real-time **Server-Sent Events (SSE)** data synchronization.

## Features

- **3 Independent Role Portals with Backend-Verified RBAC**
  - Head Coach / Owner (`owner@fittrack.com` / `Admin@123`)
  - Coach (`arjun@fittrack.com` / `Coach@123`, `priya@fittrack.com` / `Coach@123`)
  - Client (`aisha@fittrack.com` / `Client@123`, `kabir@fittrack.com` / `Client@123`, `meera@fittrack.com` / `Client@123`)
- **Centralized Relational Database (13+ tables)**: `roles`, `users`, `coaches`, `clients`, `memberships`, `client_assignments`, `workout_plans`, `workout_exercises`, `diet_plans`, `assessments`, `progress_records`, `notifications`, `activity_logs`, `owner_reviews`, `sessions`, `password_resets`, `gym_settings`.
- **Client Assignment Workflow & Full History**: Head Coach creates client → saves to DB → assigns/reassigns to Coach → immediately appears in Coach dashboard → Coach builds Workout & Diet Plans → live-synced to Client dashboard.
- **Strict Security**: Password hashing via `crypto.scrypt` with timing-safe checks, session token revocation on deactivate/reset, role mismatch rejection on login, and strict server-side ownership checks on every endpoint.
- **Real-Time Sync**: Live SSE stream (`/api/events`) updates dashboards and notifications across open browser tabs automatically.
- **Supabase Production Schema**: Ready-to-apply PostgreSQL schema with strict Row Level Security policies in [`supabase/schema.sql`](./supabase/schema.sql).

## Running Locally

```bash
npm install
npm run build
npm start
```

Open **http://localhost:4000** (or run `npm run dev` for Vite HMR on `http://localhost:5173` proxying to `:4000`).

To reset and reseed demo data:
```bash
npm run seed
```
