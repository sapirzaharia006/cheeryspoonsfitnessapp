
-- Drop the existing update policy that allows role escalation
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

-- Create a security definer function to set role (only during signup, or by admin)
CREATE OR REPLACE FUNCTION public.set_user_role(_user_id uuid, _role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only allow setting role if the user has no role yet (signup) or caller is a trainer
  IF EXISTS (SELECT 1 FROM profiles WHERE id = _user_id AND role IS NOT NULL AND role != '') THEN
    -- Only trainers can change existing roles
    IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'trainer') THEN
      RAISE EXCEPTION 'Only trainers can modify roles';
    END IF;
  END IF;
  
  UPDATE profiles SET role = _role WHERE id = _user_id;
END;
$$;

-- New update policy: users can update own profile but NOT the role column
CREATE POLICY "Users can update own profile safely"
ON public.profiles FOR UPDATE
TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- Create a trigger to prevent role changes via direct UPDATE
CREATE OR REPLACE FUNCTION public.prevent_role_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- If role is being changed and user is not a trainer
  IF OLD.role IS DISTINCT FROM NEW.role THEN
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'trainer') THEN
      NEW.role := OLD.role; -- Revert role change
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER prevent_role_self_escalation
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_role_change();
