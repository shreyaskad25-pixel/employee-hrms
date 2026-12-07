package com.company.hr.employee;

import com.company.hr.attendance.AttendanceDtos.AttendanceResponse;
import com.company.hr.attendance.AttendanceDtos.AttendanceTotals;
import com.company.hr.department.Department;
import com.company.hr.leave.LeaveRequestDtos.LeaveRequestResponse;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

public final class EmployeeDtos {
    private EmployeeDtos() {
    }

    public record EmployeeRequest(
            @NotBlank @Size(max = 20) String employeeCode,
            @NotBlank @Size(max = 60) String firstName,
            @NotBlank @Size(max = 60) String lastName,
            @NotBlank @Email @Size(max = 120) String email,
            @Size(max = 25) String phone,
            @NotBlank @Size(max = 100) String designation,
            @NotNull LocalDate joiningDate,
            @NotNull @Positive Long departmentId,
            EmployeeStatus status) {
    }

    public record EmployeeResponse(
            Long employeeId, String employeeCode, String firstName, String lastName, String email, String phone,
            String designation, LocalDate joiningDate, Long departmentId, String departmentCode,
            String departmentName, EmployeeStatus status) {

        static EmployeeResponse from(Employee employee) {
            Department department = employee.getDepartment();
            return new EmployeeResponse(employee.getEmployeeId(), employee.getEmployeeCode(),
                    employee.getFirstName(), employee.getLastName(), employee.getEmail(), employee.getPhone(),
                    employee.getDesignation(), employee.getJoiningDate(), department.getDepartmentId(),
                    department.getDepartmentCode(), department.getDepartmentName(), employee.getStatus());
        }
    }

    public record EmployeeSummaryResponse(
            EmployeeResponse employee, int year, int month, List<LeaveBalance> leaveBalances,
            List<LeaveRequestResponse> recentLeaves, List<AttendanceResponse> monthlyAttendance,
            AttendanceTotals attendanceTotals) {
    }

    public record LeaveBalance(
            Long leaveTypeId, String leaveCode, String leaveName, int annualQuota, int usedDays, int remainingDays) {
    }
}
