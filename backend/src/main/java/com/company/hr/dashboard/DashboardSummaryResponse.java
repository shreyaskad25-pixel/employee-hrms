package com.company.hr.dashboard;

import com.company.hr.attendance.AttendanceDtos.AttendanceResponse;
import com.company.hr.leave.LeaveRequestDtos.LeaveRequestResponse;
import java.util.List;

public record DashboardSummaryResponse(
        long totalDepartments, long activeDepartments, long totalEmployees, long activeEmployees, long inactiveEmployees,
        long pendingLeaveRequests, long approvedLeavesThisMonth, long todayAttendanceCount, long todayPresentCount,
        long todayAbsentCount, long todayOnLeaveCount, List<DepartmentHeadcount> departmentHeadcounts,
        List<LeaveRequestResponse> recentPendingLeaves, List<AttendanceResponse> recentAttendance) {

    public record DepartmentHeadcount(Long departmentId, String departmentCode, String departmentName,
                                      long activeEmployees) {
    }
}
