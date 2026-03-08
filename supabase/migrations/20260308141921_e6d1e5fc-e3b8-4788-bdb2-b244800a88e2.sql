
-- Add default for created_at on profiles if missing
ALTER TABLE public.profiles ALTER COLUMN created_at SET DEFAULT now();

-- Make full_name have a default so trigger can create it
ALTER TABLE public.profiles ALTER COLUMN full_name SET DEFAULT '';

-- RLS policies for profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (id = auth.uid());

CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

CREATE POLICY "Users can insert own profile"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (id = auth.uid());

-- RLS for chat_message
ALTER TABLE public.chat_message ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own messages"
ON public.chat_message FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can insert own messages"
ON public.chat_message FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- RLS for workout_plans
ALTER TABLE public.workout_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own plans"
ON public.workout_plans FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can insert own plans"
ON public.workout_plans FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- RLS for workouts_logs
ALTER TABLE public.workouts_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own logs"
ON public.workouts_logs FOR SELECT
TO authenticated
USING (use_id = auth.uid());

CREATE POLICY "Users can insert own logs"
ON public.workouts_logs FOR INSERT
TO authenticated
WITH CHECK (use_id = auth.uid());

-- Trainer can view all profiles
CREATE POLICY "Trainers can view all profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'trainer'
  )
);

-- Trainer can view all workout plans
CREATE POLICY "Trainers can view all plans"
ON public.workout_plans FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'trainer'
  )
);

-- Trainer can view all workout logs
CREATE POLICY "Trainers can view all logs"
ON public.workouts_logs FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'trainer'
  )
);

-- Trainer can manage workout plans for any user
CREATE POLICY "Trainers can insert plans"
ON public.workout_plans FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'trainer'
  )
);

CREATE POLICY "Trainers can update plans"
ON public.workout_plans FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'trainer'
  )
);
