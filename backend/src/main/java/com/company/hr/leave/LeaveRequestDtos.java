package com.company.hr.leave;

import com.company.hr.employee.Employee;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public final class LeaveRequestDtos {
    private LeaveRequestDtos() {
    }

    public record LeaveRequestInput(
            @Positive Long employeeId,
            @NotNull @Positive Long leaveTypeId,
            @NotNull LocalDate fromDate,
            @NotNull LocalDate toDate,
            @NotBlank @Size(max = 500) String reason) {
    }

    public record LeaveStatusRequest(
            @NotNull LeaveStatus status,
            @Size(max = 100) String reviewedBy,
            @Size(max = 500) String reviewRemarks) {
    }

    public record LeaveRequestResponse(
            Long leaveRequestId, Long employeeId, String employeeCode, String employeeName, String departmentName,
            Long leaveTypeId, String leaveCode, String leaveName, LocalDate fromDate, LocalDate toDate, int totalDays,
            String reason, LeaveStatus status, String reviewedBy, String reviewRemarks) {

        public static LeaveRequestResponse from(LeaveRequest request) {
            Employee employee = request.getEmployee();
            LeaveType type = request.getLeaveType();
            return new LeaveRequestResponse(request.getLeaveRequestId(), employee.getEmployeeId(),
                    employee.getEmployeeCode(), employee.getFullName(), employee.getDepartment().getDepartmentName(),
                    type.getLeaveTypeId(), type.getLeaveCode(), type.getLeaveName(), request.getFromDate(),
                    request.getToDate(), request.getTotalDays(), request.getReason(), request.getStatus(),
                    request.getReviewedBy(), request.getReviewRemarks());
        }
    }
}
