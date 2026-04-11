-- seed.sql
-- Minimal demo dataset for the gym system.

BEGIN;

INSERT INTO gym.membership_plan(name, duration_days, price_cents)
VALUES
  ('Monthly', 30, 300000),
  ('Quarterly', 90, 800000),
  ('Annual', 365, 2500000)
ON CONFLICT (name) DO NOTHING;

INSERT INTO gym.trainer(full_name, email, phone, specialty)
VALUES
  ('Aisha Khan', 'aisha.trainer@example.com', '555-0101', 'Strength'),
  ('Miguel Santos', 'miguel.trainer@example.com', '555-0102', 'Cardio')
ON CONFLICT (email) DO NOTHING;

INSERT INTO gym.member(full_name, email, phone, date_of_birth)
VALUES
  ('Raechel Demo', 'raechel.member@example.com', '555-1000', '2000-01-01'),
  ('Jordan Lee', 'jordan.member@example.com', '555-1001', '1998-05-12'),
  ('Sam Patel', 'sam.member@example.com', '555-1002', '1995-09-20')
ON CONFLICT (email) DO NOTHING;

-- Staff users (for demo auditing)
INSERT INTO gym.staff_user(username, display_name, role_key, trainer_id)
VALUES
  ('admin1', 'Admin User', 'admin', NULL),
  ('staff1', 'Front Desk', 'staff', NULL),
  ('trainer1', 'Aisha Login', 'trainer', (SELECT trainer_id FROM gym.trainer WHERE email='aisha.trainer@example.com')),
  ('trainer2', 'Miguel Login', 'trainer', (SELECT trainer_id FROM gym.trainer WHERE email='miguel.trainer@example.com'))
ON CONFLICT (username) DO NOTHING;

-- Create memberships using stored procedure
SELECT gym.create_membership(
  (SELECT member_id FROM gym.member WHERE email='raechel.member@example.com'),
  (SELECT plan_id FROM gym.membership_plan WHERE name='Monthly'),
  gym.current_date_utc(),
  (SELECT staff_user_id FROM gym.staff_user WHERE username='staff1')
);

SELECT gym.create_membership(
  (SELECT member_id FROM gym.member WHERE email='jordan.member@example.com'),
  (SELECT plan_id FROM gym.membership_plan WHERE name='Quarterly'),
  gym.current_date_utc() - 10,
  (SELECT staff_user_id FROM gym.staff_user WHERE username='staff1')
);

SELECT gym.create_membership(
  (SELECT member_id FROM gym.member WHERE email='sam.member@example.com'),
  (SELECT plan_id FROM gym.membership_plan WHERE name='Annual'),
  gym.current_date_utc() - 40,
  (SELECT staff_user_id FROM gym.staff_user WHERE username='staff1')
);

-- Record payments
INSERT INTO gym.payment(membership_id, amount_cents, method, reference_code, status, created_by)
SELECT mm.membership_id, p.price_cents, 'card', 'DEMO-PAID-1', 'succeeded',
       (SELECT staff_user_id FROM gym.staff_user WHERE username='staff1')
FROM gym.member_membership mm
JOIN gym.membership_plan p ON p.plan_id = mm.plan_id
WHERE mm.member_id = (SELECT member_id FROM gym.member WHERE email='raechel.member@example.com')
  AND mm.status='active'
LIMIT 1;

-- A failed payment to demonstrate alerts
INSERT INTO gym.payment(membership_id, amount_cents, method, reference_code, status, created_by)
SELECT mm.membership_id, 100000, 'transfer', 'DEMO-FAIL-1', 'failed',
       (SELECT staff_user_id FROM gym.staff_user WHERE username='staff1')
FROM gym.member_membership mm
WHERE mm.member_id = (SELECT member_id FROM gym.member WHERE email='jordan.member@example.com')
  AND mm.status='active'
LIMIT 1;

-- Trainer assignments
SELECT gym.assign_trainer(
  (SELECT member_id FROM gym.member WHERE email='raechel.member@example.com'),
  (SELECT trainer_id FROM gym.trainer WHERE email='aisha.trainer@example.com'),
  gym.current_date_utc(),
  (SELECT staff_user_id FROM gym.staff_user WHERE username='staff1')
);

SELECT gym.assign_trainer(
  (SELECT member_id FROM gym.member WHERE email='jordan.member@example.com'),
  (SELECT trainer_id FROM gym.trainer WHERE email='miguel.trainer@example.com'),
  gym.current_date_utc(),
  (SELECT staff_user_id FROM gym.staff_user WHERE username='staff1')
);

-- Workout plans
INSERT INTO gym.workout_plan(member_id, title, goal, created_by_trainer)
VALUES
  ((SELECT member_id FROM gym.member WHERE email='raechel.member@example.com'), 'Beginner Strength', 'Full body 3x/week',
   (SELECT trainer_id FROM gym.trainer WHERE email='aisha.trainer@example.com')),
  ((SELECT member_id FROM gym.member WHERE email='jordan.member@example.com'), 'Cardio Builder', 'Improve endurance',
   (SELECT trainer_id FROM gym.trainer WHERE email='miguel.trainer@example.com'));

-- Scheduled sessions (one per trainer)
INSERT INTO gym.workout_session(member_id, trainer_id, workout_plan_id, starts_at, ends_at, location, status, notes)
VALUES
  (
    (SELECT member_id FROM gym.member WHERE email='raechel.member@example.com'),
    (SELECT trainer_id FROM gym.trainer WHERE email='aisha.trainer@example.com'),
    (SELECT workout_plan_id FROM gym.workout_plan WHERE title='Beginner Strength' LIMIT 1),
    now() + interval '1 day',
    now() + interval '1 day' + interval '60 minutes',
    'Studio A',
    'scheduled',
    NULL
  ),
  (
    (SELECT member_id FROM gym.member WHERE email='jordan.member@example.com'),
    (SELECT trainer_id FROM gym.trainer WHERE email='miguel.trainer@example.com'),
    (SELECT workout_plan_id FROM gym.workout_plan WHERE title='Cardio Builder' LIMIT 1),
    now() + interval '2 days',
    now() + interval '2 days' + interval '45 minutes',
    'Studio B',
    'scheduled',
    NULL
  );

-- Generate alerts (expiring soon / expired)
SELECT gym.refresh_membership_statuses();
SELECT gym.generate_membership_alerts();

COMMIT;

