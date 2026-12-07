# System & API Contract — Employee Leave and Attendance Administration System

## 1. Domain & Scope Rules
- **Exactly 5 persistent JPA/MySQL entities**: `Department`, `Employee`, `LeaveType`, `LeaveRequest`, `Attendance`. Do NOT add extra persistent tables/entities.
- **No authentication or role security** (approval is a status-based business process).
- **Monochrome Apple-Minimalist UI**: Pure black, white, and neutral grayscale (`#FFFFFF`, `#FAFAFA`, `#F4F4F5`, `#E4E4E7`, `#71717A`, `#18181B`, `#09090B`, `#000000`). No bright colors, no emojis as icons, crisp SVG icons only, SF Pro / Inter typography, `tabular-nums` for numbers/dates.

---

## 2. Database Schema & Entities (MySQL 8 InnoDB)

1. **`departments`** (`Department`)
   - `department_id` (`departmentId`: Long PK auto_increment)
   - `department_code` (`departmentCode`: String(20) NOT NULL UNIQUE)
   - `department_name` (`departmentName`: String(100) NOT NULL)
   - `location` (`location`: String(100))
   - `active` (`active`: Boolean NOT NULL default true)

2. **`employees`** (`Employee`)
   - `employee_id` (`employeeId`: Long PK auto_increment)
   - `employee_code` (`employeeCode`: String(20) NOT NULL UNIQUE)
   - `first_name` (`firstName`: String(60) NOT NULL)
   - `last_name` (`lastName`: String(60) NOT NULL)
   - `email` (`email`: String(120) NOT NULL UNIQUE)
   - `phone` (`phone`: String(25))
   - `designation` (`designation`: String(100) NOT NULL)
   - `joining_date` (`joiningDate`: LocalDate NOT NULL, ISO `YYYY-MM-DD`)
   - `department_id` (`departmentId`: Long NOT NULL FK -> `departments.department_id`)
   - `status` (`status`: Enum `ACTIVE` | `INACTIVE`, NOT NULL default `ACTIVE`)

3. **`leave_types`** (`LeaveType`)
   - `leave_type_id` (`leaveTypeId`: Long PK auto_increment)
   - `leave_code` (`leaveCode`: String(20) NOT NULL UNIQUE)
   - `leave_name` (`leaveName`: String(80) NOT NULL)
   - `annual_quota` (`annualQuota`: Integer NOT NULL >= 0)
   - `description` (`description`: String(255))
   - `active` (`active`: Boolean NOT NULL default true)

4. **`leave_requests`** (`LeaveRequest`)
   - `leave_request_id` (`leaveRequestId`: Long PK auto_increment)
   - `employee_id` (`employeeId`: Long NOT NULL FK -> `employees.employee_id`)
   - `leave_type_id` (`leaveTypeId`: Long NOT NULL FK -> `leave_types.leave_type_id`)
   - `from_date` (`fromDate`: LocalDate NOT NULL, ISO `YYYY-MM-DD`)
   - `to_date` (`toDate`: LocalDate NOT NULL, ISO `YYYY-MM-DD`)
   - `total_days` (`totalDays`: Integer NOT NULL — calculated server-side as inclusive days `(toDate - fromDate) + 1`)
   - `reason` (`reason`: String(500) NOT NULL)
   - `status` (`status`: Enum `PENDING` | `APPROVED` | `REJECTED` | `CANCELLED`, NOT NULL default `PENDING`)
   - `reviewed_by` (`reviewedBy`: String(100))
   - `review_remarks` (`reviewRemarks`: String(500))

5. **`attendance`** (`Attendance`)
   - `attendance_id` (`attendanceId`: Long PK auto_increment)
   - `employee_id` (`employeeId`: Long NOT NULL FK -> `employees.employee_id`)
   - `attendance_date` (`attendanceDate`: LocalDate NOT NULL, ISO `YYYY-MM-DD`)
   - `check_in` (`checkIn`: LocalTime, `HH:mm` or `HH:mm:ss`)
   - `check_out` (`checkOut`: LocalTime, `HH:mm` or `HH:mm:ss`)
   - `attendance_status` (`attendanceStatus`: Enum `PRESENT` | `ABSENT` | `HALF_DAY` | `ON_LEAVE` | `LATE`, NOT NULL)
   - `remarks` (`remarks`: String(255))
   - UNIQUE constraint `uk_attendance_emp_date (employee_id, attendance_date)`

---

## 3. REST API Contract (`/api/...`)
Base URL in dev: `http://localhost:8080/api` (CORS enabled for `http://localhost:4200`, and Angular proxy `/api` -> `http://localhost:8080`).

### Standard Error JSON (`400`, `404`, `409`, `500`)
```json
{
  "timestamp": "2026-12-07T16:30:00Z",
  "status": 409,
  "error": "Conflict",
  "message": "Overlapping leave request exists for 2026-12-10 to 2026-12-12",
  "path": "/api/leave-requests",
  "fieldErrors": { "fromDate": "Overlaps existing leave request" }
}
```

### Endpoints & DTO Payloads

1. **Departments** (`/api/departments`)
   - `GET /api/departments?search=&active=` -> `DepartmentResponse[]`
     `{ departmentId, departmentCode, departmentName, location, active, employeeCount }`
   - `GET /api/departments/{id}` -> `DepartmentResponse`
   - `POST /api/departments` -> `201 Created` (`{ departmentCode, departmentName, location, active }`)
   - `PUT /api/departments/{id}` -> `200 OK`
   - `PATCH /api/departments/{id}/status?active=true|false` -> `200 OK`
   - `DELETE /api/departments/{id}` -> `204 No Content` (if no employees; otherwise `409 Conflict`)

