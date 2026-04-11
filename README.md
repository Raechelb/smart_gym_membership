# Smart Gym Membership & Workout Tracking System

PostgreSQL-first DBMS project demonstrating **normalization, constraints, triggers, stored procedures, views, and RBAC**, with a React + Tailwind frontend and a small API layer.

## Repo layout

- `db/`: PostgreSQL SQL migrations, seed data, and report queries
- `api/`: REST API (Node.js/Express) that calls PostgreSQL functions/views
- `web/`: React (Vite) + Tailwind UI

## Prerequisites

- **PostgreSQL 15+**
- (For `api/` and `web/`) **Node.js 20+** (includes `npm`)

## Quick start (database only)

1. Create a database (example name `gymdb`).
2. Apply migrations in order:

```sql
-- from psql
\i db/migrations/001_init.sql
\i db/migrations/002_triggers_and_procs.sql
\i db/migrations/003_views_and_reports.sql
\i db/migrations/004_rbac.sql
\i db/seed/seed.sql
```

3. Run example reports:

```sql
\i db/reports/examples.sql
```

## App start (after installing Node)

### API

1. Copy env template:

```bash
copy api\.env.example api\.env
```

2. Install + run:

```bash
cd api
npm install
npm run dev
```

### Web

```bash
cd web
npm install
npm run dev
```

## Notes

- The DB is the source of truth: membership validity, expiration alerts, and revenue are derived/enforced by database constraints + triggers + stored procedures.
- RBAC is implemented via PostgreSQL roles and grants; the API is expected to connect using a least-privileged role depending on the logged-in user type.

