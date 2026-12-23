# Smart University Management and DBA System

A full-stack Smart University Management and Database Administration System built with React, Node.js, Express, and Oracle Database 21c XE. It provides academic record management, role-based portals, reporting, ETL demonstrations, Oracle metadata monitoring, auditing, and database administration workflows for a controlled academic project.

## Features and modules

- Overview dashboard with Oracle-backed university totals and department enrollment visualization.
- Administrator workspaces for students, faculty, departments, courses, attendance, examinations, and results.
- Linked `ADMIN`, `FACULTY`, and `STUDENT` accounts with JWT authentication and role-scoped access.
- Faculty and student self-service views for assigned or personal academic records.
- Reports and CSV export for enrollment, attendance, faculty workload, and examination performance.
- DBA workspace for Oracle object status, audit activity, materialized-view/replica refreshes, ETL imports, backup metadata, and estimated query plans.
- Oracle SQL/PLSQL demonstrations for procedures, functions, packages, triggers, auditing, fragmentation views, replication, partitioning, object types, concurrency, and Data Pump guidance.

## Technology stack

- Frontend: React 18, Vite, Axios, Recharts, Lucide React
- Backend: Node.js, Express, `oracledb`, JWT, bcryptjs, dotenv
- Database: Oracle Database 21c XE, pluggable database `XEPDB1`
- Testing/automation: Node test runner, GitHub Actions CI

## Project structure

```text
.
├── backend/                 Express API, authentication, seed scripts, tests
├── database/                Oracle schema, sample data, reports, PL/SQL and DBA labs
├── frontend/                React/Vite single-page application
├── .github/workflows/       CI workflow
├── backend/.env.example     Backend configuration template
├── frontend/.env.example    Frontend configuration template
└── README.md
```

## Prerequisites

- Node.js and npm
- Oracle Database 21c XE with `XEPDB1` open
- SQL Developer or SQL*Plus
- Oracle Client libraries configured for the Node.js `oracledb` driver

## Installation and startup

### 1. Set up Oracle

Connect as `SYSTEM` to `localhost:1521/XEPDB1` and run `database/01_create_user.sql` after replacing `CHANGE_THIS_PASSWORD` with a strong local password. Then connect as `UNIVERSITY_APP` and run the base scripts in order:

```text
database/02_schema.sql
database/03_programs.sql
database/04_sample_data.sql
database/05_reports.sql
```

Optional demonstrations can then be installed as described in the scripts and in `database/06_backup_restore_guide.txt`:

- Run `database/09_proposal_demo_data.sql` for repeatable fictional demo data.
- Grant `CREATE MATERIALIZED VIEW` to `UNIVERSITY_APP`, then run `07_advanced_database_features.sql`.
- Run `10_role_completion.sql`, then `08_logical_distribution_demo.sql`.
- Run `12_query_plan_setup.sql` before using the query-plan analysis UI.
- Use `11_concurrency_lab.sql` only as a controlled two-session exercise.

### 2. Start the backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Set local values in `backend/.env`:

```env
PORT=5000
DB_USER=UNIVERSITY_APP
DB_PASSWORD=your_local_database_password
DB_CONNECT_STRING=localhost:1521/XEPDB1
JWT_SECRET=your_long_random_secret
ADMIN_PASSWORD=your_local_admin_password
```

Create the local administrator and start the API:

```powershell
npm run seed:admin
npm run dev
```

The health endpoint is available at `http://localhost:5000/api/health`. The administrator username is `admin`; its password is the value you chose for `ADMIN_PASSWORD`. No shared/default demo password is published.

### 3. Start the frontend

In a second terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open the Vite URL, normally `http://localhost:5173`, and sign in with the local administrator credentials.

To provision a linked faculty or student account, set the temporary `ACCOUNT_*` values documented in `backend/seedUser.js` and the original local setup notes, run `npm run seed:user`, and remove those values afterward.

## Database distribution note

Distributed campus nodes, department allocation, horizontal/vertical fragmentation, and replication are logically simulated for demonstration within one Oracle 21c XE instance. This project does not create physical remote database servers or database links.

## Screenshots

Screenshots can be added here as the project is demonstrated. Suggested captures: overview dashboard, academic records workspace, reports, and DBA workspace.

## Known limitations

- This is an academic local demonstration, not a production university information system.
- Physical multi-server distribution, database links, and real cross-campus replication are not implemented.
- Oracle Data Pump export/import remains a host-side operation and depends on the Oracle server's `DATA_PUMP_DIR`.
- Student course lists are inferred from academic activity because the schema has no separate enrollment table.
- Query-plan analysis shows optimizer estimates, not measured runtime metrics.
- An Oracle 21c XE instance and compatible client libraries are required for the backend.

## Security and data handling

The repository contains fictional demo data and configuration templates only. Never commit `.env` files, database passwords, JWT secrets, API keys, access tokens, Oracle dump files, or other private credentials. Keep backups outside Git.

