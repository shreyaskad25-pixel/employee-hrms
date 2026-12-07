package com.company.hr.department;

import com.company.hr.common.ConflictException;
import com.company.hr.common.ResourceNotFoundException;
import com.company.hr.department.DepartmentDtos.DepartmentRequest;
import com.company.hr.department.DepartmentDtos.DepartmentResponse;
import com.company.hr.employee.EmployeeRepository;
import com.company.hr.employee.EmployeeRepository.DepartmentEmployeeCount;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class DepartmentService {
    private final DepartmentRepository departments;
    private final EmployeeRepository employees;

    public DepartmentService(DepartmentRepository departments, EmployeeRepository employees) {
        this.departments = departments;
        this.employees = employees;
    }

    public List<DepartmentResponse> list(String search, Boolean active) {
        String term = search == null || search.isBlank() ? null : search.strip().toLowerCase(Locale.ROOT);
        Map<Long, Long> counts = employees.countByDepartment(null).stream()
                .collect(Collectors.toMap(DepartmentEmployeeCount::getDepartmentId, DepartmentEmployeeCount::getEmployeeCount));
        return departments.findFiltered(term, active).stream()
                .map(department -> DepartmentResponse.from(department, counts.getOrDefault(department.getDepartmentId(), 0L)))
                .toList();
    }

    public DepartmentResponse get(long id) {
        Department department = departments.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department", id));
        return response(department);
    }

    @Transactional
    public DepartmentResponse create(DepartmentRequest request) {
        Department department = new Department();
        department.update(request.departmentCode(), request.departmentName(), request.location(), request.active());
        return DepartmentResponse.from(departments.save(department), 0);
    }

    @Transactional
    public DepartmentResponse update(long id, DepartmentRequest request) {
        Department department = findForUpdate(id);
        department.update(request.departmentCode(), request.departmentName(), request.location(), request.active());
        return response(department);
    }

    @Transactional
    public DepartmentResponse updateStatus(long id, boolean active) {
        Department department = findForUpdate(id);
        department.setActive(active);
        return response(department);
    }

    @Transactional
    public void delete(long id) {
        Department department = findForUpdate(id);
        if (employees.existsByDepartment_DepartmentId(id)) {
            throw new ConflictException("Cannot delete a department with employees.");
        }
        departments.delete(department);
    }

    private Department findForUpdate(long id) {
        return departments.findForUpdate(id).orElseThrow(() -> new ResourceNotFoundException("Department", id));
    }

    private DepartmentResponse response(Department department) {
        return DepartmentResponse.from(department, employees.countByDepartment_DepartmentId(department.getDepartmentId()));
    }
}
