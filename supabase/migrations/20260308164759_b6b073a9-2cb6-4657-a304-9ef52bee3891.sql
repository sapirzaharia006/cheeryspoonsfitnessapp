-- Temporarily disable the trigger to update role
ALTER TABLE profiles DISABLE TRIGGER ALL;
UPDATE profiles SET role = 'trainer' WHERE id = 'd2847f34-2182-4443-8812-972780af6383';
ALTER TABLE profiles ENABLE TRIGGER ALL;