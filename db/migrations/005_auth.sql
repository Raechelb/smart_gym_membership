-- 005_auth.sql
-- Add password authentication to members and staff users

BEGIN;

-- Add password_hash columns if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'gym' AND table_name = 'member' AND column_name = 'password_hash'
  ) THEN
    ALTER TABLE gym.member ADD COLUMN password_hash text;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'gym' AND table_name = 'staff_user' AND column_name = 'password_hash'
  ) THEN
    ALTER TABLE gym.staff_user ADD COLUMN password_hash text;
  END IF;
END $$;

COMMIT;
