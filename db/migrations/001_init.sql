-- 001_init.sql
-- Core normalized schema + constraints for Smart Gym DBMS

BEGIN;

CREATE SCHEMA IF NOT EXISTS gym;

-- Helpful extension for case-insensitive email uniqueness
CREATE EXTENSION IF NOT EXISTS citext;

-- ---------- Reference tables ----------

CREATE TABLE IF NOT EXISTS gym.membership_plan (
  plan_id            bigserial PRIMARY KEY,
  name               text NOT NULL UNIQUE,
  duration_days      integer NOT NULL CHECK (duration_days > 0),
  price_cents        integer NOT NULL CHECK (price_cents >= 0),
  is_active          boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now()
);

-- ---------- People ----------

CREATE TABLE IF NOT EXISTS gym.member (
  member_id          bigserial PRIMARY KEY,
  full_name          text NOT NULL CHECK (length(trim(full_name)) > 0),
  email              citext UNIQUE,
  phone              text,
  date_of_birth      date,
  emergency_contact  text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  is_active          boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS gym.trainer (
  trainer_id         bigserial PRIMARY KEY,
  full_name          text NOT NULL CHECK (length(trim(full_name)) > 0),
  email              citext UNIQUE,
  phone              text,
  specialty          text,
  hired_at           date NOT NULL DEFAULT CURRENT_DATE,
  is_active          boolean NOT NULL DEFAULT true
);

-- Staff users are DB/application users (not gym members).
CREATE TABLE IF NOT EXISTS gym.staff_user (
  staff_user_id      bigserial PRIMARY KEY,
  username           text NOT NULL UNIQUE,
  display_name       text NOT NULL,
  role_key           text NOT NULL CHECK (role_key IN ('admin','staff','trainer')),
  trainer_id         bigint UNIQUE, -- if role_key='trainer', link to trainer row
  is_active          boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_staff_trainer
    FOREIGN KEY (trainer_id) REFERENCES gym.trainer(trainer_id)
    ON UPDATE CASCADE ON DELETE SET NULL
);

-- ---------- Membership lifecycle ----------

CREATE TABLE IF NOT EXISTS gym.member_membership (
  membership_id      bigserial PRIMARY KEY,
  member_id          bigint NOT NULL REFERENCES gym.member(member_id)
                     ON UPDATE CASCADE ON DELETE RESTRICT,
  plan_id            bigint NOT NULL REFERENCES gym.membership_plan(plan_id)
                     ON UPDATE CASCADE ON DELETE RESTRICT,
  start_date         date NOT NULL,
  end_date           date NOT NULL,
  status             text NOT NULL CHECK (status IN ('active','expired','cancelled')),
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_membership_dates CHECK (end_date >= start_date)
);

-- At most one active membership at a time per member (enforced via partial unique index).
CREATE UNIQUE INDEX IF NOT EXISTS ux_one_active_membership_per_member
  ON gym.member_membership(member_id)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS ix_membership_member_dates
  ON gym.member_membership(member_id, start_date DESC, end_date DESC);

-- Payments are recorded against a membership for traceability.
CREATE TABLE IF NOT EXISTS gym.payment (
  payment_id         bigserial PRIMARY KEY,
  membership_id      bigint NOT NULL REFERENCES gym.member_membership(membership_id)
                     ON UPDATE CASCADE ON DELETE RESTRICT,
  amount_cents       integer NOT NULL CHECK (amount_cents > 0),
  paid_at            timestamptz NOT NULL DEFAULT now(),
  method             text NOT NULL CHECK (method IN ('cash','card','transfer','upi','other')),
  reference_code     text,
  status             text NOT NULL CHECK (status IN ('succeeded','failed','refunded')),
  created_by         bigint REFERENCES gym.staff_user(staff_user_id)
                     ON UPDATE CASCADE ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS ix_payment_paid_at
  ON gym.payment(paid_at DESC);

CREATE INDEX IF NOT EXISTS ix_payment_membership
  ON gym.payment(membership_id, paid_at DESC);

-- ---------- Trainer assignment ----------

-- Keep history of trainer assignments to members.
CREATE TABLE IF NOT EXISTS gym.trainer_assignment (
  assignment_id      bigserial PRIMARY KEY,
  member_id          bigint NOT NULL REFERENCES gym.member(member_id)
                     ON UPDATE CASCADE ON DELETE RESTRICT,
  trainer_id         bigint NOT NULL REFERENCES gym.trainer(trainer_id)
                     ON UPDATE CASCADE ON DELETE RESTRICT,
  assigned_from      date NOT NULL DEFAULT CURRENT_DATE,
  assigned_to        date,
  assigned_by        bigint REFERENCES gym.staff_user(staff_user_id)
                     ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_assignment_dates CHECK (assigned_to IS NULL OR assigned_to >= assigned_from)
);

-- Only one "current" assignment at a time.
CREATE UNIQUE INDEX IF NOT EXISTS ux_one_current_assignment_per_member
  ON gym.trainer_assignment(member_id)
  WHERE assigned_to IS NULL;

CREATE INDEX IF NOT EXISTS ix_assignment_trainer_current
  ON gym.trainer_assignment(trainer_id)
  WHERE assigned_to IS NULL;

-- ---------- Workouts & schedules ----------

-- Workout plan header (owned by member, optionally authored by trainer).
CREATE TABLE IF NOT EXISTS gym.workout_plan (
  workout_plan_id    bigserial PRIMARY KEY,
  member_id          bigint NOT NULL REFERENCES gym.member(member_id)
                     ON UPDATE CASCADE ON DELETE RESTRICT,
  title              text NOT NULL,
  goal               text,
  created_by_trainer bigint REFERENCES gym.trainer(trainer_id)
                     ON UPDATE CASCADE ON DELETE SET NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  is_active          boolean NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS ix_workout_plan_member_active
  ON gym.workout_plan(member_id, is_active);

-- Individual scheduled workout sessions.
CREATE TABLE IF NOT EXISTS gym.workout_session (
  workout_session_id bigserial PRIMARY KEY,
  member_id          bigint NOT NULL REFERENCES gym.member(member_id)
                     ON UPDATE CASCADE ON DELETE RESTRICT,
  trainer_id         bigint REFERENCES gym.trainer(trainer_id)
                     ON UPDATE CASCADE ON DELETE SET NULL,
  workout_plan_id    bigint REFERENCES gym.workout_plan(workout_plan_id)
                     ON UPDATE CASCADE ON DELETE SET NULL,
  starts_at          timestamptz NOT NULL,
  ends_at            timestamptz NOT NULL,
  location           text,
  status             text NOT NULL CHECK (status IN ('scheduled','completed','cancelled','no_show')),
  notes              text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_session_time CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS ix_session_member_time
  ON gym.workout_session(member_id, starts_at DESC);

CREATE INDEX IF NOT EXISTS ix_session_trainer_time
  ON gym.workout_session(trainer_id, starts_at DESC);

-- Prevent trainer double-booking (simple overlap prevention via exclusion constraint).
-- Requires btree_gist extension for gist equality on bigint.
CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE c.conname = 'ex_trainer_no_overlap'
      AND n.nspname = 'gym'
      AND t.relname = 'workout_session'
  ) THEN
    ALTER TABLE gym.workout_session
      ADD CONSTRAINT ex_trainer_no_overlap
      EXCLUDE USING gist (
        trainer_id WITH =,
        tstzrange(starts_at, ends_at, '[)') WITH &&
      )
      WHERE (trainer_id IS NOT NULL AND status = 'scheduled');
  END IF;
END $$;

-- ---------- Alerts ----------

CREATE TABLE IF NOT EXISTS gym.alert (
  alert_id           bigserial PRIMARY KEY,
  member_id          bigint NOT NULL REFERENCES gym.member(member_id)
                     ON UPDATE CASCADE ON DELETE RESTRICT,
  alert_type         text NOT NULL CHECK (alert_type IN ('membership_expiring','membership_expired','payment_failed')),
  severity           text NOT NULL CHECK (severity IN ('info','warning','critical')),
  message            text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  resolved_at        timestamptz
);

CREATE INDEX IF NOT EXISTS ix_alert_member_open
  ON gym.alert(member_id, created_at DESC)
  WHERE resolved_at IS NULL;

COMMIT;

