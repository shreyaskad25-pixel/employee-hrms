USE hr_leave_attendance;

START TRANSACTION;

SET @seed_today = CURRENT_DATE;

INSERT INTO departments (department_code, department_name, location, active) VALUES
    ('ENG', 'Engineering', 'Bengaluru', TRUE),
    ('FIN', 'Finance', 'Mumbai', TRUE),
    ('HR', 'Human Resources', 'Bengaluru', TRUE),
    ('OPS', 'Operations', 'Pune', TRUE)
ON DUPLICATE KEY UPDATE department_code = departments.department_code;

INSERT INTO employees
    (employee_code, first_name, last_name, email, phone, designation, joining_date, department_id, status)
SELECT seed.employee_code, seed.first_name, seed.last_name, seed.email, NULL, seed.designation,
       seed.joining_date, d.department_id, seed.status
FROM (
    SELECT 'EMP-001' AS employee_code, 'Asha' AS first_name, 'Iyer' AS last_name,
           'asha.iyer@example.com' AS email, 'Software Engineer' AS designation,
           DATE '2021-08-16' AS joining_date, 'ENG' AS department_code, 'ACTIVE' AS status
    UNION ALL SELECT 'EMP-002', 'Rahul', 'Mehta', 'rahul.mehta@example.com',
           'People Operations Specialist', DATE '2022-02-07', 'HR', 'ACTIVE'
    UNION ALL SELECT 'EMP-003', 'Neha', 'Rao', 'neha.rao@example.com',
           'Financial Analyst', DATE '2022-10-03', 'FIN', 'ACTIVE'
    UNION ALL SELECT 'EMP-004', 'Arjun', 'Das', 'arjun.das@example.com',
           'Operations Coordinator', DATE '2023-01-23', 'OPS', 'ACTIVE'
    UNION ALL SELECT 'EMP-005', 'Meera', 'Patel', 'meera.patel@example.com',
           'QA Engineer', DATE '2023-04-10', 'ENG', 'ACTIVE'
    UNION ALL SELECT 'EMP-006', 'Vikram', 'Shah', 'vikram.shah@example.com',
           'Payroll Associate', DATE '2023-07-17', 'FIN', 'INACTIVE'
    UNION ALL SELECT 'EMP-007', 'Sara', 'Khan', 'sara.khan@example.com',
           'Facilities Manager', DATE '2024-03-11', 'OPS', 'ACTIVE'
    UNION ALL SELECT 'EMP-008', 'Dev', 'Menon', 'dev.menon@example.com',
           'Recruitment Coordinator', DATE_SUB(@seed_today, INTERVAL 14 DAY), 'HR', 'ACTIVE'
) AS seed
JOIN departments d ON d.department_code = seed.department_code
ON DUPLICATE KEY UPDATE employee_code = employees.employee_code;

INSERT INTO leave_types (leave_code, leave_name, annual_quota, description, active) VALUES
    ('ANNUAL', 'Annual Leave', 24, 'Planned time off and vacations.', TRUE),
    ('SICK', 'Sick Leave', 12, 'Time off for illness or medical appointments.', TRUE),
    ('PERSONAL', 'Personal Leave', 6, 'Time off for personal commitments.', TRUE),
    ('BEREAVE', 'Bereavement Leave', 5, 'Time off following a death in the family.', TRUE)
ON DUPLICATE KEY UPDATE leave_code = leave_types.leave_code;

-- The newest sample hire anchors the dates to the first import.
SET @sample_date = (
    SELECT DATE_ADD(joining_date, INTERVAL 14 DAY) FROM employees WHERE employee_code = 'EMP-008'
);

INSERT INTO leave_requests
    (employee_id, leave_type_id, from_date, to_date, total_days, reason, status, reviewed_by, review_remarks)
SELECT e.employee_id, t.leave_type_id,
       DATE_ADD(@sample_date, INTERVAL seed.start_offset DAY),
       DATE_ADD(@sample_date, INTERVAL seed.end_offset DAY),
       seed.end_offset - seed.start_offset + 1, seed.reason, seed.status, seed.reviewed_by, seed.review_remarks
