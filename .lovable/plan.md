

# Studio Itay - Hebrew Fitness App

## Overview
A mobile-responsive, RTL Hebrew fitness management app with dark mode and neon green accents. Connects to existing Supabase tables.

## Design System
- **Dark theme** with deep backgrounds (#0a0a0a / #1a1a1a), neon green accents (#39FF14), white text
- **RTL layout** throughout, Hebrew UI, modern clean typography
- **Mobile-first** responsive design

## Pages & Features

### 1. Authentication (התחברות)
- Hebrew login/signup forms with email & password
- Redirect to onboarding for new users, dashboard for returning users

### 2. Client Onboarding (אונבורדינג לקוח)
- Multi-step Hebrew form (3-4 steps):
  - **Step 1**: Personal details (name, age, weight, height)
  - **Step 2**: Fitness goals (בניית שריר, ירידה במשקל, etc.)
  - **Step 3**: Current fitness level (מתחיל / בינוני / מתקדם)
  - **Step 4**: Injuries or limitations
- Progress bar with neon green fill
- Saves to `profiles` table

### 3. Workout Dashboard (לוח אימונים) - Client View
- Weekly calendar view showing workout plan from `workout_plans` JSONB
- Each day shows exercises, sets, reps in Hebrew
- Tap an exercise to log completion: actual weight, reps performed
- Logs saved to `workout_logs`
- Visual progress indicators (completed vs remaining)

### 4. Trainer Dashboard (דשבורד מאמן) - For Yossi
- Client list with search/filter
- Traffic light status per client:
  - 🟢 Green: completed recent workouts
  - 🟡 Yellow: partially active
  - 🔴 Red: inactive/missed workouts
- Click client to view their plan, logs, and profile
- Ability to view/manage workout plans

### 5. AI Coach Chat (צ'אט מאמן AI)
- Hebrew chat interface with streaming responses
- AI receives client's profile, current workout plan, and recent logs as context
- Personalized Hebrew fitness advice
- Chat history saved to `chat_messages`
- Powered by Lovable AI (Gemini) via edge function

### 6. Navigation
- Bottom tab bar on mobile (אימונים, צ'אט, פרופיל)
- Trainer gets additional tab for their dashboard
- Role-based routing (client vs trainer)

## Backend
- Connect to existing Supabase project with `profiles`, `workout_plans`, `workout_logs`, `chat_messages` tables
- Edge function for AI chat with personalized context
- User roles table for trainer vs client distinction
- RLS policies for data security

