# CampusLedger — Student Management System

A responsive full-stack Student Management System featuring enrollment analytics, real-time search, department and year filtering, sortable roster tables, CSV export, slide-over CRUD forms with validation, and toast feedback.

> **Note on the live cloud database:** AI Studio's hosted Cloud SQL runs **PostgreSQL** with **Drizzle ORM** and **Firebase Authentication** for the live preview app (`server.ts`, `src/db/*`). The standalone MySQL script is also included at `database/schema.sql` for local MySQL setup.

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, Axios, Lucide React
- **Backend:** Node.js, Express, Zod validation, Firebase Admin token verification
- **Database (Live Cloud):** PostgreSQL + Drizzle ORM (`pg`)
- **Database Script (Standalone):** MySQL schema at `database/schema.sql`

## Project Structure

```text
├── database/
│   └── schema.sql            # Standalone MySQL schema + 5 sample records
├── server.ts                 # Express REST API + Vite middleware entry point
├── src/
│   ├── components/           # Modular dashboard UI components
│   ├── db/
│   │   ├── drizzle.config.ts # Drizzle Kit migration config
│   │   ├── index.ts          # Lazy PostgreSQL connection pool
│   │   ├── schema.ts         # Users & students relational tables
│   │   └── students.ts       # Parameterized CRUD & summary queries
│   ├── lib/
│   │   ├── api.ts            # Axios client (reads VITE_API_URL) + auth interceptor
│   │   ├── firebase.ts       # Client Firebase Auth helper
│   │   ├── firebase-admin.ts # Server-side ID token verifier
│   │   └── validation.ts     # Shared Zod schema & TypeScript types
│   ├── middleware/
│   │   └── auth.ts           # Bearer token authentication middleware
│   ├── App.tsx               # Main dashboard workspace
│   ├── index.css             # Tailwind v4 tokens & animations
│   └── main.tsx              # React entry point
├── .env.example              # Required environment variable names
├── index.html
├── package.json
└── vite.config.ts
```

## REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Public server health check |
| `GET` | `/api/students/summary` | Total students, departments, average GPA, honor roll count, and per-department breakdown |
| `GET` | `/api/students?search=` | Fetch students with optional `search`, `department`, `year`, `sortBy`, and `sortDir` filters |
| `GET` | `/api/students/:id` | Fetch a single student by ID |
| `POST` | `/api/students` | Create a new student with server-side validation and duplicate handling (`409 Conflict`) |
| `PUT` | `/api/students/:id` | Update an existing student record |
| `DELETE` | `/api/students/:id` | Delete a student record by ID |
| `POST` | `/api/students/seed` | Load 5 sample student records for immediate testing |

## Local Setup Commands

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and populate your database values:

```bash
cp .env.example .env
```

Push the Drizzle schema (PostgreSQL):

```bash
npx drizzle-kit push --config=src/db/drizzle.config.ts --force
```

*(Optional — load the standalone MySQL schema locally instead):*

```bash
mysql -u root -p < database/schema.sql
```

### 3. Run the App Locally

```bash
npm run dev
```

For production build and start:

```bash
npm run build
npm start
```

## Quick Deployment Guide

1. **Database (Cloud SQL / Railway / Aiven):** Provision a managed PostgreSQL (or MySQL for the standalone script) instance and copy the connection parameters (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`).
2. **Backend (Render / Cloud Run):** Deploy the Express app with build command `npm run build` and start command `npm start`. Add your database env vars and set `CORS_ORIGINS` to your frontend domain.
3. **Frontend (Vercel / Netlify):** If hosting separately, set `VITE_API_URL` to your deployed backend URL (for example `https://your-api.onrender.com`), build with `npm run build`, and publish `dist/`.

## LinkedIn Post Draft

> Excited to share my Week 4 full-stack internship deliverable: **CampusLedger**, a responsive Student Management System built with **React, Vite, Tailwind CSS, Axios, Node.js, Express, and SQL**.
>
> Key highlights:
> - Real-time backend search across student name, roll number, email, and department
> - Summary metrics for total enrollment, active departments, average GPA, and honor roll
> - Slide-over Add/Edit form with shared client & server Zod validation and duplicate detection
> - Sortable desktop table, mobile-friendly card layout, CSV export, and accessible toast feedback
> - Secure parameterized database queries and clean modular architecture ready for deployment
>
> Looking forward to applying these full-stack engineering fundamentals on my next project! #FullStackDevelopment #ReactJS #NodeJS #ExpressJS #SQL #WebDevelopment #Internship
