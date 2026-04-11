-- 002_triggers_and_procs.sql
-- Triggers + stored procedures for membership validity, trainer assignment, and alerts.

BEGIN;

CREATE SCHEMA IF NOT EXISTS gym;

-- ---------- Utility helpers ----------

CREATE OR REPLACE FUNCTION gym.current_date_utc()
RETURNS date
LANGUAGE sql
STABLE
AS $$
  SELECT (now() AT TIME ZONE 'utc')::date;
$$;

-- ---------- Membership procedures ----------

-- Creates a membership row for a member based on plan duration.
-- Automatically expires any previously active membership (if any).
CREATE OR REPLACE FUNCTION gym.create_membership(
  p_member_id bigint,
  p_plan_id bigint,
  p_start_date date DEFAULT gym.current_date_utc(),
  p_created_by bigint DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
AS $$
DECLARE
  v_duration_days integer;
  v_end_date date;
  v_membership_id bigint;
BEGIN
  SELECT duration_days
    INTO v_duration_days
  FROM gym.membership_plan
  WHERE plan_id = p_plan_id
    AND is_active = true;

  IF v_duration_days IS NULL THEN
    RAISE EXCEPTION 'Invalid or inactive plan_id %', p_plan_id;
  END IF;

  v_end_date := p_start_date + (v_duration_days || ' days')::interval;
  v_end_date := (v_end_date - interval '1 day')::date; -- inclusive end date

  -- End any existing active membership (keeps history).
  UPDATE gym.member_membership
  SET status = 'expired'
  WHERE member_id = p_member_id
    AND status = 'active';

  INSERT INTO gym.member_membership(member_id, plan_id, start_date, end_date, status)
  VALUES (p_member_id, p_plan_id, p_start_date, v_end_date, 'active')
  RETURNING membership_id INTO v_membership_id;

  -- Optional initial payment can be recorded separately.
  RETURN v_membership_id;
END;
$$;

-- Refreshes statuses based on current date.
CREATE OR REPLACE FUNCTION gym.refresh_membership_statuses(p_as_of date DEFAULT gym.current_date_utc())
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE gym.member_membership
  SET status = 'expired'
  WHERE status = 'active'
    AND end_date < p_as_of;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- ---------- Alerts ----------

-- Create expiration alerts for memberships expiring soon and those expired.
CREATE OR REPLACE FUNCTION gym.generate_membership_alerts(
  p_as_of date DEFAULT gym.current_date_utc(),
  p_days_before integer DEFAULT 7
)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
  v_inserted integer := 0;
  v_rowcount integer := 0;
BEGIN
  -- Expiring soon
  WITH candidates AS (
    SELECT mm.member_id,
           mm.end_date,
           ('Membership expires on ' || mm.end_date::text) AS message
    FROM gym.member_membership mm
    WHERE mm.status = 'active'
      AND mm.end_date BETWEEN p_as_of AND (p_as_of + p_days_before)
  ), ins AS (
    INSERT INTO gym.alert(member_id, alert_type, severity, message)
    SELECT c.member_id, 'membership_expiring', 'warning', c.message
    FROM candidates c
    WHERE NOT EXISTS (
      SELECT 1
      FROM gym.alert a
      WHERE a.member_id = c.member_id
        AND a.alert_type = 'membership_expiring'
        AND a.resolved_at IS NULL
        AND a.created_at::date = p_as_of
    )
    RETURNING 1
  )
  SELECT count(*) INTO v_inserted FROM ins;

  -- Expired memberships (open critical alert once)
  INSERT INTO gym.alert(member_id, alert_type, severity, message)
  SELECT mm.member_id,
         'membership_expired',
         'critical',
         ('Membership expired on ' || mm.end_date::text)
  FROM gym.member_membership mm
  WHERE mm.status = 'expired'
    AND mm.end_date < p_as_of
    AND NOT EXISTS (
      SELECT 1
      FROM gym.alert a
      WHERE a.member_id = mm.member_id
        AND a.alert_type = 'membership_expired'
        AND a.resolved_at IS NULL
    );

  GET DIAGNOSTICS v_rowcount = ROW_COUNT;
  v_inserted := v_inserted + v_rowcount;
  RETURN v_inserted;
END;
$$;

-- ---------- Payment trigger ----------

CREATE OR REPLACE FUNCTION gym.tg_payment_postprocess()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- Payment failed alert
  IF NEW.status = 'failed' THEN
    INSERT INTO gym.alert(member_id, alert_type, severity, message)
    SELECT mm.member_id,
           'payment_failed',
           'warning',
           ('Payment failed for membership ' || NEW.membership_id::text)
    FROM gym.member_membership mm
    WHERE mm.membership_id = NEW.membership_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payment_postprocess ON gym.payment;
CREATE TRIGGER trg_payment_postprocess
AFTER INSERT ON gym.payment
FOR EACH ROW
EXECUTE FUNCTION gym.tg_payment_postprocess();

-- ---------- Trainer assignment procedures ----------

-- Assigns a trainer to a member, closing any prior open assignment.
CREATE OR REPLACE FUNCTION gym.assign_trainer(
  p_member_id bigint,
  p_trainer_id bigint,
  p_assigned_from date DEFAULT gym.current_date_utc(),
  p_assigned_by bigint DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
AS $$
DECLARE
  v_assignment_id bigint;
BEGIN
  -- Close existing current assignment, if different trainer.
  UPDATE gym.trainer_assignment
  SET assigned_to = p_assigned_from
  WHERE member_id = p_member_id
    AND assigned_to IS NULL
    AND trainer_id <> p_trainer_id;

  -- If same trainer already assigned, keep it.
  IF EXISTS (
    SELECT 1 FROM gym.trainer_assignment
    WHERE member_id = p_member_id AND assigned_to IS NULL AND trainer_id = p_trainer_id
  ) THEN
    SELECT assignment_id INTO v_assignment_id
    FROM gym.trainer_assignment
    WHERE member_id = p_member_id AND assigned_to IS NULL AND trainer_id = p_trainer_id;
    RETURN v_assignment_id;
  END IF;

  INSERT INTO gym.trainer_assignment(member_id, trainer_id, assigned_from, assigned_by)
  VALUES (p_member_id, p_trainer_id, p_assigned_from, p_assigned_by)
  RETURNING assignment_id INTO v_assignment_id;

  RETURN v_assignment_id;
END;
$$;

COMMIT;

