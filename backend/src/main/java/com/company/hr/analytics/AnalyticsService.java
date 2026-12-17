package com.company.hr.analytics;

import com.company.hr.analytics.AnalyticsDtos.AnalyticsOverviewResponse;
import com.company.hr.analytics.AnalyticsDtos.DailyAttendanceRow;
import com.company.hr.analytics.AnalyticsDtos.DepartmentHeadcountRow;
import com.company.hr.analytics.AnalyticsDtos.LeaveStatusRow;
import com.company.hr.analytics.AnalyticsDtos.LeaveUtilizationRow;
import com.company.hr.attendance.Attendance;
import com.company.hr.attendance.AttendanceRepository;
import com.company.hr.attendance.AttendanceStatus;
import com.company.hr.common.BadRequestException;
import com.company.hr.common.DateRange;
import com.company.hr.department.DepartmentRepository;
import com.company.hr.employee.EmployeeRepository;
import com.company.hr.employee.EmployeeRepository.DepartmentEmployeeCount;
import com.company.hr.employee.EmployeeStatus;
import com.company.hr.leave.LeaveRequest;
import com.company.hr.leave.LeaveRequestRepository;
import com.company.hr.leave.LeaveStatus;
import com.company.hr.leave.LeaveTypeRepository;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

@Service
@Transactional(readOnly = true)
public class AnalyticsService {
    private static final Set<String> SUPPORTED_CHARTS = Set.of(
            "department-headcount",
            "attendance-trend",
            "leave-status",
            "leave-utilization");
    private static final Set<String> SUPPORTED_FORMATS = Set.of("png", "svg");
    private static final int MAX_CACHE_ENTRIES = 24;

    private final Semaphore renderLock = new Semaphore(1, true);
    private final Map<ChartCacheKey, byte[]> chartCache = new ConcurrentHashMap<>();

    private record ChartCacheKey(String chartKey, String format, AnalyticsOverviewResponse overview) {
    }

    private final DepartmentRepository departments;
    private final EmployeeRepository employees;
    private final LeaveTypeRepository leaveTypes;
    private final LeaveRequestRepository leaveRequests;
    private final AttendanceRepository attendance;
    private final ObjectMapper objectMapper;
    private final String pythonBinOverride;
    private final String scriptPathOverride;

    public AnalyticsService(
            DepartmentRepository departments,
            EmployeeRepository employees,
            LeaveTypeRepository leaveTypes,
            LeaveRequestRepository leaveRequests,
            AttendanceRepository attendance,
            ObjectMapper objectMapper,
            @Value("${analytics.python-bin:}") String pythonBinOverride,
            @Value("${analytics.script-path:}") String scriptPathOverride) {
        this.departments = departments;
        this.employees = employees;
        this.leaveTypes = leaveTypes;
        this.leaveRequests = leaveRequests;
        this.attendance = attendance;
        this.objectMapper = objectMapper;
        this.pythonBinOverride = pythonBinOverride;
        this.scriptPathOverride = scriptPathOverride;
    }

