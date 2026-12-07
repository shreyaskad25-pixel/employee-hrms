package com.company.hr.department;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class DepartmentDtos {
    private DepartmentDtos() {
    }

    public record DepartmentRequest(
            @NotBlank @Size(max = 20) String departmentCode,
            @NotBlank @Size(max = 100) String departmentName,
            @Size(max = 100) String location,
            Boolean active) {
    }

    public record DepartmentResponse(
            Long departmentId, String departmentCode, String departmentName, String location,
            boolean active, long employeeCount) {

        static DepartmentResponse from(Department department, long employeeCount) {
            return new DepartmentResponse(department.getDepartmentId(), department.getDepartmentCode(),
                    department.getDepartmentName(), department.getLocation(), department.isActive(), employeeCount);
        }
    }
}
