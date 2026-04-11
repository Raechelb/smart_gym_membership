-- examples.sql
-- Demonstrate key reports and views.

-- Active members
SELECT * FROM gym.v_active_members ORDER BY days_remaining ASC, member_id;

-- Next 14 days trainer schedules
SELECT * FROM gym.v_trainer_schedule_next_14_days;

-- Revenue summaries
SELECT * FROM gym.v_revenue_daily;
SELECT * FROM gym.v_revenue_monthly;

-- Alerts (open)
SELECT * FROM gym.alert WHERE resolved_at IS NULL ORDER BY created_at DESC;

-- Trainer-restricted example:
-- In application sessions for trainers, set:
--   SELECT set_config('gym.trainer_id', '1', true);
-- Then:
--   SELECT * FROM gym.v_trainer_my_members;
--   SELECT * FROM gym.v_trainer_my_sessions;