    public AnalyticsOverviewResponse getOverview(Integer year, Integer month) {
        LocalDate now = LocalDate.now();
        int targetYear = year == null ? now.getYear() : year;
        int targetMonth = month == null ? now.getMonthValue() : month;
        DateRange monthRange = DateRange.month(targetYear, targetMonth);
        DateRange yearRange = DateRange.year(targetYear);

        Map<Long, Long> activeByDept = toCountMap(employees.countByDepartment(EmployeeStatus.ACTIVE));
        Map<Long, Long> inactiveByDept = toCountMap(employees.countByDepartment(EmployeeStatus.INACTIVE));
        List<DepartmentHeadcountRow> departmentBreakdown = departments.findAllByOrderByDepartmentCodeAsc().stream()
                .map(dept -> new DepartmentHeadcountRow(
                        dept.getDepartmentCode(),
                        dept.getDepartmentName(),
                        activeByDept.getOrDefault(dept.getDepartmentId(), 0L),
                        inactiveByDept.getOrDefault(dept.getDepartmentId(), 0L)))
                .toList();

        List<Attendance> monthlyAttendance = attendance.findFiltered(
                null, null, monthRange.from(), monthRange.to(), null);
        Map<LocalDate, Map<AttendanceStatus, Long>> dailyMap = new TreeMap<>();
        double weightedPresent = 0.0;
        for (Attendance row : monthlyAttendance) {
            dailyMap.computeIfAbsent(row.getAttendanceDate(), ignored -> new EnumMap<>(AttendanceStatus.class))
                    .merge(row.getAttendanceStatus(), 1L, Long::sum);
            weightedPresent += switch (row.getAttendanceStatus()) {
                case PRESENT, LATE -> 1.0;
                case HALF_DAY -> 0.5;
                case ON_LEAVE, ABSENT -> 0.0;
            };
        }
        List<DailyAttendanceRow> attendanceDailyTrend = dailyMap.entrySet().stream()
                .map(entry -> {
                    Map<AttendanceStatus, Long> counts = entry.getValue();
                    long present = counts.getOrDefault(AttendanceStatus.PRESENT, 0L);
                    long late = counts.getOrDefault(AttendanceStatus.LATE, 0L);
                    long halfDay = counts.getOrDefault(AttendanceStatus.HALF_DAY, 0L);
                    long onLeave = counts.getOrDefault(AttendanceStatus.ON_LEAVE, 0L);
                    long absent = counts.getOrDefault(AttendanceStatus.ABSENT, 0L);
                    long total = present + late + halfDay + onLeave + absent;
                    return new DailyAttendanceRow(entry.getKey(), present, late, halfDay, onLeave, absent, total);
                })
                .toList();

        long attendanceTotal = monthlyAttendance.size();
        double attendanceRate = attendanceTotal == 0
                ? 0.0
                : Math.round((weightedPresent / attendanceTotal) * 1000.0) / 10.0;

        List<LeaveRequest> allLeaves = leaveRequests.findFiltered(null, null, null);
        List<LeaveRequest> yearLeaves = allLeaves.stream()
                .filter(leave -> new DateRange(leave.getFromDate(), leave.getToDate()).overlappingDays(yearRange) > 0)
                .toList();

        Map<LeaveStatus, Long> leaveCounts = new EnumMap<>(LeaveStatus.class);
        Map<LeaveStatus, Integer> leaveDays = new EnumMap<>(LeaveStatus.class);
        Map<Long, Integer> approvedDaysByType = new HashMap<>();
        Map<Long, Integer> pendingDaysByType = new HashMap<>();
        Map<Long, Long> requestsByType = new HashMap<>();

        int totalDaysInYear = 0;
        for (LeaveRequest req : yearLeaves) {
            int daysInYear = new DateRange(req.getFromDate(), req.getToDate()).overlappingDays(yearRange);
            leaveCounts.merge(req.getStatus(), 1L, Long::sum);
            leaveDays.merge(req.getStatus(), daysInYear, Integer::sum);
            totalDaysInYear += daysInYear;

            long typeId = req.getLeaveType().getLeaveTypeId();
            requestsByType.merge(typeId, 1L, Long::sum);
            if (req.getStatus() == LeaveStatus.APPROVED) {
                approvedDaysByType.merge(typeId, daysInYear, Integer::sum);
            } else if (req.getStatus() == LeaveStatus.PENDING) {
                pendingDaysByType.merge(typeId, daysInYear, Integer::sum);
            }
        }

        List<LeaveStatusRow> leaveStatusBreakdown = List.of(
                        LeaveStatus.APPROVED,
                        LeaveStatus.PENDING,
                        LeaveStatus.REJECTED,
                        LeaveStatus.CANCELLED)
                .stream()
                .map(status -> new LeaveStatusRow(
                        status.name(),
                        leaveCounts.getOrDefault(status, 0L),
                        leaveDays.getOrDefault(status, 0)))
                .toList();

        List<LeaveUtilizationRow> leaveTypeUtilization = leaveTypes.findAllByOrderByLeaveCodeAsc().stream()
                .map(type -> new LeaveUtilizationRow(
                        type.getLeaveCode(),
                        type.getLeaveName(),
                        type.getAnnualQuota(),
                        approvedDaysByType.getOrDefault(type.getLeaveTypeId(), 0),
                        pendingDaysByType.getOrDefault(type.getLeaveTypeId(), 0),
                        requestsByType.getOrDefault(type.getLeaveTypeId(), 0L)))
                .toList();

        long activeEmployees = employees.countByStatus(EmployeeStatus.ACTIVE);
        long totalEmployees = activeEmployees + employees.countByStatus(EmployeeStatus.INACTIVE);

        return new AnalyticsOverviewResponse(
                targetYear,
                targetMonth,
                totalEmployees,
                activeEmployees,
                yearLeaves.size(),
                totalDaysInYear,
                attendanceTotal,
                attendanceRate,
                departmentBreakdown,
                attendanceDailyTrend,
                leaveStatusBreakdown,
                leaveTypeUtilization);
    }

