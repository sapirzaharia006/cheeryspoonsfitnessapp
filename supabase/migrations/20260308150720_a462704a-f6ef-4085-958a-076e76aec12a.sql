
-- Drop all RESTRICTIVE policies and recreate as PERMISSIVE

-- === profiles ===
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Trainers can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile safely" ON public.profiles;

CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "Trainers can view all profiles" ON public.profiles FOR SELECT USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'trainer'));
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (id = auth.uid());
CREATE POLICY "Users can update own profile safely" ON public.profiles FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- === workout_plans ===
DROP POLICY IF EXISTS "Users can view own plans" ON public.workout_plans;
DROP POLICY IF EXISTS "Trainers can view all plans" ON public.workout_plans;
DROP POLICY IF EXISTS "Users can insert own plans" ON public.workout_plans;
DROP POLICY IF EXISTS "Trainers can insert plans" ON public.workout_plans;
DROP POLICY IF EXISTS "Trainers can update plans" ON public.workout_plans;

CREATE POLICY "Users can view own plans" ON public.workout_plans FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Trainers can view all plans" ON public.workout_plans FOR SELECT USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'trainer'));
CREATE POLICY "Users can insert own plans" ON public.workout_plans FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Trainers can insert plans" ON public.workout_plans FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'trainer'));
CREATE POLICY "Trainers can update plans" ON public.workout_plans FOR UPDATE USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'trainer'));

-- === workouts_logs ===
DROP POLICY IF EXISTS "Users can view own logs" ON public.workouts_logs;
DROP POLICY IF EXISTS "Trainers can view all logs" ON public.workouts_logs;
DROP POLICY IF EXISTS "Users can insert own logs" ON public.workouts_logs;

CREATE POLICY "Users can view own logs" ON public.workouts_logs FOR SELECT USING (use_id = auth.uid());
CREATE POLICY "Trainers can view all logs" ON public.workouts_logs FOR SELECT USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'trainer'));
CREATE POLICY "Users can insert own logs" ON public.workouts_logs FOR INSERT WITH CHECK (use_id = auth.uid());

-- === chat_message ===
DROP POLICY IF EXISTS "Users can view own messages" ON public.chat_message;
DROP POLICY IF EXISTS "Users can insert own messages" ON public.chat_message;

CREATE POLICY "Users can view own messages" ON public.chat_message FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users can insert own messages" ON public.chat_message FOR INSERT WITH CHECK (user_id = auth.uid());