2. **Employees** (`/api/employees`)
   - `GET /api/employees?search=&departmentId=&status=` -> `EmployeeResponse[]`
     `{ employeeId, employeeCode, firstName, lastName, email, phone, designation, joiningDate, departmentId, departmentCode, departmentName, status }`
   - `GET /api/employees/{id}` -> `EmployeeResponse`
   - `GET /api/employees/{id}/summary?year=2026&month=12` -> `EmployeeSummaryResponse`
     `{ employee, year, month, leaveBalances: [{ leaveTypeId, leaveCode, leaveName, annualQuota, usedDays, remainingDays }], recentLeaves: LeaveRequestResponse[], monthlyAttendance: AttendanceResponse[], attendanceTotals: { present, absent, halfDay, onLeave, late, totalRecords } }`
   - `POST /api/employees` -> `201 Created`
     `{ employeeCode, firstName, lastName, email, phone, designation, joiningDate, departmentId, status }`
   - `PUT /api/employees/{id}` -> `200 OK`
   - `PATCH /api/employees/{id}/status?status=ACTIVE|INACTIVE` -> `200 OK`
   - `DELETE /api/employees/{id}` -> `204 No Content` ONLY if employee has zero leave requests and zero attendance records; if history exists, return `409 Conflict` with `"Cannot delete employee with leave or attendance history. Deactivate instead."`

3. **Leave Types** (`/api/leave-types`)
   - `GET /api/leave-types?search=&active=` -> `LeaveTypeResponse[]`
     `{ leaveTypeId, leaveCode, leaveName, annualQuota, description, active }`
   - `GET /api/leave-types/{id}` -> `LeaveTypeResponse`
   - `POST /api/leave-types` -> `201 Created`
   - `PUT /api/leave-types/{id}` -> `200 OK`
   - `PATCH /api/leave-types/{id}/status?active=true|false` -> `200 OK`
   - `DELETE /api/leave-types/{id}` -> `204 No Content` (if unused; else `409 Conflict`)

4. **Leave Requests** (`/api/leave-requests`)
   - `GET /api/leave-requests?employeeId=&status=&leaveTypeId=` -> `LeaveRequestResponse[]`
     `{ leaveRequestId, employeeId, employeeCode, employeeName, departmentName, leaveTypeId, leaveCode, leaveName, fromDate, toDate, totalDays, reason, status, reviewedBy, reviewRemarks }`
   - `GET /api/leave-requests/{id}` -> `LeaveRequestResponse`
   - `POST /api/leave-requests` -> `201 Created`
     Request: `{ employeeId, leaveTypeId, fromDate, toDate, reason }`
     Rules: `employee` must be `ACTIVE`, `leaveType` must be `active`, `toDate >= fromDate`, `totalDays = inclusive days`, no overlap with existing `PENDING` or `APPROVED` requests for same employee (`409 Conflict`), requested days cannot exceed remaining annual quota (`400 Bad Request`).
   - `PUT /api/leave-requests/{id}` -> `200 OK` (allows updating `fromDate`, `toDate`, `leaveTypeId`, `reason` when `PENDING`, re-validating overlap and recalculating `totalDays`)
   - `PATCH /api/leave-requests/{id}/status` -> `200 OK`
     Request: `{ status, reviewedBy, reviewRemarks }`
     Rules: valid transitions (`PENDING -> APPROVED | REJECTED | CANCELLED`, `APPROVED -> CANCELLED`). Reject invalid transitions (`400`).
   - `DELETE /api/leave-requests/{id}` -> `204 No Content` (permitted only if `PENDING` or `CANCELLED`; `APPROVED` cannot be deleted directly -> `409 Conflict`)

5. **Attendance** (`/api/attendance`)
   - `GET /api/attendance?employeeId=&date=&fromDate=&toDate=&status=` -> `AttendanceResponse[]`
     `{ attendanceId, employeeId, employeeCode, employeeName, departmentName, attendanceDate, checkIn, checkOut, attendanceStatus, remarks }`
   - `GET /api/attendance/{id}` -> `AttendanceResponse`
   - `GET /api/attendance/monthly?employeeId=&year=&month=` -> `MonthlyAttendanceResponse`
     `{ employeeId, employeeCode, employeeName, departmentName, year, month, records: AttendanceResponse[], presentDays, absentDays, halfDays, onLeaveDays, lateDays, totalMarked }`
   - `POST /api/attendance` -> `201 Created`
     Request: `{ employeeId, attendanceDate, checkIn, checkOut, attendanceStatus, remarks }`
     Rules: Reject duplicate `(employeeId, attendanceDate)` with `409 Conflict`. Reject `checkOut` before `checkIn` (`400`).
   - `PUT /api/attendance/{id}` -> `200 OK` (allows correction; enforces unique `(employeeId, attendanceDate)` if changed)
   - `DELETE /api/attendance/{id}` -> `204 No Content`

6. **Dashboard Summary** (`/api/dashboard/summary`)
   - `GET /api/dashboard/summary?date=` -> `DashboardSummaryResponse`
     `{ totalDepartments, activeDepartments, totalEmployees, activeEmployees, inactiveEmployees, pendingLeaveRequests, approvedLeavesThisMonth, todayAttendanceCount, todayPresentCount, todayAbsentCount, todayOnLeaveCount, departmentHeadcounts: [{ departmentId, departmentCode, departmentName, activeEmployees }], recentPendingLeaves: LeaveRequestResponse[], recentAttendance: AttendanceResponse[] }`
