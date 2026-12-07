CREATE DATABASE IF NOT EXISTS hr_leave_attendance;
USE hr_leave_attendance;

CREATE TABLE IF NOT EXISTS departments (
    department_id BIGINT NOT NULL AUTO_INCREMENT,
    department_code VARCHAR(20) NOT NULL,
    department_name VARCHAR(100) NOT NULL,
    location VARCHAR(100),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (department_id),
    CONSTRAINT uk_departments_code UNIQUE (department_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS employees (
    employee_id BIGINT NOT NULL AUTO_INCREMENT,
    employee_code VARCHAR(20) NOT NULL,
    first_name VARCHAR(60) NOT NULL,
    last_name VARCHAR(60) NOT NULL,
    email VARCHAR(120) NOT NULL,
    phone VARCHAR(25),
    designation VARCHAR(100) NOT NULL,
    joining_date DATE NOT NULL,
    department_id BIGINT NOT NULL,
    status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    PRIMARY KEY (employee_id),
    CONSTRAINT uk_employees_code UNIQUE (employee_code),
    CONSTRAINT uk_employees_email UNIQUE (email),
    CONSTRAINT fk_employees_department FOREIGN KEY (department_id) REFERENCES departments (department_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS leave_types (
    leave_type_id BIGINT NOT NULL AUTO_INCREMENT,
    leave_code VARCHAR(20) NOT NULL,
    leave_name VARCHAR(80) NOT NULL,
    annual_quota INT NOT NULL,
    description VARCHAR(255),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (leave_type_id),
    CONSTRAINT uk_leave_types_code UNIQUE (leave_code),
    CONSTRAINT ck_leave_types_quota CHECK (annual_quota >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS leave_requests (
    leave_request_id BIGINT NOT NULL AUTO_INCREMENT,
    employee_id BIGINT NOT NULL,
    leave_type_id BIGINT NOT NULL,
    from_date DATE NOT NULL,
    to_date DATE NOT NULL,
    total_days INT NOT NULL,
    reason VARCHAR(500) NOT NULL,
    status ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    reviewed_by VARCHAR(100),
    review_remarks VARCHAR(500),
    PRIMARY KEY (leave_request_id),
    KEY ix_leave_requests_employee_dates (employee_id, from_date, to_date),
    KEY ix_leave_requests_status_dates (status, from_date, to_date),
    CONSTRAINT fk_leave_requests_employee FOREIGN KEY (employee_id) REFERENCES employees (employee_id),
    CONSTRAINT fk_leave_requests_type FOREIGN KEY (leave_type_id) REFERENCES leave_types (leave_type_id),
    CONSTRAINT ck_leave_requests_dates CHECK (to_date >= from_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS attendance (
    attendance_id BIGINT NOT NULL AUTO_INCREMENT,
    employee_id BIGINT NOT NULL,
    attendance_date DATE NOT NULL,
    check_in TIME,
    check_out TIME,
    attendance_status ENUM('PRESENT', 'ABSENT', 'HALF_DAY', 'ON_LEAVE', 'LATE') NOT NULL,
    remarks VARCHAR(255),
    PRIMARY KEY (attendance_id),
    CONSTRAINT uk_attendance_emp_date UNIQUE (employee_id, attendance_date),
    KEY ix_attendance_date (attendance_date),
    CONSTRAINT fk_attendance_employee FOREIGN KEY (employee_id) REFERENCES employees (employee_id),
    CONSTRAINT ck_attendance_times CHECK (check_out >= check_in)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