    public byte[] renderChart(String chartKey, Integer year, Integer month, String format) {
        if (!SUPPORTED_CHARTS.contains(chartKey)) {
            throw new BadRequestException("chart", "Unsupported chart '" + chartKey + "'.");
        }
        String fmt = format == null || format.isBlank() ? "png" : format.toLowerCase();
        if (!SUPPORTED_FORMATS.contains(fmt)) {
            throw new BadRequestException("format", "Unsupported format '" + fmt + "'. Use png or svg.");
        }

        AnalyticsOverviewResponse overview = getOverview(year, month);
        ChartCacheKey cacheKey = new ChartCacheKey(chartKey, fmt, overview);
        byte[] cached = chartCache.get(cacheKey);
        if (cached != null) {
            return cached;
        }

        String jsonPayload = objectMapper.writeValueAsString(overview);
        Path scriptPath = resolveScriptPath();
        byte[] rendered = invokeMatplotlibSerialized(scriptPath, chartKey, fmt, jsonPayload);
        if (chartCache.size() >= MAX_CACHE_ENTRIES) {
            chartCache.clear();
        }
        chartCache.put(cacheKey, rendered);
        return rendered;
    }

    private byte[] invokeMatplotlibSerialized(Path scriptPath, String chartKey, String format, String jsonPayload) {
        try {
            if (!renderLock.tryAcquire(30, TimeUnit.SECONDS)) {
                throw new IllegalStateException("Chart renderer is busy. Please retry.");
            }
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Matplotlib rendering was interrupted.", interrupted);
        }
        try {
            return invokeMatplotlib(scriptPath, chartKey, format, jsonPayload);
        } finally {
            renderLock.release();
        }
    }

    private Path resolveScriptPath() {
        if (scriptPathOverride != null && !scriptPathOverride.isBlank()) {
            Path custom = Path.of(scriptPathOverride).toAbsolutePath().normalize();
            if (Files.isRegularFile(custom)) {
                return custom;
            }
        }
        List<Path> candidates = List.of(
                Path.of("analytics", "generate_charts.py"),
                Path.of("..", "analytics", "generate_charts.py"));
        for (Path candidate : candidates) {
            Path normalized = candidate.toAbsolutePath().normalize();
            if (Files.isRegularFile(normalized)) {
                return normalized;
            }
        }
        throw new IllegalStateException("Matplotlib chart script analytics/generate_charts.py could not be located.");
    }

    private byte[] invokeMatplotlib(Path scriptPath, String chartKey, String format, String jsonPayload) {
        List<String> pythonCandidates = (pythonBinOverride != null && !pythonBinOverride.isBlank())
                ? List.of(pythonBinOverride)
                : List.of("python", "python3", "py");

        IOException lastLaunchError = null;
        for (String pythonBin : pythonCandidates) {
            ProcessBuilder builder = new ProcessBuilder(
                    pythonBin,
                    scriptPath.toString(),
                    "--chart",
                    chartKey,
                    "--format",
                    format);
            try {
                Process process = builder.start();
                try (OutputStream stdin = process.getOutputStream()) {
                    stdin.write(jsonPayload.getBytes(StandardCharsets.UTF_8));
                }

                ByteArrayOutputStream stderrBuffer = new ByteArrayOutputStream();
                Thread stderrReader = Thread.startVirtualThread(() -> {
                    try {
                        process.getErrorStream().transferTo(stderrBuffer);
                    } catch (IOException ignored) {
                    }
                });
                byte[] stdout = readAll(process.getInputStream());
                stderrReader.join(5000);
                boolean completed = process.waitFor(20, TimeUnit.SECONDS);
                if (!completed) {
                    process.destroyForcibly();
                    throw new IllegalStateException("Matplotlib chart rendering timed out.");
                }
                if (process.exitValue() != 0) {
                    String err = stderrBuffer.toString(StandardCharsets.UTF_8).strip();
                    throw new IllegalStateException("Matplotlib failed (" + process.exitValue() + "): " + err);
                }
                return stdout;
            } catch (IOException launchError) {
                lastLaunchError = launchError;
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException("Matplotlib rendering was interrupted.", interrupted);
            }
        }
        throw new IllegalStateException("Python executable not found for Matplotlib rendering.", lastLaunchError);
    }

    private static byte[] readAll(InputStream stream) throws IOException {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        stream.transferTo(buffer);
        return buffer.toByteArray();
    }

    private static Map<Long, Long> toCountMap(List<DepartmentEmployeeCount> rows) {
        return rows.stream().collect(
                Collectors.toMap(DepartmentEmployeeCount::getDepartmentId, DepartmentEmployeeCount::getEmployeeCount));
    }
}
