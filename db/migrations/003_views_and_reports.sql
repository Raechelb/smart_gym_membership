-- 003_views_and_reports.sql
-- Views for operational screens and reporting queries.

BEGIN;

CREATE SCHEMA IF NOT EXISTS gym;

-- ---------- Operational convenience views ----------

CREATE OR REPLACE VIEW gym.v_member_current_membership AS
SELECT
  m.member_id,
  m.full_name,
  m.email,
  m.phone,
  mm.membership_id,
  mm.status AS membership_status,
  mm.start_date,
  mm.end_date,
  p.plan_id,
  p.name AS plan_name,
  p.duration_days,
  p.price_cents,
  (mm.end_date - gym.current_date_utc()) AS days_remaining
FROM gym.member m
LEFT JOIN LATERAL (
  SELECT mm1.*
  FROM gym.member_membership mm1
  WHERE mm1.member_id = m.member_id
  ORDER BY mm1.start_date DESC, mm1.membership_id DESC
  LIMIT 1
) mm ON true
LEFT JOIN gym.membership_plan p ON p.plan_id = mm.plan_id;

CREATE OR REPLACE VIEW gym.v_member_current_trainer AS
SELECT
  m.member_id,
  m.full_name,
  ta.trainer_id,
  t.full_name AS trainer_name,
  ta.assigned_from
FROM gym.member m
LEFT JOIN gym.trainer_assignment ta
  ON ta.member_id = m.member_id AND ta.assigned_to IS NULL
LEFT JOIN gym.trainer t
  ON t.trainer_id = ta.trainer_id;

-- ---------- Reports ----------

-- Active members = member is active AND has an active membership whose end_date is not past.
CREATE OR REPLACE VIEW gym.v_active_members AS
SELECT
  m.member_id,
  m.full_name,
  m.email,
  m.phone,
  mm.membership_id,
  mm.start_date,
  mm.end_date,
  p.name AS plan_name,
  (mm.end_date - gym.current_date_utc()) AS days_remaining
FROM gym.member m
JOIN gym.member_membership mm
  ON mm.member_id = m.member_id
JOIN gym.membership_plan p
  ON p.plan_id = mm.plan_id
WHERE m.is_active = true
  AND mm.status = 'active'
  AND mm.end_date >= gym.current_date_utc();

-- Trainer schedule for upcoming sessions (next 14 days).
CREATE OR REPLACE VIEW gym.v_trainer_schedule_next_14_days AS
SELECT
  t.trainer_id,
  t.full_name AS trainer_name,
  ws.workout_session_id,
  ws.starts_at,
  ws.ends_at,
  ws.status,
  ws.location,
  m.member_id,
  m.full_name AS member_name,
  wp.title AS workout_plan_title
FROM gym.trainer t
JOIN gym.workout_session ws
  ON ws.trainer_id = t.trainer_id
JOIN gym.member m
  ON m.member_id = ws.member_id
LEFT JOIN gym.workout_plan wp
  ON wp.workout_plan_id = ws.workout_plan_id
WHERE ws.starts_at >= now()
  AND ws.starts_at < (now() + interval '14 days')
  AND ws.status = 'scheduled'
ORDER BY t.trainer_id, ws.starts_at;

-- Revenue: successful payments by day.
CREATE OR REPLACE VIEW gym.v_revenue_daily AS
SELECT
  (p.paid_at AT TIME ZONE 'utc')::date AS day_utc,
  count(*) AS payments_count,
  sum(p.amount_cents) AS revenue_cents
FROM gym.payment p
WHERE p.status = 'succeeded'
GROUP BY 1
ORDER BY 1 DESC;

-- Revenue: successful payments by month.
CREATE OR REPLACE VIEW gym.v_revenue_monthly AS
SELECT
  date_trunc('month', p.paid_at AT TIME ZONE 'utc')::date AS month_utc,
  count(*) AS payments_count,
  sum(p.amount_cents) AS revenue_cents
FROM gym.payment p
WHERE p.status = 'succeeded'
GROUP BY 1
ORDER BY 1 DESC;

COMMIT;

