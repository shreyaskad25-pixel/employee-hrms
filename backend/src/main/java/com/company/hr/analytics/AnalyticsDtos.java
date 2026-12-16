package com.company.hr.analytics;

import java.time.LocalDate;
import java.util.List;

public final class AnalyticsDtos {
    private AnalyticsDtos() {
    }

    public record DepartmentHeadcountRow(
            String departmentCode,
            String departmentName,
            long activeCount,
            long inactiveCount) {
    }

    public record DailyAttendanceRow(
            LocalDate date,
            long present,
            long late,
            long halfDay,
            long onLeave,
            long absent,
            long total) {
    }

    public record LeaveStatusRow(
            String status,
            long requestCount,
            int totalDays) {
    }

    public record LeaveUtilizationRow(
            String leaveCode,
            String leaveName,
            int annualQuotaPerEmployee,
            int approvedDays,
            int pendingDays,
            long requestCount) {
    }

    public record AnalyticsOverviewResponse(
            int year,
            int month,
            long totalEmployees,
            long activeEmployees,
            long totalLeaveRequests,
            int totalLeaveDaysRequested,
            long attendanceRecordsInMonth,
            double attendanceRatePercent,
            List<DepartmentHeadcountRow> departmentBreakdown,
            List<DailyAttendanceRow> attendanceDailyTrend,
            List<LeaveStatusRow> leaveStatusBreakdown,
            List<LeaveUtilizationRow> leaveTypeUtilization) {
    }
}
