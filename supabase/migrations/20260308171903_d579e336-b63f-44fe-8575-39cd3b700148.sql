
-- Add plan_data column to workout_templates
ALTER TABLE public.workout_templates ADD COLUMN IF NOT EXISTS plan_data jsonb DEFAULT NULL;
ALTER TABLE public.workout_templates ADD COLUMN IF NOT EXISTS name text DEFAULT '';

-- Enable RLS
ALTER TABLE public.workout_templates ENABLE ROW LEVEL SECURITY;

-- Trainers can do everything with templates
CREATE POLICY "Trainers can view all templates" ON public.workout_templates FOR SELECT TO authenticated USING (public.is_trainer(auth.uid()));
CREATE POLICY "Trainers can insert templates" ON public.workout_templates FOR INSERT TO authenticated WITH CHECK (public.is_trainer(auth.uid()));
CREATE POLICY "Trainers can update templates" ON public.workout_templates FOR UPDATE TO authenticated USING (public.is_trainer(auth.uid()));
CREATE POLICY "Trainers can delete templates" ON public.workout_templates FOR DELETE TO authenticated USING (public.is_trainer(auth.uid()));
