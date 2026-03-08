
-- Create a SECURITY DEFINER function to check role without triggering RLS
CREATE OR REPLACE FUNCTION public.is_trainer(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _user_id AND role = 'trainer'
  )
$$;

-- Fix profiles policies
DROP POLICY IF EXISTS "Trainers can view all profiles" ON public.profiles;
CREATE POLICY "Trainers can view all profiles" ON public.profiles
  FOR SELECT USING (public.is_trainer(auth.uid()));

-- Fix workout_plans policies
DROP POLICY IF EXISTS "Trainers can view all plans" ON public.workout_plans;
CREATE POLICY "Trainers can view all plans" ON public.workout_plans
  FOR SELECT USING (public.is_trainer(auth.uid()));

DROP POLICY IF EXISTS "Trainers can insert plans" ON public.workout_plans;
CREATE POLICY "Trainers can insert plans" ON public.workout_plans
  FOR INSERT WITH CHECK (public.is_trainer(auth.uid()));

DROP POLICY IF EXISTS "Trainers can update plans" ON public.workout_plans;
CREATE POLICY "Trainers can update plans" ON public.workout_plans
  FOR UPDATE USING (public.is_trainer(auth.uid()));

-- Fix workouts_logs policies
DROP POLICY IF EXISTS "Trainers can view all logs" ON public.workouts_logs;
CREATE POLICY "Trainers can view all logs" ON public.workouts_logs
  FOR SELECT USING (public.is_trainer(auth.uid()));
