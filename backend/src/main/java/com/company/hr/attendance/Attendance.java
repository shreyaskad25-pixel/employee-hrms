package com.company.hr.attendance;

import com.company.hr.employee.Employee;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDate;
import java.time.LocalTime;
import org.hibernate.annotations.Check;

@Entity
@Table(name = "attendance",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_attendance_emp_date", columnNames = {"employee_id", "attendance_date"}),
        indexes = @Index(name = "ix_attendance_date", columnList = "attendance_date"))
@Check(name = "ck_attendance_times", constraints = "check_out >= check_in")
public class Attendance {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "attendance_id")
    private Long attendanceId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false, foreignKey = @ForeignKey(name = "fk_attendance_employee"))
    private Employee employee;

    @Column(name = "attendance_date", nullable = false)
    private LocalDate attendanceDate;

    @Column(name = "check_in", secondPrecision = 0)
    private LocalTime checkIn;

    @Column(name = "check_out", secondPrecision = 0)
    private LocalTime checkOut;

    @Enumerated(EnumType.STRING)
    @Column(name = "attendance_status", nullable = false)
    private AttendanceStatus attendanceStatus;

    @Column(length = 255)
    private String remarks;

    protected Attendance() {
    }

    void update(Employee employee, LocalDate attendanceDate, LocalTime checkIn, LocalTime checkOut,
                AttendanceStatus attendanceStatus, String remarks) {
        this.employee = employee;
        this.attendanceDate = attendanceDate;
        this.checkIn = checkIn == null ? null : checkIn.withNano(0);
        this.checkOut = checkOut == null ? null : checkOut.withNano(0);
        this.attendanceStatus = attendanceStatus;
        this.remarks = remarks;
    }

    public Long getAttendanceId() {
        return attendanceId;
    }

    public Employee getEmployee() {
        return employee;
    }

    public LocalDate getAttendanceDate() {
        return attendanceDate;
    }

    public LocalTime getCheckIn() {
        return checkIn;
    }

    public LocalTime getCheckOut() {
        return checkOut;
    }

    public AttendanceStatus getAttendanceStatus() {
        return attendanceStatus;
    }

    public String getRemarks() {
        return remarks;
    }
}
