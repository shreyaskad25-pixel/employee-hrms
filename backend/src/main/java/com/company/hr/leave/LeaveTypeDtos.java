package com.company.hr.leave;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public final class LeaveTypeDtos {
    private LeaveTypeDtos() {
    }

    public record LeaveTypeRequest(
            @NotBlank @Size(max = 20) String leaveCode,
            @NotBlank @Size(max = 80) String leaveName,
            @NotNull @PositiveOrZero Integer annualQuota,
            @Size(max = 255) String description,
            Boolean active) {
    }

    public record LeaveTypeResponse(
            Long leaveTypeId, String leaveCode, String leaveName, int annualQuota, String description, boolean active) {

        static LeaveTypeResponse from(LeaveType type) {
            return new LeaveTypeResponse(type.getLeaveTypeId(), type.getLeaveCode(), type.getLeaveName(),
                    type.getAnnualQuota(), type.getDescription(), type.isActive());
        }
    }
}
