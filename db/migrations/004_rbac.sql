-- 004_rbac.sql
-- Role-based access control (RBAC) for admin, staff, and trainer roles.
--
-- Notes:
-- - Admins and staff get table access appropriate for operations.
-- - Trainers are restricted to trainer-safe views that filter by `gym.trainer_id` session setting.
--   The application/API should set it after login:
--     SELECT set_config('gym.trainer_id', '<trainer_id>', true);

BEGIN;

CREATE SCHEMA IF NOT EXISTS gym;

-- ---------- Session-context helper ----------

CREATE OR REPLACE FUNCTION gym.current_trainer_id()
RETURNS bigint
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('gym.trainer_id', true), '')::bigint;
$$;

-- ---------- Trainer-safe views ----------

CREATE OR REPLACE VIEW gym.v_trainer_my_members AS
SELECT
  m.member_id,
  m.full_name,
  m.email,
  m.phone,
  mm.membership_status,
  mm.start_date,
  mm.end_date,
  mm.plan_name,
  mm.days_remaining
FROM gym.trainer_assignment ta
JOIN gym.member m
  ON m.member_id = ta.member_id
JOIN gym.v_member_current_membership mm
  ON mm.member_id = m.member_id
WHERE ta.assigned_to IS NULL
  AND ta.trainer_id = gym.current_trainer_id();

CREATE OR REPLACE VIEW gym.v_trainer_my_sessions AS
SELECT
  ws.workout_session_id,
  ws.starts_at,
  ws.ends_at,
  ws.status,
  ws.location,
  ws.notes,
  m.member_id,
  m.full_name AS member_name,
  wp.title AS workout_plan_title
FROM gym.workout_session ws
JOIN gym.member m ON m.member_id = ws.member_id
LEFT JOIN gym.workout_plan wp ON wp.workout_plan_id = ws.workout_plan_id
WHERE ws.trainer_id = gym.current_trainer_id()
ORDER BY ws.starts_at DESC;

-- ---------- Roles ----------

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gym_admin') THEN
    CREATE ROLE gym_admin NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gym_staff') THEN
    CREATE ROLE gym_staff NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gym_trainer') THEN
    CREATE ROLE gym_trainer NOINHERIT;
  END IF;
END $$;

-- ---------- Privileges ----------

-- Default: lock down public.
REVOKE ALL ON SCHEMA gym FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA gym FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA gym FROM PUBLIC;

-- Schema usage
GRANT USAGE ON SCHEMA gym TO gym_admin, gym_staff, gym_trainer;

-- Admin: full control in schema
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA gym TO gym_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA gym TO gym_admin;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA gym TO gym_admin;

-- Staff: typical front-desk operations
GRANT SELECT, INSERT, UPDATE ON
  gym.member,
  gym.member_membership,
  gym.payment,
  gym.trainer_assignment,
  gym.workout_plan,
  gym.workout_session,
  gym.alert
TO gym_staff;

GRANT SELECT ON
  gym.trainer,
  gym.membership_plan,
  gym.v_member_current_membership,
  gym.v_member_current_trainer,
  gym.v_active_members,
  gym.v_trainer_schedule_next_14_days,
  gym.v_revenue_daily,
  gym.v_revenue_monthly
TO gym_staff;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA gym TO gym_staff;

-- Allow staff to call controlled procedures
GRANT EXECUTE ON FUNCTION gym.create_membership(bigint,bigint,date,bigint) TO gym_staff;
GRANT EXECUTE ON FUNCTION gym.assign_trainer(bigint,bigint,date,bigint) TO gym_staff;
GRANT EXECUTE ON FUNCTION gym.refresh_membership_statuses(date) TO gym_staff;
GRANT EXECUTE ON FUNCTION gym.generate_membership_alerts(date,integer) TO gym_staff;

-- Trainer: read-only to their own subset via views
GRANT SELECT ON
  gym.v_trainer_my_members,
  gym.v_trainer_my_sessions
TO gym_trainer;

-- Trainers can update session notes/status for sessions they conduct.
-- Implemented via a SECURITY DEFINER function to avoid direct table UPDATE grants.
CREATE OR REPLACE FUNCTION gym.trainer_update_session(
  p_workout_session_id bigint,
  p_status text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = gym, public
AS $$
DECLARE
  v_trainer_id bigint := gym.current_trainer_id();
BEGIN
  IF v_trainer_id IS NULL THEN
    RAISE EXCEPTION 'gym.trainer_id is not set in session';
  END IF;

  UPDATE gym.workout_session
  SET
    status = COALESCE(p_status, status),
    notes  = COALESCE(p_notes, notes)
  WHERE workout_session_id = p_workout_session_id
    AND trainer_id = v_trainer_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session not found or not owned by current trainer';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION gym.trainer_update_session(bigint,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION gym.trainer_update_session(bigint,text,text) TO gym_trainer;

COMMIT;

