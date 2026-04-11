import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import pg from 'pg';
import { z } from 'zod';
import bcrypt from 'bcrypt';

const { Pool } = pg;

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function db(queryText, params) {
  const client = await pool.connect();
  try {
    const res = await client.query(queryText, params);
    return res;
  } finally {
    client.release();
  }
}

app.get('/health', async (_req, res) => {
  try {
    const r = await db('select now() as now', []);
    res.json({ ok: true, db: 'up', now: r.rows[0].now });
  } catch (err) {
    // Keep API alive even if Postgres isn't running yet.
    res.status(200).json({
      ok: false,
      db: 'down',
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

// ---- Members ----

app.get('/members/active', async (_req, res) => {
  const r = await db('select * from gym.v_active_members order by days_remaining asc, member_id', []);
  res.json(r.rows);
});

app.post('/members', async (req, res) => {
  const schema = z.object({
    full_name: z.string().min(1),
    email: z.string().email().optional(),
    phone: z.string().optional(),
    date_of_birth: z.string().optional(), // YYYY-MM-DD
  });
  const body = schema.parse(req.body);

  const r = await db(
    `insert into gym.member(full_name, email, phone, date_of_birth)
     values ($1,$2,$3,$4)
     returning member_id`,
    [body.full_name, body.email ?? null, body.phone ?? null, body.date_of_birth ?? null]
  );
  res.status(201).json({ member_id: r.rows[0].member_id });
});

// ---- Memberships ----

app.post('/members/:memberId/memberships', async (req, res) => {
  const memberId = BigInt(req.params.memberId);
  const schema = z.object({
    plan_id: z.number().int().positive(),
    start_date: z.string().optional(), // YYYY-MM-DD
  });
  const body = schema.parse(req.body);

  try {
    const startDate = body.start_date || new Date().toISOString().split('T')[0];
    
    // Get plan duration to calculate end date
    const planRes = await db('select duration_days from gym.membership_plan where plan_id = $1', [body.plan_id]);
    if (planRes.rows.length === 0) {
      return res.status(400).json({ success: false, error: 'Plan not found' });
    }
    
    const durationDays = planRes.rows[0].duration_days;
    const startDateObj = new Date(startDate);
    const endDateObj = new Date(startDateObj);
    endDateObj.setDate(endDateObj.getDate() + durationDays);
    const endDate = endDateObj.toISOString().split('T')[0];
    
    const r = await db(
      `insert into gym.member_membership(member_id, plan_id, start_date, end_date, status)
       values ($1, $2, $3, $4, 'active')
       returning membership_id, plan_id, start_date, end_date, status`,
      [memberId.toString(), body.plan_id, startDate, endDate]
    );
    res.status(201).json({ success: true, membership: r.rows[0] });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

// ---- Trainer assignment ----

app.post('/members/:memberId/assign-trainer', async (req, res) => {
  const memberId = BigInt(req.params.memberId);
  const schema = z.object({
    trainer_id: z.number().int().positive(),
    assigned_from: z.string().optional(),
  });
  const body = schema.parse(req.body);

  try {
    // First, close any existing active assignment
    await db(
      'update gym.trainer_assignment set assigned_to = CURRENT_DATE where member_id = $1 and assigned_to is null',
      [memberId.toString()]
    );
    
    // Then create new assignment
    const r = await db(
      `insert into gym.trainer_assignment(member_id, trainer_id, assigned_from, assigned_by)
       values ($1, $2, $3::date, $4)
       returning assignment_id, member_id, trainer_id, assigned_from`,
      [memberId.toString(), body.trainer_id, body.assigned_from ?? null, null]
    );
    res.status(201).json({ success: true, assignment: r.rows[0] });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

// ---- Authentication: Members ----

app.post('/auth/register/member', async (req, res) => {
  try {
    const schema = z.object({
      full_name: z.string().min(1),
      email: z.string().email(),
      phone: z.string().optional(),
      date_of_birth: z.string().optional(), // YYYY-MM-DD
      password: z.string().min(6),
    });
    const body = schema.parse(req.body);

    const hashedPassword = await bcrypt.hash(body.password, 10);

    const r = await db(
      `insert into gym.member(full_name, email, phone, date_of_birth, password_hash)
       values ($1,$2,$3,$4,$5)
       returning member_id, full_name, email`,
      [body.full_name, body.email, body.phone ?? null, body.date_of_birth ?? null, hashedPassword]
    );
    
    res.status(201).json({
      success: true,
      member: r.rows[0],
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

app.post('/auth/login/member', async (req, res) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    });
    const body = schema.parse(req.body);

    const r = await db('select member_id, full_name, email, password_hash from gym.member where email = $1 and is_active = true', [body.email]);
    
    if (r.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password',
      });
    }

    const member = r.rows[0];
    const isPasswordValid = await bcrypt.compare(body.password, member.password_hash);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password',
      });
    }

    res.json({
      success: true,
      member: {
        member_id: member.member_id,
        full_name: member.full_name,
        email: member.email,
      },
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

// ---- Authentication: Staff ----

app.post('/auth/register/staff', async (req, res) => {
  try {
    const schema = z.object({
      username: z.string().min(3),
      display_name: z.string().min(1),
      password: z.string().min(6),
      role_key: z.enum(['admin', 'staff', 'trainer']),
    });
    const body = schema.parse(req.body);

    const hashedPassword = await bcrypt.hash(body.password, 10);

    const r = await db(
      `insert into gym.staff_user(username, display_name, role_key, password_hash)
       values ($1,$2,$3,$4)
       returning staff_user_id, username, display_name, role_key`,
      [body.username, body.display_name, body.role_key, hashedPassword]
    );

    res.status(201).json({
      success: true,
      staff: r.rows[0],
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

app.post('/auth/login/staff', async (req, res) => {
  try {
    const schema = z.object({
      username: z.string(),
      password: z.string().min(1),
    });
    const body = schema.parse(req.body);

    const r = await db('select staff_user_id, username, display_name, role_key, password_hash from gym.staff_user where username = $1 and is_active = true', [body.username]);
    
    if (r.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: 'Invalid username or password',
      });
    }

    const staff = r.rows[0];
    const isPasswordValid = await bcrypt.compare(body.password, staff.password_hash);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        error: 'Invalid username or password',
      });
    }

    res.json({
      success: true,
      staff: {
        staff_user_id: staff.staff_user_id,
        username: staff.username,
        display_name: staff.display_name,
        role_key: staff.role_key,
      },
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

// ---- Trainers ----

app.get('/trainers', async (_req, res) => {
  try {
    const r = await db('select trainer_id, full_name, email, phone, specialty, hired_at, is_active from gym.trainer where is_active = true order by full_name', []);
    res.json(r.rows);
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

app.get('/trainers/:trainerId/assignments', async (req, res) => {
  try {
    const trainerId = req.params.trainerId;
    const r = await db(
      `select m.member_id, m.full_name, m.email, ta.assignment_id, ta.assigned_from, 
              (select count(*) from gym.workout_session where trainer_id = $1 and member_id = m.member_id and status = 'scheduled') as scheduled_sessions
       from gym.trainer_assignment ta
       join gym.member m on m.member_id = ta.member_id
       where ta.trainer_id = $1 and ta.assigned_to is null
       order by ta.assigned_from desc`,
      [trainerId]
    );
    res.json(r.rows);
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

app.get('/members/:memberId/current-trainer', async (req, res) => {
  try {
    const memberId = req.params.memberId;
    const r = await db(
      `select ta.trainer_id, t.full_name as trainer_name, t.specialty, ta.assigned_from
       from gym.trainer_assignment ta
       join gym.trainer t on t.trainer_id = ta.trainer_id
       where ta.member_id = $1 and ta.assigned_to is null`,
      [memberId]
    );
    
    if (r.rows.length === 0) {
      res.json(null);
    } else {
      res.json(r.rows[0]);
    }
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

// ---- Membership Plans ----

app.get('/plans', async (_req, res) => {
  try {
    const r = await db('select plan_id, name, duration_days, price_cents, is_active from gym.membership_plan where is_active = true order by price_cents', []);
    res.json(r.rows);
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/members/:memberId/memberships', async (req, res) => {
  try {
    const memberId = req.params.memberId;
    const r = await db(
      `select mm.membership_id, mm.member_id, mp.name as plan_name, mp.duration_days, mp.price_cents,
              mm.start_date, mm.end_date, mm.status,
              (select count(*) from gym.payment where membership_id = mm.membership_id and status = 'succeeded') as payment_count
       from gym.member_membership mm
       join gym.membership_plan mp on mp.plan_id = mm.plan_id
       where mm.member_id = $1
       order by mm.start_date desc`,
      [memberId]
    );
    res.json(r.rows);
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : String(err) });
  }
});

// ---- Payments & Billing ----

app.post('/payments', async (req, res) => {
  try {
    const schema = z.object({
      membership_id: z.number().int().positive(),
      amount_cents: z.number().int().positive(),
      method: z.enum(['cash', 'card', 'transfer', 'upi', 'other']),
      reference_code: z.string().optional(),
      status: z.enum(['succeeded', 'failed', 'refunded']).default('succeeded'),
      created_by: z.number().int().positive().optional(),
    });
    const body = schema.parse(req.body);

    const r = await db(
      `insert into gym.payment(membership_id, amount_cents, method, reference_code, status, created_by, paid_at)
       values ($1, $2, $3, $4, $5, $6, now())
       returning payment_id, amount_cents, method, status, paid_at`,
      [body.membership_id, body.amount_cents, body.method, body.reference_code ?? null, body.status, body.created_by ?? null]
    );
    res.status(201).json({ success: true, payment: r.rows[0] });
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/members/:memberId/payments', async (req, res) => {
  try {
    const memberId = req.params.memberId;
    const r = await db(
      `select p.payment_id, p.amount_cents, p.method, p.status, p.reference_code, p.paid_at,
              mm.membership_id, mp.name as plan_name
       from gym.payment p
       join gym.member_membership mm on mm.membership_id = p.membership_id
       join gym.membership_plan mp on mp.plan_id = mm.plan_id
       where mm.member_id = $1
       order by p.paid_at desc`,
      [memberId]
    );
    res.json(r.rows);
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/members/:memberId/billing-summary', async (req, res) => {
  try {
    const memberId = req.params.memberId;
    const r = await db(
      `select 
        (select count(*) from gym.member_membership where member_id = $1) as total_memberships,
        (select sum(p.amount_cents) filter (where p.status = 'succeeded') from gym.payment p 
         join gym.member_membership mm on mm.membership_id = p.membership_id 
         where mm.member_id = $1) as total_paid_cents,
        (select max(mp.price_cents) from gym.member_membership mm 
         join gym.membership_plan mp on mp.plan_id = mm.plan_id 
         where mm.member_id = $1) as current_plan_price_cents`,
      [memberId]
    );
    res.json(r.rows[0]);
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : String(err) });
  }
});

// ---- Workout Tracking & Scheduling ----

app.get('/members/:memberId/workouts', async (req, res) => {
  try {
    const memberId = req.params.memberId;
    const r = await db(
      `select ws.workout_session_id, ws.member_id, ws.trainer_id, t.full_name as trainer_name,
              ws.starts_at, ws.ends_at, ws.location, ws.status, ws.notes, ws.created_at
       from gym.workout_session ws
       left join gym.trainer t on t.trainer_id = ws.trainer_id
       where ws.member_id = $1
       order by ws.starts_at desc`,
      [memberId]
    );
    res.json(r.rows);
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/workouts', async (req, res) => {
  try {
    const schema = z.object({
      member_id: z.number().int().positive(),
      trainer_id: z.number().int().positive().optional(),
      starts_at: z.string().datetime(),
      ends_at: z.string().datetime(),
      location: z.string().optional(),
      status: z.enum(['scheduled', 'completed', 'cancelled', 'no_show']).default('scheduled'),
      notes: z.string().optional(),
    });
    const body = schema.parse(req.body);

    const r = await db(
      `insert into gym.workout_session(member_id, trainer_id, starts_at, ends_at, location, status, notes, created_at)
       values ($1, $2, $3, $4, $5, $6, $7, now())
       returning workout_session_id, member_id, trainer_id, starts_at, ends_at, location, status`,
      [body.member_id, body.trainer_id ?? null, body.starts_at, body.ends_at, body.location ?? null, body.status, body.notes ?? null]
    );
    res.status(201).json({ success: true, workout: r.rows[0] });
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : String(err) });
  }
});

app.put('/workouts/:sessionId', async (req, res) => {
  try {
    const sessionId = req.params.sessionId;
    const schema = z.object({
      status: z.enum(['scheduled', 'completed', 'cancelled', 'no_show']),
      notes: z.string().optional(),
    });
    const body = schema.parse(req.body);

    const r = await db(
      `update gym.workout_session set status = $1, notes = coalesce($2, notes) where workout_session_id = $3
       returning workout_session_id, member_id, trainer_id, starts_at, ends_at, status, notes`,
      [body.status, body.notes ?? null, sessionId]
    );
    
    if (r.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Workout session not found' });
    }
    res.json({ success: true, workout: r.rows[0] });
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/trainers/:trainerId/schedule', async (req, res) => {
  try {
    const trainerId = req.params.trainerId;
    const r = await db(
      `select ws.workout_session_id, ws.member_id, m.full_name as member_name,
              ws.starts_at, ws.ends_at, ws.location, ws.status, ws.notes
       from gym.workout_session ws
       join gym.member m on m.member_id = ws.member_id
       where ws.trainer_id = $1 and ws.status = 'scheduled'
       order by ws.starts_at asc`,
      [trainerId]
    );
    res.json(r.rows);
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : String(err) });
  }
});

// ---- Reports & Analytics ----

app.get('/reports/revenue', async (_req, res) => {
  try {
    const r = await db(
      `select 
        date_trunc('month', p.paid_at)::date as month,
        count(*) as payment_count,
        sum(p.amount_cents) as total_cents,
        avg(p.amount_cents) as avg_cents
       from gym.payment p
       where p.status = 'succeeded'
       group by date_trunc('month', p.paid_at)
       order by month desc`,
      []
    );
    res.json(r.rows);
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/reports/member-stats', async (_req, res) => {
  try {
    const r = await db(
      `select 
        count(distinct m.member_id) as total_members,
        count(distinct case when mm.status = 'active' then m.member_id end) as active_members,
        count(distinct case when mm.status = 'expired' then m.member_id end) as expired_members,
        count(distinct case when ta.trainer_id is not null then m.member_id end) as members_with_trainer
       from gym.member m
       left join gym.member_membership mm on mm.member_id = m.member_id and mm.status = 'active'
       left join gym.trainer_assignment ta on ta.member_id = m.member_id and ta.assigned_to is null`,
      []
    );
    res.json(r.rows[0]);
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/reports/trainer-performance', async (_req, res) => {
  try {
    const r = await db(
      `select 
        t.trainer_id, t.full_name, t.specialty,
        count(distinct ta.member_id) as assigned_members,
        count(distinct case when ws.status = 'completed' then ws.workout_session_id end) as completed_sessions,
        count(distinct ws.workout_session_id) as total_scheduled_sessions
       from gym.trainer t
       left join gym.trainer_assignment ta on ta.trainer_id = t.trainer_id and ta.assigned_to is null
       left join gym.workout_session ws on ws.trainer_id = t.trainer_id
       where t.is_active = true
       group by t.trainer_id, t.full_name, t.specialty
       order by assigned_members desc`,
      []
    );
    res.json(r.rows);
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : String(err) });
  }
});

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`API listening on http://localhost:${port}`);
});

