package com.company.hr.employee;

import com.company.hr.attendance.AttendanceDtos.AttendanceResponse;
import com.company.hr.attendance.AttendanceDtos.AttendanceTotals;
import com.company.hr.attendance.AttendanceRepository;
import com.company.hr.attendance.AttendanceService;
import com.company.hr.common.ConflictException;
import com.company.hr.common.DateRange;
import com.company.hr.common.ResourceNotFoundException;
import com.company.hr.department.Department;
import com.company.hr.department.DepartmentRepository;
import com.company.hr.employee.EmployeeDtos.EmployeeRequest;
import com.company.hr.employee.EmployeeDtos.EmployeeResponse;
import com.company.hr.employee.EmployeeDtos.EmployeeSummaryResponse;
import com.company.hr.employee.EmployeeDtos.LeaveBalance;
import com.company.hr.leave.LeaveRequest;
import com.company.hr.leave.LeaveRequestDtos.LeaveRequestResponse;
import com.company.hr.leave.LeaveRequestRepository;
import com.company.hr.leave.LeaveTypeRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class EmployeeService {
    private final EmployeeRepository employees;
    private final DepartmentRepository departments;
    private final LeaveTypeRepository leaveTypes;
    private final LeaveRequestRepository leaveRequests;
    private final AttendanceRepository attendance;
    private final AttendanceService attendanceService;

    public EmployeeService(EmployeeRepository employees, DepartmentRepository departments,
                           LeaveTypeRepository leaveTypes, LeaveRequestRepository leaveRequests,
                           AttendanceRepository attendance, AttendanceService attendanceService) {
        this.employees = employees;
        this.departments = departments;
        this.leaveTypes = leaveTypes;
        this.leaveRequests = leaveRequests;
        this.attendance = attendance;
        this.attendanceService = attendanceService;
    }

    public List<EmployeeResponse> list(String search, Long departmentId, EmployeeStatus status) {
        String term = search == null || search.isBlank() ? null : search.strip().toLowerCase(Locale.ROOT);
        return employees.findFiltered(term, departmentId, status).stream().map(EmployeeResponse::from).toList();
    }

    public EmployeeResponse get(long id) {
        return EmployeeResponse.from(find(id));
    }

    public EmployeeSummaryResponse getSummary(long id, int year, int month) {
        Employee employee = find(id);
        DateRange attendancePeriod = DateRange.month(year, month);
        DateRange leavePeriod = DateRange.year(year);
        Map<Long, Integer> usedDaysByType = new HashMap<>();
        for (LeaveRequest approved : leaveRequests.findApprovedInPeriod(id, null, leavePeriod.from(), leavePeriod.to())) {
            DateRange approvedPeriod = new DateRange(approved.getFromDate(), approved.getToDate());
            usedDaysByType.merge(approved.getLeaveType().getLeaveTypeId(), approvedPeriod.overlappingDays(leavePeriod),
                    Integer::sum);
        }
        List<LeaveBalance> balances = leaveTypes.findAllByOrderByLeaveCodeAsc().stream().map(type -> {
            int usedDays = usedDaysByType.getOrDefault(type.getLeaveTypeId(), 0);
            return new LeaveBalance(type.getLeaveTypeId(), type.getLeaveCode(), type.getLeaveName(),
                    type.getAnnualQuota(), usedDays, type.getAnnualQuota() - usedDays);
        }).toList();
        List<LeaveRequestResponse> recentLeaves = leaveRequests.findTop5ByEmployee_EmployeeIdOrderByLeaveRequestIdDesc(id)
                .stream().map(LeaveRequestResponse::from).toList();
        List<AttendanceResponse> monthlyAttendance = attendanceService.getMonthlyRecords(id, attendancePeriod);
        return new EmployeeSummaryResponse(EmployeeResponse.from(employee), year, month, balances, recentLeaves,
                monthlyAttendance, AttendanceTotals.from(monthlyAttendance));
    }

    @Transactional
    public EmployeeResponse create(EmployeeRequest request) {
        Employee employee = new Employee();
        apply(employee, request);
        return EmployeeResponse.from(employees.save(employee));
    }

    @Transactional
    public EmployeeResponse update(long id, EmployeeRequest request) {
        Employee employee = findForUpdate(id);
        apply(employee, request);
        return EmployeeResponse.from(employee);
    }

    @Transactional
    public EmployeeResponse updateStatus(long id, EmployeeStatus status) {
        Employee employee = findForUpdate(id);
        employee.setStatus(status);
        return EmployeeResponse.from(employee);
    }

    @Transactional
    public void delete(long id) {
        Employee employee = findForUpdate(id);
        if (leaveRequests.existsByEmployee_EmployeeId(id) || attendance.existsByEmployee_EmployeeId(id)) {
            throw new ConflictException("Cannot delete employee with leave or attendance history. Deactivate instead.");
        }
        employees.delete(employee);
    }

    private Employee find(long id) {
        return employees.findById(id).orElseThrow(() -> new ResourceNotFoundException("Employee", id));
    }

    private Employee findForUpdate(long id) {
        return employees.findForUpdate(id).orElseThrow(() -> new ResourceNotFoundException("Employee", id));
    }

    private void apply(Employee employee, EmployeeRequest request) {
        Department department = departments.findById(request.departmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Department", request.departmentId()));
        employee.update(request.employeeCode(), request.firstName(), request.lastName(), request.email(),
                request.phone(), request.designation(), request.joiningDate(), department, request.status());
    }
}
