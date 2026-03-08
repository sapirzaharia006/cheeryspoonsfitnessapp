CREATE POLICY "Users can update own plans"
ON public.workout_plans
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());