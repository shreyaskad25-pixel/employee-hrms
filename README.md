# Employee Leave & Attendance Administration

A monochrome HR administration app for departments, employees, leave types, leave requests, attendance, and monthly employee summaries.

## Tech Stack

- **Frontend:** Angular 21 standalone components, Signals, RxJS, Reactive Forms, TypeScript, pure CSS.
- **Backend:** Java 21, Spring Boot, Spring MVC, Spring Data JPA, Bean Validation.
- **Analytics:** Python 3 + Matplotlib (`analytics/generate_charts.py`) invoked by Spring Boot for live monochrome PNG/SVG charts.
- **Database:** MySQL 8.0 InnoDB with exactly five persistent entities.
- **DevOps:** Docker Compose for MySQL; Postman v2.1 collection for API smoke testing.

## Quick Start

### 1. Database

**Docker MySQL (recommended):**

```bash
cp .env.example .env       # PowerShell: Copy-Item .env.example .env
docker compose up -d
docker compose ps
```

The container is named `hr-mysql`, listens on `localhost:3306`, and runs `database/schema.sql` then `database/sample-data.sql` on first boot. To reseed, run `docker compose down -v` and start again.

**Local MySQL:**

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p hr_leave_attendance < database/sample-data.sql
```

Set `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` as needed.

### 2. Backend

```bash
cd backend
./mvnw spring-boot:run
```

Windows: `.\mvnw.cmd spring-boot:run`. The API runs at `http://localhost:8080`.

### 3. Frontend

```bash
cd frontend
npm install
npm start
```

Open `http://localhost:4200`. The Angular dev server proxies `/api` to `http://localhost:8080`.

### 4. Deploy to Render

The root `Dockerfile` and `render.yaml` bundle the Angular UI, Spring Boot API, and Python Matplotlib renderer into one Web Service container:

1. Host a MySQL 8 database (e.g., Aiven, TiDB Cloud, Railway, or a Render Private Service) and import `database/schema.sql` + `database/sample-data.sql`.
2. In Render, create a **Web Service** from this repository (Runtime: **Docker**).
3. Set `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` in Render **Environment Variables** (plus `JPA_DDL_AUTO=update`).
4. Deploy — Render builds `Dockerfile` and serves Angular, `/api/*`, and Matplotlib charts on one URL.

## Data Model

```mermaid
erDiagram
    DEPARTMENTS ||--o{ EMPLOYEES : "1:N employs (required FK)"
    EMPLOYEES ||--o{ LEAVE_REQUESTS : "1:N submits (required FK)"
    LEAVE_TYPES ||--o{ LEAVE_REQUESTS : "1:N categorizes (required FK)"
    EMPLOYEES ||--o{ ATTENDANCE : "1:N marks (required FK)"

    DEPARTMENTS {
        bigint department_id PK
        string department_code UK
        string department_name
        string location "nullable"
        boolean active
    }
    EMPLOYEES {
        bigint employee_id PK
        bigint department_id FK
        string employee_code UK
        string first_name
        string last_name
        string email UK
        string phone "nullable"
        string designation
        date joining_date
        string status
    }
    LEAVE_TYPES {
        bigint leave_type_id PK
        string leave_code UK
        string leave_name
        int annual_quota
        string description "nullable"
        boolean active
    }
    LEAVE_REQUESTS {
        bigint leave_request_id PK
        bigint employee_id FK
        bigint leave_type_id FK
        date from_date
        date to_date
        int total_days
        string reason
        string status
        string reviewed_by "nullable"
        string review_remarks "nullable"
    }
    ATTENDANCE {
        bigint attendance_id PK
        bigint employee_id FK
        date attendance_date
        time check_in "nullable"
        time check_out "nullable"
        string attendance_status
        string remarks "nullable"
    }
```

All foreign keys are required. Optional fields are `phone`, `location`, `description`, `reviewed_by`, `review_remarks`, attendance times, and attendance remarks. `(employee_id, attendance_date)` is unique.

## REST API Summary

| Resource | Endpoints | Key Rules |
| --- | --- | --- |
| Departments | `GET/POST /api/departments`, `GET/PUT/DELETE /api/departments/{id}`, `PATCH /{id}/status?active=` | Delete only when no employees; otherwise `409`. |
| Employees | `GET/POST /api/employees`, `GET/PUT/DELETE /{id}`, `PATCH /{id}/status?status=`, `GET /{id}/summary?year=&month=` | Delete only without leave/attendance history; otherwise `409`. |
| Leave Types | `GET/POST /api/leave-types`, `GET/PUT/DELETE /{id}`, `PATCH /{id}/status?active=` | Delete only when unused; otherwise `409`. |
| Leave Requests | `GET/POST /api/leave-requests`, `GET/PUT/DELETE /{id}`, `PATCH /{id}/status` | Rejects overlap and quota breaches; enforces valid status transitions; `APPROVED` cannot be deleted. |
| Attendance | `GET/POST /api/attendance`, `GET/PUT/DELETE /{id}`, `GET /api/attendance/monthly?employeeId=&year=&month=` | Rejects duplicate `(employeeId, attendanceDate)` with `409`; check-out before check-in is `400`. |
| Dashboard | `GET /api/dashboard/summary?date=` | Headcount, pending leaves, and attendance totals. |
| Analytics (Matplotlib) | `GET /api/analytics/overview?year=&month=`, `GET /api/analytics/charts/{chartKey}?year=&month=&format=png\|svg` | Live monochrome Matplotlib charts (`department-headcount`, `attendance-trend`, `leave-status`, `leave-utilization`). |

Errors use `{ timestamp, status, error, message, path, fieldErrors }`. The UI surfaces `409 Conflict` messages in both the form error summary and toast.

## Verification / Testing Checklist

- [ ] `docker compose up -d` starts `hr-mysql`; health is `healthy`; all five tables and sample rows load.
- [ ] Backend starts with `./mvnw spring-boot:run`; `GET /api/dashboard/summary` returns `200`.
- [ ] Frontend starts with `npm start`; Dashboard and Attendance render at `http://localhost:4200`.
- [ ] Departments, Employees, and Leave Types complete create, update, status toggle, list, and delete flows.
- [ ] Leave Requests validate dates and quota, reject overlaps with `409`, enforce status transitions, and block deletion of approved requests.
- [ ] Attendance filters by date/employee/status; create, correction, and delete work; invalid time order is caught client-side and server-side.
- [ ] Duplicate attendance for the same employee and date shows the backend `409` message in the error summary and toast.
- [ ] Employee Monthly View loads both monthly attendance and employee summary: four KPI cards, attendance table, leave balances, and leave history.
- [ ] Postman collection imports cleanly with `baseUrl = http://localhost:8080`; the three negative requests assert `409` (overlapping leave, duplicate attendance, delete employee with history).
- [ ] Layout is responsive, keyboard focus is visible, and the visual language is strictly black/white/zinc with tabular dates, times, and counts.

## Postman

Import `postman/Employee_Leave_Attendance_API.postman_collection.json`. Seed requests are intentionally placed before the overlap and duplicate negative tests. Negative tests expect `409 Conflict` and can be rerun after reseeding.