package com.company.hr.attendance;

import com.company.hr.employee.Employee;
import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

public final class AttendanceDtos {
    private AttendanceDtos() {
    }

    public record AttendanceRequest(
            @NotNull @Positive Long employeeId,
            @NotNull LocalDate attendanceDate,
            LocalTime checkIn,
            LocalTime checkOut,
            @NotNull AttendanceStatus attendanceStatus,
            @Size(max = 255) String remarks) {
    }

    public record AttendanceResponse(
            Long attendanceId, Long employeeId, String employeeCode, String employeeName, String departmentName,
            LocalDate attendanceDate,
            @JsonFormat(pattern = "HH:mm:ss") LocalTime checkIn,
            @JsonFormat(pattern = "HH:mm:ss") LocalTime checkOut,
            AttendanceStatus attendanceStatus, String remarks) {

        public static AttendanceResponse from(Attendance attendance) {
            Employee employee = attendance.getEmployee();
            return new AttendanceResponse(attendance.getAttendanceId(), employee.getEmployeeId(),
                    employee.getEmployeeCode(), employee.getFullName(), employee.getDepartment().getDepartmentName(),
                    attendance.getAttendanceDate(), attendance.getCheckIn(), attendance.getCheckOut(),
                    attendance.getAttendanceStatus(), attendance.getRemarks());
        }
    }

    public record MonthlyAttendanceResponse(
            Long employeeId, String employeeCode, String employeeName, String departmentName,
            int year, int month, List<AttendanceResponse> records, int presentDays, int absentDays,
            int halfDays, int onLeaveDays, int lateDays, int totalMarked) {
    }

    public record AttendanceTotals(int present, int absent, int halfDay, int onLeave, int late, int totalRecords) {

        public static AttendanceTotals from(List<AttendanceResponse> records) {
            Map<AttendanceStatus, Integer> counts = new EnumMap<>(AttendanceStatus.class);
            for (AttendanceResponse record : records) {
                counts.merge(record.attendanceStatus(), 1, Integer::sum);
            }
            return new AttendanceTotals(counts.getOrDefault(AttendanceStatus.PRESENT, 0),
                    counts.getOrDefault(AttendanceStatus.ABSENT, 0), counts.getOrDefault(AttendanceStatus.HALF_DAY, 0),
                    counts.getOrDefault(AttendanceStatus.ON_LEAVE, 0), counts.getOrDefault(AttendanceStatus.LATE, 0),
                    records.size());
        }
    }
}
