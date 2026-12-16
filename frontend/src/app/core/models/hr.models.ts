export type EmployeeStatus = 'ACTIVE' | 'INACTIVE';
export type LeaveRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'ON_LEAVE' | 'LATE';

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  fieldErrors?: Record<string, string>;
}

export interface DepartmentFilters {
  search?: string;
  active?: boolean;
}

export interface DepartmentRequest {
  departmentCode: string;
  departmentName: string;
  location?: string | null;
  active: boolean;
}

export interface DepartmentResponse extends DepartmentRequest {
  departmentId: number;
  location: string | null;
  employeeCount: number;
}

export interface EmployeeFilters {
  search?: string;
  departmentId?: number;
  status?: EmployeeStatus;
}

export interface EmployeeRequest {
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  designation: string;
  joiningDate: string;
  departmentId: number;
  status: EmployeeStatus;
}

export interface EmployeeResponse extends EmployeeRequest {
  employeeId: number;
  phone: string | null;
  departmentCode: string;
  departmentName: string;
}

export interface LeaveBalance {
  leaveTypeId: number;
  leaveCode: string;
  leaveName: string;
  annualQuota: number;
  usedDays: number;
  remainingDays: number;
}

export interface AttendanceTotals {
  present: number;
  absent: number;
  halfDay: number;
  onLeave: number;
  late: number;
  totalRecords: number;
}

export interface EmployeeSummaryResponse {
  employee: EmployeeResponse;
  year: number;
  month: number;
  leaveBalances: LeaveBalance[];
  recentLeaves: LeaveRequestResponse[];
  monthlyAttendance: AttendanceResponse[];
  attendanceTotals: AttendanceTotals;
}

export interface LeaveTypeFilters {
  search?: string;
  active?: boolean;
}

export interface LeaveTypeRequest {
  leaveCode: string;
  leaveName: string;
  annualQuota: number;
  description?: string | null;
  active: boolean;
}

export interface LeaveTypeResponse extends LeaveTypeRequest {
  leaveTypeId: number;
  description: string | null;
}

export interface LeaveRequestFilters {
  employeeId?: number;
  status?: LeaveRequestStatus;
  leaveTypeId?: number;
}

export interface LeaveRequestUpdateRequest {
  leaveTypeId: number;
  fromDate: string;
  toDate: string;
  reason: string;
}

export interface LeaveRequestCreateRequest extends LeaveRequestUpdateRequest {
  employeeId: number;
}

export interface LeaveRequestStatusRequest {
  status: LeaveRequestStatus;
  reviewedBy?: string | null;
  reviewRemarks?: string | null;
}

export interface LeaveRequestResponse extends LeaveRequestCreateRequest {
  leaveRequestId: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  leaveCode: string;
  leaveName: string;
  totalDays: number;
  status: LeaveRequestStatus;
  reviewedBy: string | null;
  reviewRemarks: string | null;
}

export interface AttendanceFilters {
  employeeId?: number;
  date?: string;
  fromDate?: string;
  toDate?: string;
  status?: AttendanceStatus;
}

export interface AttendanceRequest {
  employeeId: number;
  attendanceDate: string;
  checkIn?: string | null;
  checkOut?: string | null;
  attendanceStatus: AttendanceStatus;
  remarks?: string | null;
}

export interface AttendanceResponse extends AttendanceRequest {
  attendanceId: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  checkIn: string | null;
  checkOut: string | null;
  remarks: string | null;
}

export interface MonthlyAttendanceResponse {
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  year: number;
  month: number;
  records: AttendanceResponse[];
  presentDays: number;
  absentDays: number;
  halfDays: number;
  onLeaveDays: number;
  lateDays: number;
  totalMarked: number;
}

export interface DepartmentHeadcount {
  departmentId: number;
  departmentCode: string;
  departmentName: string;
  activeEmployees: number;
}

export interface DashboardSummaryResponse {
  totalDepartments: number;
  activeDepartments: number;
  totalEmployees: number;
  activeEmployees: number;
  inactiveEmployees: number;
  pendingLeaveRequests: number;
  approvedLeavesThisMonth: number;
  todayAttendanceCount: number;
  todayPresentCount: number;
  todayAbsentCount: number;
  todayOnLeaveCount: number;
  departmentHeadcounts: DepartmentHeadcount[];
  recentPendingLeaves: LeaveRequestResponse[];
  recentAttendance: AttendanceResponse[];
}

export type AnalyticsChartKey =
  'department-headcount' | 'attendance-trend' | 'leave-status' | 'leave-utilization';

export interface DepartmentHeadcountRow {
  departmentCode: string;
  departmentName: string;
  activeCount: number;
  inactiveCount: number;
}

export interface DailyAttendanceRow {
  date: string;
  present: number;
  late: number;
  halfDay: number;
  onLeave: number;
  absent: number;
  total: number;
}

export interface LeaveStatusRow {
  status: string;
  requestCount: number;
  totalDays: number;
}

export interface LeaveUtilizationRow {
  leaveCode: string;
  leaveName: string;
  annualQuotaPerEmployee: number;
  approvedDays: number;
  pendingDays: number;
  requestCount: number;
}

export interface AnalyticsOverviewResponse {
  year: number;
  month: number;
  totalEmployees: number;
  activeEmployees: number;
  totalLeaveRequests: number;
  totalLeaveDaysRequested: number;
  attendanceRecordsInMonth: number;
  attendanceRatePercent: number;
  departmentBreakdown: DepartmentHeadcountRow[];
  attendanceDailyTrend: DailyAttendanceRow[];
  leaveStatusBreakdown: LeaveStatusRow[];
  leaveTypeUtilization: LeaveUtilizationRow[];
}
