package com.company.hr.dashboard;

import com.company.hr.attendance.AttendanceDtos.AttendanceResponse;
import com.company.hr.attendance.AttendanceRepository;
import com.company.hr.attendance.AttendanceStatus;
import com.company.hr.common.DateRange;
import com.company.hr.dashboard.DashboardSummaryResponse.DepartmentHeadcount;
import com.company.hr.department.DepartmentRepository;
import com.company.hr.employee.EmployeeRepository;
import com.company.hr.employee.EmployeeRepository.DepartmentEmployeeCount;
import com.company.hr.employee.EmployeeStatus;
import com.company.hr.leave.LeaveRequestDtos.LeaveRequestResponse;
import com.company.hr.leave.LeaveRequestRepository;
import com.company.hr.leave.LeaveStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class DashboardService {
    private final DepartmentRepository departments;
    private final EmployeeRepository employees;
    private final LeaveRequestRepository leaveRequests;
    private final AttendanceRepository attendance;

    public DashboardService(DepartmentRepository departments, EmployeeRepository employees,
                            LeaveRequestRepository leaveRequests, AttendanceRepository attendance) {
        this.departments = departments;
        this.employees = employees;
        this.leaveRequests = leaveRequests;
        this.attendance = attendance;
    }

    public DashboardSummaryResponse getSummary(LocalDate date) {
        LocalDate target = date == null ? LocalDate.now() : date;
        DateRange month = DateRange.month(target.getYear(), target.getMonthValue());
        var departmentList = departments.findAllByOrderByDepartmentCodeAsc();
        long activeDepartments = departmentList.stream().filter(department -> department.isActive()).count();
        long activeEmployees = employees.countByStatus(EmployeeStatus.ACTIVE);
        long inactiveEmployees = employees.countByStatus(EmployeeStatus.INACTIVE);
        Map<Long, Long> activeCounts = employees.countByDepartment(EmployeeStatus.ACTIVE).stream()
                .collect(Collectors.toMap(DepartmentEmployeeCount::getDepartmentId, DepartmentEmployeeCount::getEmployeeCount));
        List<DepartmentHeadcount> departmentHeadcounts = departmentList.stream()
                .map(department -> new DepartmentHeadcount(department.getDepartmentId(), department.getDepartmentCode(),
                        department.getDepartmentName(), activeCounts.getOrDefault(department.getDepartmentId(), 0L)))
                .toList();
        long approvedThisMonth = leaveRequests.countByStatusAndFromDateLessThanEqualAndToDateGreaterThanEqual(
                LeaveStatus.APPROVED, month.to(), month.from());
        List<LeaveRequestResponse> recentPendingLeaves = leaveRequests.findTop5ByStatusOrderByLeaveRequestIdDesc(
                LeaveStatus.PENDING).stream().map(LeaveRequestResponse::from).toList();
        List<AttendanceResponse> recentAttendance = attendance
                .findTop5ByAttendanceDateLessThanEqualOrderByAttendanceDateDescAttendanceIdDesc(target)
                .stream().map(AttendanceResponse::from).toList();
        return new DashboardSummaryResponse(
                departmentList.size(), activeDepartments, activeEmployees + inactiveEmployees, activeEmployees,
                inactiveEmployees, leaveRequests.countByStatus(LeaveStatus.PENDING), approvedThisMonth,
                attendance.countByAttendanceDate(target),
                attendance.countByAttendanceDateAndAttendanceStatus(target, AttendanceStatus.PRESENT),
                attendance.countByAttendanceDateAndAttendanceStatus(target, AttendanceStatus.ABSENT),
                attendance.countByAttendanceDateAndAttendanceStatus(target, AttendanceStatus.ON_LEAVE),
                departmentHeadcounts, recentPendingLeaves, recentAttendance);
    }
}
