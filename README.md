# CareConnect — Elderly Care Management System

**CareConnect** is a full-stack web application designed for elderly care homes to coordinate daily resident care across **Admins**, **Doctors**, and **Nurses**, while keeping **Guardians (family members)** informed via automated email updates.

---

## Table of Contents
1. [Core Workflow & User Roles](#core-workflow--user-roles)
2. [Tech Stack & Security](#tech-stack--security)
3. [Project Folder & File Structure](#project-folder--file-structure)
4. [Database Schema Overview](#database-schema-overview)
5. [Local Setup Instructions](#local-setup-instructions)
6. [Automated Cron Jobs (`Asia/Colombo`)](#automated-cron-jobs-asiacolombo)
7. [Testing & CI/CD Pipeline](#testing--cicd-pipeline)
8. [REST API Reference](#rest-api-reference)

---

## Core Workflow & User Roles

| Role | Access | Responsibilities |
| --- | --- | --- |
| **Admin** | Login (`/admin`) | Registers/admits patients with guardian info (`awaiting_checkup`), manages doctor & nurse accounts, assigns one nurse per patient per day, views all records and notification history. |
| **Doctor** | Login (`/doctor`) | Reviews all patients, performs initial `admission` checkups (setting patient status to `active`), adds `weekly` and `night` reports, adds/stops prescriptions (`dose_times`) and care requirements (`diet`, `allergy`, `mobility`, `special_care`, `other`). |
| **Nurse** | Login (`/nurse`) | Sees **only** patients allocated to them today, views active care requirements & medicines, logs meals (`breakfast`, `lunch`, `dinner`, `snack`), and marks medicines as `given`, `missed`, or `refused` (with a required reason for `missed`/`refused`). |
| **Guardian** | No login (v1) | Receives automated daily summary emails at **08:00**, **11:00**, and **20:00**, plus instant updates when a `weekly` or `night` medical report is created. |
| **Patient** | No login (v1) | Elderly residents live in the care home and are registered by the Admin. |

### End-to-End Lifecycle
1. **Admission:** Admin admits a patient and creates/links a guardian (`patient.status = 'awaiting_checkup'`).
2. **Initial Checkup:** Doctor submits an `admission` medical report with prescriptions and care requirements -> `patient.status` becomes `'active'`.
3. **Daily Nurse Allocation:** Admin assigns one nurse per active patient for the day -> the backend automatically generates `pending` `medicine_log` rows for each active prescription's `dose_times`.
4. **Daily Care Logging:** Assigned nurse logs meals and updates scheduled medicine doses (`given` / `missed` / `refused`).
5. **Doctor Follow-ups:** Doctor adds `weekly` or `night` reports (triggering a `'report'` notification to the guardian) and stops outdated prescriptions or care requirements (`status = 'stopped'`, never deleted; stopping a prescription also removes today's remaining `pending` logs for it).
6. **Automated Updates:** `node-cron` marks doses >2 hours overdue as `missed` before the **11:00** and **20:00** updates, and dispatches guardian updates at **08:00**, **11:00**, and **20:00** (`Asia/Colombo`).

---

## Tech Stack & Security

- **Backend:** Node.js, Express, PostgreSQL (`pg`), `bcrypt`, `jsonwebtoken`, `node-cron`, `nodemailer`, `express-validator`, `dotenv`
- **Security Hardening:**
  - `helmet` security headers
  - Origin-restricted `cors` (`CORS_ORIGIN`)
  - `express-rate-limit` on `POST /api/auth/login`
  - Parameterized SQL queries only (no string interpolation of user input)
  - `doctor_id` and `nurse_id` resolved strictly from the verified JWT (`req.user`), never accepted from request bodies
  - Nurse logging & care endpoints strictly verify today's allocation (`Asia/Colombo`) for that nurse before allowing reads/writes
- **Frontend:** React 18 (Vite), React Router v6, Axios, Tailwind CSS
- **Database:** PostgreSQL (`elderly_care_schema.sql`)

---

## Project Folder & File Structure

```text
elderly management system/
├── .github/
│   └── workflows/
│       └── ci-cd.yml                              # GitHub Actions CI/CD (Backend CI, Frontend CI, Release CD)
├── .gitignore                                     # Ignores node_modules, .env files, dist, and logs
├── elderly_care_schema.sql                        # PostgreSQL schema (13 tables + indexes + sample data)
├── README.md                                      # Project documentation
│
├── backend/
│   ├── .env.example                               # Template for DB, JWT, CORS, TZ, and Mailtrap/Ethereal SMTP
│   ├── package.json                               # Backend scripts (start, dev, seed, test, test:integration)
│   ├── package-lock.json
│   ├── scripts/
│   │   └── seed.js                                # Seeds initial admin user (admin1) with bcrypt hash
│   ├── tests/
│   │   ├── unit.test.js                           # Unit & middleware tests (no DB required)
│   │   └── integration.test.js                    # API + PostgreSQL integration tests
│   └── src/
│       ├── app.js                                 # Express app (Helmet, CORS, JSON parser, routes, error handler)
│       ├── server.js                              # Entry point: DB check, cron startup, HTTP listen
│       ├── config/
│       │   ├── db.js                              # pg Pool, Asia/Colombo session TZ, DATE parser, transactions
│       │   └── env.js                             # Dotenv loader & typed environment configuration
│       ├── controllers/                           # Thin HTTP layer (request -> service -> JSON response)
│       │   ├── allocation.controller.js
│       │   ├── auth.controller.js
│       │   ├── careRequirement.controller.js
│       │   ├── doctor.controller.js
│       │   ├── guardian.controller.js
│       │   ├── mealLog.controller.js
│       │   ├── medicalReport.controller.js
│       │   ├── medicine.controller.js
│       │   ├── medicineLog.controller.js
│       │   ├── notification.controller.js
│       │   ├── nurse.controller.js
│       │   ├── patient.controller.js
│       │   └── prescription.controller.js
│       ├── jobs/
│       │   └── guardianNotification.job.js        # node-cron schedules in Asia/Colombo
│       ├── middleware/
│       │   ├── auth.js                            # authenticate (JWT + active user) & authorizeRoles(...roles)
│       │   ├── errorHandler.js                    # Central 404 & PostgreSQL/JWT/AppError formatter
│       │   └── validate.js                        # express-validator error formatter
│       ├── routes/                                # Route definitions + input validation chains
│       │   ├── index.js                           # Root /api router + GET /api/health
│       │   ├── allocation.routes.js
│       │   ├── auth.routes.js
│       │   ├── careRequirement.routes.js
│       │   ├── doctor.routes.js
│       │   ├── guardian.routes.js
│       │   ├── mealLog.routes.js
│       │   ├── medicalReport.routes.js
│       │   ├── medicine.routes.js
│       │   ├── medicineLog.routes.js
│       │   ├── notification.routes.js
│       │   ├── nurse.routes.js
│       │   ├── patient.routes.js
│       │   └── prescription.routes.js
│       ├── services/                              # Business logic & parameterized PostgreSQL queries
│       │   ├── allocation.service.js
│       │   ├── auth.service.js
│       │   ├── careRequirement.service.js
│       │   ├── doctor.service.js
│       │   ├── guardian.service.js
│       │   ├── mealLog.service.js
│       │   ├── medicalReport.service.js
│       │   ├── medicine.service.js
│       │   ├── medicineLog.service.js
│       │   ├── medicineLogGenerator.helper.js     # Auto-creates pending medicine_log rows from dose_times
│       │   ├── notification.service.js            # Summary builder, duplicate-today guard, status tracking
│       │   ├── notificationSender.service.js      # Nodemailer email transport (abstracted for future SMS)
│       │   ├── nurse.service.js
│       │   ├── nurseAccess.helper.js              # Verifies nurse is allocated to patient today
│       │   ├── patient.service.js
│       │   ├── prescription.service.js
│       │   └── staffUser.helper.js                # Shared transactional app_user creation/update helper
│       └── utils/
│           ├── AppError.js                        # Operational error class with HTTP status
│           ├── asyncHandler.js                    # Async route wrapper
│           ├── date.js                            # Asia/Colombo date/time helpers & SQL fragments
│           ├── response.js                        # Consistent { success, message, data } JSON helpers
│           └── validators.js                      # Custom TIME[] dose_times validator
│
└── frontend/
    ├── .env.example                               # VITE_API_URL=http://localhost:5000/api
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── postcss.config.js
    ├── tailwind.config.js                         # Healthcare teal ("care") theme palette
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── api/
        │   ├── client.js                          # Axios instance with Bearer token interceptor
        │   └── endpoints.js                       # Typed API wrappers per domain
        ├── components/
        │   ├── Alert.jsx                          # Accessible error/success/info banners
        │   ├── Layout.jsx                         # Responsive navbar & role badge
        │   ├── LoadingSpinner.jsx
        │   ├── Modal.jsx
        │   └── StatusBadge.jsx                    # Color-coded status pills
        ├── context/
        │   └── AuthContext.jsx                    # Session state, login/logout, role home routing
        ├── hooks/
        │   └── useAuth.js
        ├── routes/
        │   ├── AppRoutes.jsx                      # Role-based routing table
        │   └── ProtectedRoute.jsx                 # Auth + role guard
        └── pages/
            ├── LoginPage.jsx
            ├── admin/
            │   ├── AdminDashboardPage.jsx         # Daily counts & quick links
            │   ├── DailyAllocationPage.jsx        # Assign/reassign nurses per date
            │   ├── NotificationHistoryPage.jsx    # Filterable logs + manual slot trigger
            │   ├── PatientAdmissionPage.jsx       # Admit patient + link/create guardian
            │   ├── PatientListPage.jsx            # Search/filter patients & edit room/status
            │   └── StaffManagementPage.jsx        # Create/manage doctors & nurses
            ├── doctor/
            │   ├── CreateReportPage.jsx           # Admission/Weekly/Night report + Rx + Care needs
            │   ├── DoctorPatientDetailPage.jsx    # Report history + Stop Rx/Care requirement
            │   └── DoctorPatientListPage.jsx      # Patient list highlighting awaiting_checkup
            └── nurse/
                ├── NursePatientCarePage.jsx       # Care notes, Given/Missed/Refused meds, Meal form
                └── NurseTodayPatientsPage.jsx     # Nurse's today-only assigned patients
```

---

## Database Schema Overview

Defined in `elderly_care_schema.sql`:
- **Accounts & Staff:** `app_user`, `doctor`, `nurse`
- **Residents & Family:** `guardian`, `patient`
- **Medical Care:** `medical_report`, `medicine`, `prescription`, `care_requirement`
- **Daily Care Operations:** `allocation`, `meal_log`, `medicine_log`
- **Communications:** `notification`

---

## Local Setup Instructions

### Prerequisites
- **Node.js** 20+ (tested on Node.js 24)
- **PostgreSQL** 14+ (pgAdmin or `psql`)

### 1. Create Database & Load Schema
1. Open **pgAdmin** (or `psql`) and create a database (e.g., `elderly_care`).
2. Run `elderly_care_schema.sql` inside that database.

### 2. Configure & Start Backend
```powershell
cd backend
Copy-Item .env.example .env
```
Open `backend/.env` and set:
- `DB_NAME` (must match the PostgreSQL database you created, e.g. `elderly_care`)
- `DB_USER` and `DB_PASSWORD`
- `JWT_SECRET` (a long random string)
- Optional development email testing credentials (Mailtrap or Ethereal) in `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`

Install dependencies, seed the admin user, and run the server:
```powershell
npm install
npm run seed
npm run dev
```
- Backend runs on `http://localhost:5000`
- Health check: `http://localhost:5000/api/health`
- Default seeded admin: **`admin1`** / **`Admin@123`**

> **Note:** Sample `doctor1` and `nurse1` rows in `elderly_care_schema.sql` contain placeholder `CHANGE_ME_HASH` passwords. Create real doctor and nurse accounts as Admin via **Staff Management** (`/admin/staff`) or `POST /api/doctors` and `POST /api/nurses`.

### 3. Configure & Start Frontend
```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Automated Cron Jobs (`Asia/Colombo`)

All schedules use `timezone: 'Asia/Colombo'` in `node-cron` and consistent `Asia/Colombo` date/time comparisons in PostgreSQL:

| Schedule | Cron Expression | Action |
| --- | --- | --- |
| **10:55 & 19:55** | `55 10,19 * * *` | Marks `pending` `medicine_log` rows as `missed` when `scheduled_time` is >2 hours overdue (also runs immediately before `11:00` and `20:00` sends). |
| **08:00** | `0 8 * * *` | Sends morning meal & medicine summary emails to guardians of `active` patients. |
| **11:00** | `0 11 * * *` | Marks overdue pending doses missed, then sends midday summary emails. |
| **20:00** | `0 20 * * *` | Marks overdue pending doses missed, then sends evening summary emails. |
| **On Report** | Event-driven | Creating a `weekly` or `night` medical report dispatches a `'report'` notification. |

- Duplicate guard: If a `sent` notification already exists today (`Asia/Colombo`) for the same `(patient_id, slot)`, re-sending is skipped.

---

## Testing & CI/CD Pipeline

### Run Tests Locally
```powershell
cd backend
npm test                  # Runs unit tests (no database required)
npm run test:integration  # Runs API + PostgreSQL integration tests (requires configured .env & DB)
```

### GitHub Actions Workflow (`.github/workflows/ci-cd.yml`)
1. **`backend-ci`** — Spins up PostgreSQL 16, installs backend dependencies, runs `npm test`, loads `elderly_care_schema.sql`, runs `npm run seed`, and runs `npm run test:integration`.
2. **`frontend-ci`** — Installs frontend dependencies, builds the production Vite bundle (`npm run build`), and uploads `frontend/dist`.
3. **`cd-deliver`** *(on push to `main`)* — Combines backend source + built frontend into a downloadable release artifact (`careconnect-release-<sha>`) and optionally invokes `secrets.DEPLOY_WEBHOOK_URL`.

---

## REST API Reference

All protected routes require `Authorization: Bearer <token>`.

### Health & Authentication
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API & PostgreSQL health + `Asia/Colombo` time |
| `POST` | `/api/auth/login` | Public (Rate-limited) | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile |

### Guardians & Patients
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/guardians` | Admin, Doctor | List/search guardians (`?search=`) |
| `GET` | `/api/guardians/:id` | Admin, Doctor | Guardian details & linked patients |
| `POST` | `/api/guardians` | Admin | Create guardian |
| `PUT` | `/api/guardians/:id` | Admin | Update guardian |
| `GET` | `/api/patients` | Admin, Doctor | List/search patients (`?search=`, `?status=`) |
| `GET` | `/api/patients/:id` | Admin, Doctor | Patient detail + today's allocation & counts |
| `POST` | `/api/patients` | Admin | Admit patient (`awaiting_checkup`) + link/create guardian |
| `PUT` | `/api/patients/:id` | Admin | Update patient info, room, or status |

### Staff (Doctors & Nurses)
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/doctors` | Admin, Doctor | List doctors (`?is_active=`) |
| `GET` | `/api/doctors/:id` | Admin, Doctor | Get doctor details |
| `POST` | `/api/doctors` | Admin | Create doctor login + profile |
| `PUT` | `/api/doctors/:id` | Admin | Update doctor / toggle `is_active` |
| `GET` | `/api/nurses` | Admin | List nurses (`?shift=`, `?is_available=`, `?is_active=`) |
| `GET` | `/api/nurses/:id` | Admin | Get nurse details |
| `POST` | `/api/nurses` | Admin | Create nurse login + profile |
| `PUT` | `/api/nurses/:id` | Admin | Update nurse / shift / availability / `is_active` |

### Medical Reports, Medicines, Prescriptions & Care Requirements
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/medicines` | Admin, Doctor, Nurse | List medicines (`?search=`) |
| `POST` | `/api/medicines` | Admin, Doctor | Add medicine to catalog |
| `GET` | `/api/medical-reports` | Admin, Doctor | List reports (`?patient_id=`, `?report_type=`) |
| `GET` | `/api/medical-reports/:id` | Admin, Doctor | Report detail with prescriptions & care requirements |
| `POST` | `/api/medical-reports` | Doctor | Create `admission`, `weekly`, or `night` report (`doctor_id` from JWT) |
| `GET` | `/api/prescriptions` | Admin, Doctor | List prescriptions (`?patient_id=`, `?status=`) |
| `POST` | `/api/prescriptions` | Doctor | Add prescription linked to a report |
| `PATCH` | `/api/prescriptions/:id/stop` | Doctor | Stop prescription & remove today's pending `medicine_log` rows |
| `GET` | `/api/care-requirements` | Admin, Doctor | List care requirements (`?patient_id=`, `?status=`, `?type=`) |
| `POST` | `/api/care-requirements` | Doctor | Add care requirement linked to a report |
| `PATCH` | `/api/care-requirements/:id/stop` | Doctor | Set care requirement status to `stopped` |

### Allocations, Meal Logs, Medicine Logs & Notifications
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/allocations` | Admin | List daily allocations (`?date=YYYY-MM-DD`) |
| `GET` | `/api/allocations/my-today` | Nurse | Nurse's today-allocated patients (`nurse_id` from JWT) |
| `GET` | `/api/allocations/:id` | Admin, Nurse | Allocation care sheet (nurse restricted to own today allocation) |
| `POST` | `/api/allocations` | Admin | Allocate nurse to active patient & auto-generate `pending` medicine logs |
| `PUT` | `/api/allocations/:id` | Admin | Reassign nurse on allocation |
| `GET` | `/api/meal-logs` | Admin, Doctor, Nurse | List meal logs (nurse restricted to own today allocations) |
| `POST` | `/api/meal-logs` | Nurse | Log/upsert meal (`breakfast`, `lunch`, `dinner`, `snack`) |
| `GET` | `/api/medicine-logs` | Admin, Doctor, Nurse | List medicine logs (nurse restricted to own today allocations) |
| `PATCH` | `/api/medicine-logs/:id` | Nurse | Mark dose `given`, `missed`, or `refused` (reason required for missed/refused) |
| `GET` | `/api/notifications` | Admin | Notification history (`?slot=`, `?send_status=`, `?patient_id=`, `?date=`) |
| `POST` | `/api/notifications/trigger` | Admin | Manually trigger `08:00`, `11:00`, or `20:00` notification batch |