FROM (
    SELECT 'EMP-001' AS employee_code, 'ANNUAL' AS leave_code, 3 AS start_offset, 5 AS end_offset,
           'Family visit' AS reason, 'PENDING' AS status, NULL AS reviewed_by, NULL AS review_remarks
    UNION ALL SELECT 'EMP-002', 'SICK', -2, -1, 'Recovering from a fever', 'APPROVED',
           'Anita Bose', 'Medical leave approved.'
    UNION ALL SELECT 'EMP-003', 'PERSONAL', 4, 4, 'Personal appointment', 'REJECTED',
           'Rohan Joshi', 'Month-end coverage required.'
    UNION ALL SELECT 'EMP-004', 'ANNUAL', 8, 10, 'Planned vacation', 'CANCELLED',
           'Arjun Das', 'Travel dates changed.'
    UNION ALL SELECT 'EMP-005', 'ANNUAL', -8, -6, 'Family event', 'APPROVED',
           'Nikhil Sen', 'Team coverage confirmed.'
    UNION ALL SELECT 'EMP-007', 'PERSONAL', 1, 1, 'Home maintenance appointment', 'PENDING', NULL, NULL
) AS seed
JOIN employees e ON e.employee_code = seed.employee_code
JOIN leave_types t ON t.leave_code = seed.leave_code
WHERE NOT EXISTS (
    SELECT 1 FROM leave_requests r
    WHERE r.employee_id = e.employee_id AND r.leave_type_id = t.leave_type_id
      AND r.from_date = DATE_ADD(@sample_date, INTERVAL seed.start_offset DAY)
      AND r.to_date = DATE_ADD(@sample_date, INTERVAL seed.end_offset DAY)
);

INSERT INTO attendance
    (employee_id, attendance_date, check_in, check_out, attendance_status, remarks)
SELECT e.employee_id, DATE_ADD(@sample_date, INTERVAL seed.day_offset DAY),
       CAST(seed.check_in AS TIME), CAST(seed.check_out AS TIME), seed.attendance_status, seed.remarks
FROM (
    SELECT 'EMP-001' AS employee_code, 0 AS day_offset, '09:00:00' AS check_in, '17:35:00' AS check_out,
           'PRESENT' AS attendance_status, NULL AS remarks
    UNION ALL SELECT 'EMP-002',  0, '09:04:00', '17:30:00', 'PRESENT', NULL
    UNION ALL SELECT 'EMP-003',  0, '09:27:00', '17:45:00', 'LATE', 'Transit delay.'
    UNION ALL SELECT 'EMP-004',  0, NULL, NULL, 'ABSENT', 'Attendance pending confirmation.'
    UNION ALL SELECT 'EMP-005',  0, '09:00:00', '13:00:00', 'HALF_DAY', 'Morning shift.'
    UNION ALL SELECT 'EMP-007',  0, '08:50:00', '17:20:00', 'PRESENT', NULL
    UNION ALL SELECT 'EMP-008',  0, '09:10:00', '17:40:00', 'PRESENT', NULL
    UNION ALL SELECT 'EMP-001', -1, '09:05:00', '17:42:00', 'PRESENT', NULL
    UNION ALL SELECT 'EMP-002', -1, NULL, NULL, 'ON_LEAVE', 'Approved sick leave.'
    UNION ALL SELECT 'EMP-003', -1, '08:55:00', '17:26:00', 'PRESENT', NULL
    UNION ALL SELECT 'EMP-004', -1, '08:59:00', '17:33:00', 'PRESENT', NULL
    UNION ALL SELECT 'EMP-002', -2, NULL, NULL, 'ON_LEAVE', 'Approved sick leave.'
    UNION ALL SELECT 'EMP-005', -2, '09:01:00', '17:39:00', 'PRESENT', NULL
    UNION ALL SELECT 'EMP-007', -2, '09:29:00', '17:53:00', 'LATE', 'Traffic delay.'
    UNION ALL SELECT 'EMP-008', -2, '09:00:00', '13:10:00', 'HALF_DAY', 'Onboarding session.'
    UNION ALL SELECT 'EMP-001', -3, '09:02:00', '17:40:00', 'PRESENT', NULL
    UNION ALL SELECT 'EMP-003', -3, '08:54:00', '17:30:00', 'PRESENT', NULL
    UNION ALL SELECT 'EMP-005', -6, NULL, NULL, 'ON_LEAVE', 'Approved annual leave.'
) AS seed
JOIN employees e ON e.employee_code = seed.employee_code
ON DUPLICATE KEY UPDATE attendance_id = attendance.attendance_id;

COMMIT;
