package com.company.hr;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.matchesPattern;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LeaveAttendanceApiApplicationTests {
    private static final String DEPARTMENTS = "/api/departments";
    private static final String EMPLOYEES = "/api/employees";
    private static final String LEAVE_TYPES = "/api/leave-types";
    private static final String LEAVE_REQUESTS = "/api/leave-requests";
    private static final String ATTENDANCE = "/api/attendance";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @BeforeEach
    void clearData() {
        jdbc.update("DELETE FROM attendance");
        jdbc.update("DELETE FROM leave_requests");
        jdbc.update("DELETE FROM employees");
        jdbc.update("DELETE FROM leave_types");
        jdbc.update("DELETE FROM departments");
    }

    @Test
    void createsDepartmentAndEmployeeAndReturnsTheirAssociation() throws Exception {
        long department = createDepartment("ENG", "Engineering");
        long employee = createEmployee(department, "EMP-001");

        mvc.perform(get(EMPLOYEES + "/{id}", employee))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.departmentId").value(department))
                .andExpect(jsonPath("$.departmentCode").value("ENG"))
                .andExpect(jsonPath("$.departmentName").value("Engineering"))
                .andExpect(jsonPath("$.joiningDate").value("2024-06-17"))
                .andExpect(jsonPath("$.status").value("ACTIVE"));
        mvc.perform(get(EMPLOYEES).param("search", "IVA rao")
                        .param("departmentId", Long.toString(department)).param("status", "ACTIVE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].employeeId").value(employee));
        mvc.perform(get(DEPARTMENTS).param("search", "gineer").param("active", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].employeeCount").value(1));
        mvc.perform(delete(DEPARTMENTS + "/{id}", department)).andExpect(status().isConflict());
    }

    @Test
    void calculatesInclusiveLeaveDaysAndEnforcesReviewTransitions() throws Exception {
        long employee = createEmployee(createDepartment("ENG", "Engineering"), "EMP-001");
        long type = createLeaveType(12);
        long approved = id(submitLeave(employee, type, "2026-12-10", "2026-12-12")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.fromDate").value("2026-12-10"))
                .andExpect(jsonPath("$.totalDays").value(3))
                .andExpect(jsonPath("$.employeeName").value("Iva Rao"))
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn(), "leaveRequestId");

        review(approved, "APPROVED").andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"))
                .andExpect(jsonPath("$.reviewedBy").value("HR Coordinator"))
                .andExpect(jsonPath("$.reviewRemarks").value("Reviewed by HR."));
        mvc.perform(delete(LEAVE_REQUESTS + "/{id}", approved)).andExpect(status().isConflict());
        review(approved, "REJECTED").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.status").isString());
        review(approved, "CANCELLED").andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        long rejected = createLeave(employee, type, "2026-12-10", "2026-12-10");
        review(rejected, "REJECTED").andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));
        mvc.perform(get(LEAVE_REQUESTS).param("employeeId", Long.toString(employee))
                        .param("leaveTypeId", Long.toString(type)).param("status", "REJECTED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].leaveRequestId").value(rejected));
        mvc.perform(delete(LEAVE_REQUESTS + "/{id}", rejected)).andExpect(status().isConflict());
        mvc.perform(delete(LEAVE_REQUESTS + "/{id}", approved)).andExpect(status().isNoContent());
        long pending = createLeave(employee, type, "2026-12-10", "2026-12-10");
        mvc.perform(delete(LEAVE_REQUESTS + "/{id}", pending)).andExpect(status().isNoContent());
        mvc.perform(delete(EMPLOYEES + "/{id}", employee)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(
                        "Cannot delete employee with leave or attendance history. Deactivate instead."));
    }

    @Test
    void rejectsOverlappingLeaveAndExcludesTheEditedRequest() throws Exception {
        long employee = createEmployee(createDepartment("ENG", "Engineering"), "EMP-001");
        long type = createLeaveType(12);
        long request = createLeave(employee, type, "2026-12-10", "2026-12-12");

        submitLeave(employee, type, "2026-12-12", "2026-12-14")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.timestamp", matchesPattern("[0-9]{4}-.*Z")))
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"))
                .andExpect(jsonPath("$.message").value("Overlapping leave request exists for 2026-12-10 to 2026-12-12"))
                .andExpect(jsonPath("$.path").value(LEAVE_REQUESTS))
                .andExpect(jsonPath("$.fieldErrors.fromDate").value("Overlaps existing leave request"));
        mvc.perform(put(LEAVE_REQUESTS + "/{id}", request).contentType(MediaType.APPLICATION_JSON).content("""
                {"leaveTypeId":%d,"fromDate":"2026-12-11","toDate":"2026-12-14","reason":"Travel date changed"}
                """.formatted(type)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalDays").value(4))
                .andExpect(jsonPath("$.employeeId").value(employee));
        review(request, "APPROVED").andExpect(status().isOk());
        submitLeave(employee, type, "2026-12-14", "2026-12-14").andExpect(status().isConflict());
    }

    @Test
    void rejectsDuplicateAttendanceAndCorrectsOnlyUniqueRecords() throws Exception {
        long employee = createEmployee(createDepartment("ENG", "Engineering"), "EMP-001");
        String body = """
                {"employeeId":%d,"attendanceDate":"2026-12-07","checkIn":"09:05","checkOut":"17:30:05",
                 "attendanceStatus":"PRESENT"}
                """.formatted(employee);
        long first = id(postJson(ATTENDANCE, body).andExpect(status().isCreated())
                .andExpect(jsonPath("$.checkIn").value("09:05:00"))
                .andExpect(jsonPath("$.checkOut").value("17:30:05")).andReturn(), "attendanceId");

        postJson(ATTENDANCE, body).andExpect(status().isConflict())
                .andExpect(jsonPath("$.fieldErrors.attendanceDate").isString());
        long second = recordAttendance(employee, "2026-12-08", "PRESENT");
        mvc.perform(put(ATTENDANCE + "/{id}", second).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict());
        mvc.perform(put(ATTENDANCE + "/{id}", first).contentType(MediaType.APPLICATION_JSON)
                        .content(body.replace("PRESENT", "LATE")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attendanceStatus").value("LATE"));
        postJson(ATTENDANCE, """
                {"employeeId":%d,"attendanceDate":"2026-12-09","checkIn":"17:30","checkOut":"09:00",
                 "attendanceStatus":"PRESENT"}
                """.formatted(employee)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.checkOut").isString());
        mvc.perform(get(ATTENDANCE).param("date", "2026-12-07").param("fromDate", "2026-12-01")
                        .param("toDate", "2026-12-31").param("status", "LATE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].checkOut").value("17:30:05"));
        mvc.perform(delete(ATTENDANCE + "/{id}", second)).andExpect(status().isNoContent());
        mvc.perform(delete(EMPLOYEES + "/{id}", employee)).andExpect(status().isConflict());
    }

    @Test
    void summarizesMonthlyAttendanceAndLeaveBalanceAndDeletesEmployeesWithoutHistory() throws Exception {
        long department = createDepartment("ENG", "Engineering");
        long employee = createEmployee(department, "EMP-001");
        long withoutHistory = createEmployee(department, "EMP-002");
        long type = createLeaveType(12);
        long approved = createLeave(employee, type, "2026-12-10", "2026-12-12");
        review(approved, "APPROVED").andExpect(status().isOk());
        createLeave(employee, type, "2026-12-15", "2026-12-15");
        recordAttendance(employee, "2026-11-30", "PRESENT");
        recordAttendance(employee, "2026-12-01", "PRESENT");
        recordAttendance(employee, "2026-12-02", "ABSENT");
        recordAttendance(employee, "2026-12-03", "HALF_DAY");
        recordAttendance(employee, "2026-12-04", "LATE");
        recordAttendance(employee, "2026-12-10", "ON_LEAVE");

        mvc.perform(get(ATTENDANCE + "/monthly").param("employeeId", Long.toString(employee))
                        .param("year", "2026").param("month", "12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.employeeId").value(employee))
                .andExpect(jsonPath("$.records[0].attendanceDate").value("2026-12-01"))
                .andExpect(jsonPath("$.presentDays").value(1))
                .andExpect(jsonPath("$.absentDays").value(1))
                .andExpect(jsonPath("$.halfDays").value(1))
                .andExpect(jsonPath("$.onLeaveDays").value(1))
                .andExpect(jsonPath("$.lateDays").value(1))
                .andExpect(jsonPath("$.totalMarked").value(5));
        mvc.perform(get(EMPLOYEES + "/{id}/summary", employee).param("year", "2026").param("month", "12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.employee.employeeId").value(employee))
                .andExpect(jsonPath("$.leaveBalances[0].annualQuota").value(12))
                .andExpect(jsonPath("$.leaveBalances[0].usedDays").value(3))
                .andExpect(jsonPath("$.leaveBalances[0].remainingDays").value(9))
                .andExpect(jsonPath("$.recentLeaves", hasSize(2)))
                .andExpect(jsonPath("$.monthlyAttendance", hasSize(5)))
                .andExpect(jsonPath("$.attendanceTotals.halfDay").value(1))
                .andExpect(jsonPath("$.attendanceTotals.totalRecords").value(5));
        mvc.perform(delete(EMPLOYEES + "/{id}", employee)).andExpect(status().isConflict());
        mvc.perform(delete(EMPLOYEES + "/{id}", withoutHistory)).andExpect(status().isNoContent());
        mvc.perform(get(EMPLOYEES + "/{id}", withoutHistory)).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.fieldErrors").isMap());
    }

    @Test
    void countsCrossYearLeaveByCalendarYearAndRechecksQuotaAtApproval() throws Exception {
        long employee = createEmployee(createDepartment("ENG", "Engineering"), "EMP-001");
        long type = createLeaveType(3);
        long acrossYears = createLeave(employee, type, "2026-12-30", "2027-01-02");
        long waiting = createLeave(employee, type, "2027-01-05", "2027-01-06");

        review(acrossYears, "APPROVED").andExpect(status().isOk())
                .andExpect(jsonPath("$.totalDays").value(4));
        review(waiting, "APPROVED").andExpect(status().isBadRequest());
        submitLeave(employee, type, "2027-01-08", "2027-01-09").andExpect(status().isBadRequest());
        for (String year : new String[]{"2026", "2027"}) {
            mvc.perform(get(EMPLOYEES + "/{id}/summary", employee).param("year", year).param("month", "1"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.leaveBalances[0].usedDays").value(2))
                    .andExpect(jsonPath("$.leaveBalances[0].remainingDays").value(1));
        }
    }

    @Test
    void buildsDashboardForTheRequestedDate() throws Exception {
        long engineering = createDepartment("ENG", "Engineering");
        long operations = createDepartment("OPS", "Operations");
        long first = createEmployee(engineering, "EMP-001");
        long second = createEmployee(engineering, "EMP-002");
        long inactive = createEmployee(operations, "EMP-003");
        long type = createLeaveType(12);
        mvc.perform(patch(DEPARTMENTS + "/{id}/status", operations).param("active", "false"))
                .andExpect(status().isOk());
        mvc.perform(patch(EMPLOYEES + "/{id}/status", inactive).param("status", "INACTIVE"))
                .andExpect(status().isOk());

        long approved = createLeave(second, type, "2026-11-30", "2026-12-02");
        review(approved, "APPROVED").andExpect(status().isOk());
        long pending = createLeave(first, type, "2026-12-10", "2026-12-10");
        recordAttendance(first, "2026-12-01", "PRESENT");
        recordAttendance(second, "2026-12-01", "ON_LEAVE");
        recordAttendance(first, "2026-12-02", "PRESENT");

        mvc.perform(get("/api/dashboard/summary").param("date", "2026-12-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalDepartments").value(2))
                .andExpect(jsonPath("$.activeDepartments").value(1))
                .andExpect(jsonPath("$.totalEmployees").value(3))
                .andExpect(jsonPath("$.activeEmployees").value(2))
                .andExpect(jsonPath("$.inactiveEmployees").value(1))
                .andExpect(jsonPath("$.pendingLeaveRequests").value(1))
                .andExpect(jsonPath("$.approvedLeavesThisMonth").value(1))
                .andExpect(jsonPath("$.todayAttendanceCount").value(2))
                .andExpect(jsonPath("$.todayPresentCount").value(1))
                .andExpect(jsonPath("$.todayAbsentCount").value(0))
                .andExpect(jsonPath("$.todayOnLeaveCount").value(1))
                .andExpect(jsonPath("$.departmentHeadcounts[0].activeEmployees").value(2))
                .andExpect(jsonPath("$.departmentHeadcounts[1].activeEmployees").value(0))
                .andExpect(jsonPath("$.recentPendingLeaves[0].leaveRequestId").value(pending))
                .andExpect(jsonPath("$.recentAttendance", hasSize(2)))
                .andExpect(jsonPath("$.recentAttendance[0].attendanceDate").value("2026-12-01"));
    }

    @Test
    void validatesLeaveEligibilityAndPreservesReferencedLeaveTypes() throws Exception {
        long employee = createEmployee(createDepartment("ENG", "Engineering"), "EMP-001");
        long type = createLeaveType(12);
        long pending = createLeave(employee, type, "2026-12-10", "2026-12-12");
        mvc.perform(delete(LEAVE_TYPES + "/{id}", type)).andExpect(status().isConflict());
        submitLeave(employee, type, "2026-12-16", "2026-12-15").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.toDate").isString());
        mvc.perform(patch(LEAVE_TYPES + "/{id}/status", type).param("active", "false"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));
        submitLeave(employee, type, "2026-12-15", "2026-12-15").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.leaveTypeId").isString());
        mvc.perform(get(LEAVE_TYPES).param("search", "annual").param("active", "false"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].leaveTypeId").value(type));
        mvc.perform(patch(EMPLOYEES + "/{id}/status", employee).param("status", "INACTIVE"))
                .andExpect(status().isOk());
        submitLeave(employee, type, "2026-12-15", "2026-12-15").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.employeeId").isString());
        mvc.perform(delete(LEAVE_REQUESTS + "/{id}", pending)).andExpect(status().isNoContent());
        mvc.perform(delete(LEAVE_TYPES + "/{id}", type)).andExpect(status().isNoContent());
    }

    @Test
    void reportsValidationAndDataIntegrityErrorsInTheContractShape() throws Exception {
        createDepartment("ENG", "Engineering");

        postJson(DEPARTMENTS, """
                {"departmentName":""}
                """).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.fieldErrors.departmentCode").isString())
                .andExpect(jsonPath("$.fieldErrors.departmentName").isString());
        postJson(DEPARTMENTS, """
                {"departmentCode":"ENG","departmentName":"Duplicate"}
                """).andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.path").value(DEPARTMENTS))
                .andExpect(jsonPath("$.fieldErrors").isMap());
        mvc.perform(get(ATTENDANCE + "/monthly").param("employeeId", "1").param("year", "2026"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.month").isString());
        mvc.perform(get(ATTENDANCE).param("date", "invalid"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.date").isString());
    }

    @Test
    void allowsCorsFromBothLocalAngularOrigins() throws Exception {
        for (String origin : new String[]{"http://localhost:4200", "http://127.0.0.1:4200"}) {
            mvc.perform(options(LEAVE_REQUESTS + "/1/status").header("Origin", origin)
                            .header("Access-Control-Request-Method", "PATCH"))
                    .andExpect(status().isOk())
                    .andExpect(header().string("Access-Control-Allow-Origin", origin));
        }
    }

    @Test
    void returnsAnalyticsOverviewAndRendersMatplotlibCharts() throws Exception {
        long dept = createDepartment("ENG", "Engineering");
        long emp = createEmployee(dept, "EMP-001");
        long type = createLeaveType(18);
        long leaveId = createLeave(emp, type, "2026-12-10", "2026-12-12");
        review(leaveId, "APPROVED").andExpect(status().isOk());
        recordAttendance(emp, "2026-12-07", "PRESENT");

        mvc.perform(get("/api/analytics/overview").param("year", "2026").param("month", "12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalEmployees").value(1))
                .andExpect(jsonPath("$.activeEmployees").value(1))
                .andExpect(jsonPath("$.totalLeaveRequests").value(1))
                .andExpect(jsonPath("$.totalLeaveDaysRequested").value(3))
                .andExpect(jsonPath("$.attendanceRecordsInMonth").value(1))
                .andExpect(jsonPath("$.attendanceRatePercent").value(100.0))
                .andExpect(jsonPath("$.departmentBreakdown", hasSize(1)))
                .andExpect(jsonPath("$.attendanceDailyTrend", hasSize(1)));

        for (String chartKey : new String[]{
                "department-headcount", "attendance-trend", "leave-status", "leave-utilization"}) {
            MvcResult res = mvc.perform(get("/api/analytics/charts/{chartKey}", chartKey)
                            .param("year", "2026").param("month", "12"))
                    .andExpect(status().isOk())
                    .andExpect(header().string("Content-Type", MediaType.IMAGE_PNG_VALUE))
                    .andReturn();
            byte[] png = res.getResponse().getContentAsByteArray();
            assertTrue(png.length > 500, "Expected non-empty PNG for " + chartKey);
            assertEquals((byte) 0x89, png[0]);
            assertEquals((byte) 'P', png[1]);
            assertEquals((byte) 'N', png[2]);
            assertEquals((byte) 'G', png[3]);
        }

        mvc.perform(get("/api/analytics/charts/invalid-chart"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.chart").isString());
    }

    @Test
    void forwardsAngularRoutesToIndexHtml() throws Exception {
        for (String route : new String[]{"/dashboard", "/employees", "/analytics"}) {
            mvc.perform(get(route))
                    .andExpect(status().isOk())
                    .andExpect(forwardedUrl("/index.html"));
        }
    }

    private long createDepartment(String code, String name) throws Exception {
        return id(postJson(DEPARTMENTS, """
                {"departmentCode":"%s","departmentName":"%s","location":"Bengaluru"}
                """.formatted(code, name)).andExpect(status().isCreated()).andReturn(), "departmentId");
    }

    private long createEmployee(long departmentId, String code) throws Exception {
        return id(postJson(EMPLOYEES, """
                {"employeeCode":"%s","firstName":"Iva","lastName":"Rao","email":"%s@example.com",
                 "designation":"Engineer","joiningDate":"2024-06-17","departmentId":%d}
                """.formatted(code, code, departmentId)).andExpect(status().isCreated()).andReturn(), "employeeId");
    }

    private long createLeaveType(int quota) throws Exception {
        return id(postJson(LEAVE_TYPES, """
                {"leaveCode":"AL","leaveName":"Annual Leave","annualQuota":%d}
                """.formatted(quota)).andExpect(status().isCreated()).andReturn(), "leaveTypeId");
    }

    private long createLeave(long employee, long type, String from, String to) throws Exception {
        return id(submitLeave(employee, type, from, to).andExpect(status().isCreated()).andReturn(), "leaveRequestId");
    }

    private ResultActions submitLeave(long employee, long type, String from, String to) throws Exception {
        return postJson(LEAVE_REQUESTS, """
                {"employeeId":%d,"leaveTypeId":%d,"fromDate":"%s","toDate":"%s","reason":"Personal plans"}
                """.formatted(employee, type, from, to));
    }

    private ResultActions review(long id, String status) throws Exception {
        return mvc.perform(patch(LEAVE_REQUESTS + "/{id}/status", id).contentType(MediaType.APPLICATION_JSON).content("""
                {"status":"%s","reviewedBy":"HR Coordinator","reviewRemarks":"Reviewed by HR."}
                """.formatted(status)));
    }

    private long recordAttendance(long employee, String date, String status) throws Exception {
        return id(postJson(ATTENDANCE, """
                {"employeeId":%d,"attendanceDate":"%s","attendanceStatus":"%s"}
                """.formatted(employee, date, status)).andExpect(status().isCreated()).andReturn(), "attendanceId");
    }

    private ResultActions postJson(String url, String body) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private static long id(MvcResult result, String field) throws Exception {
        Number value = JsonPath.read(result.getResponse().getContentAsString(), "$." + field);
        return value.longValue();
    }
}
