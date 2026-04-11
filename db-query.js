#!/usr/bin/env node
/**
 * Direct Database Query Tool
 * Usage: node db-query.js "SELECT * FROM gym.members;"
 */

import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://postgres:raechel%4009@localhost:5432/gymdb',
});

async function runQuery(query) {
  const client = await pool.connect();
  try {
    console.log('\n📊 Query Results:\n');
    const result = await client.query(query);
    
    if (result.rows.length === 0) {
      console.log('✅ Query executed successfully. No rows returned.');
    } else {
      console.table(result.rows);
    }
    
    console.log(`\n✅ Rows affected: ${result.rows.length}\n`);
    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Error executing query:');
    console.error(err.message, '\n');
    await pool.end();
    process.exit(1);
  }
}

const query = process.argv[2];

if (!query) {
  console.log(`
🏋️ Database Query Tool
======================

Usage: node db-query.js "SELECT ..."

Examples:

  # View all members
  node db-query.js "SELECT * FROM gym.members;"

  # View active memberships
  node db-query.js "SELECT * FROM gym.member_membership WHERE status = 'active';"

  # View payment history
  node db-query.js "SELECT * FROM gym.payment ORDER BY paid_at DESC;"

  # View all trainers
  node db-query.js "SELECT * FROM gym.trainer;"

  # View workout sessions
  node db-query.js "SELECT * FROM gym.workout_session ORDER BY starts_at DESC;"

  # View membership plans
  node db-query.js "SELECT * FROM gym.membership_plan;"

  # View trainers assigned to members
  node db-query.js "SELECT * FROM gym.trainer_assignment WHERE assigned_to IS NULL;"

  # Revenue summary
  node db-query.js "SELECT SUM(amount_cents) as total_revenue FROM gym.payment WHERE status = 'succeeded';"

  # Member count by plan
  node db-query.js "SELECT mp.name, COUNT(*) as members FROM gym.member_membership mm JOIN gym.membership_plan mp ON mp.plan_id = mm.plan_id WHERE mm.status = 'active' GROUP BY mp.name;"

  # Database info
  node db-query.js "SELECT table_name FROM information_schema.tables WHERE table_schema = 'gym';"
  `);
  process.exit(0);
}

runQuery(query);
