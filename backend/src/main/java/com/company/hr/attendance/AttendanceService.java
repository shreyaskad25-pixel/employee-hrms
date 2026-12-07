package com.company.hr.attendance;

import com.company.hr.attendance.AttendanceDtos.AttendanceRequest;
import com.company.hr.attendance.AttendanceDtos.AttendanceResponse;
import com.company.hr.attendance.AttendanceDtos.AttendanceTotals;
import com.company.hr.attendance.AttendanceDtos.MonthlyAttendanceResponse;
import com.company.hr.common.BadRequestException;
import com.company.hr.common.ConflictException;
import com.company.hr.common.DateRange;
import com.company.hr.common.ResourceNotFoundException;
import com.company.hr.employee.Employee;
import com.company.hr.employee.EmployeeRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AttendanceService {
    private final AttendanceRepository attendance;
    private final EmployeeRepository employees;

    public AttendanceService(AttendanceRepository attendance, EmployeeRepository employees) {
        this.attendance = attendance;
        this.employees = employees;
    }

    public List<AttendanceResponse> list(
            Long employeeId, LocalDate date, LocalDate fromDate, LocalDate toDate, AttendanceStatus status) {
        return attendance.findFiltered(employeeId, date, fromDate, toDate, status).stream()
                .map(AttendanceResponse::from)
                .toList();
    }

    public AttendanceResponse get(long id) {
        return AttendanceResponse.from(attendance.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Attendance record", id)));
    }

    public MonthlyAttendanceResponse getMonthly(long employeeId, int year, int month) {
        DateRange period = DateRange.month(year, month);
        Employee employee = employees.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee", employeeId));
        List<AttendanceResponse> records = getMonthlyRecords(employeeId, period);
        AttendanceTotals totals = AttendanceTotals.from(records);
        return new MonthlyAttendanceResponse(employeeId, employee.getEmployeeCode(), employee.getFullName(),
                employee.getDepartment().getDepartmentName(), year, month, records, totals.present(), totals.absent(),
                totals.halfDay(), totals.onLeave(), totals.late(), totals.totalRecords());
    }

    public List<AttendanceResponse> getMonthlyRecords(long employeeId, DateRange period) {
        return attendance.findByEmployee_EmployeeIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(
                        employeeId, period.from(), period.to()).stream()
                .map(AttendanceResponse::from)
                .toList();
    }

    @Transactional
    public AttendanceResponse create(AttendanceRequest request) {
        Employee employee = findEmployeeForUpdate(request.employeeId());
        Attendance record = new Attendance();
        apply(record, employee, request);
        return AttendanceResponse.from(attendance.save(record));
    }

    @Transactional
    public AttendanceResponse update(long id, AttendanceRequest request) {
        Employee employee = findEmployeeForUpdate(request.employeeId());
        Attendance record = findForUpdate(id);
        apply(record, employee, request);
        return AttendanceResponse.from(record);
    }

    @Transactional
    public void delete(long id) {
        attendance.delete(findForUpdate(id));
    }

    private void apply(Attendance record, Employee employee, AttendanceRequest request) {
        if (request.checkIn() != null && request.checkOut() != null && request.checkOut().isBefore(request.checkIn())) {
            throw new BadRequestException("checkOut", "Check-out cannot be before check-in.");
        }
        if (attendance.findMarkedId(employee.getEmployeeId(), request.attendanceDate())
                .filter(markedId -> !markedId.equals(record.getAttendanceId()))
                .isPresent()) {
            throw new ConflictException("Attendance is already recorded for this employee on " + request.attendanceDate(),
                    Map.of("attendanceDate", "Already recorded for this employee."));
        }
        record.update(employee, request.attendanceDate(), request.checkIn(), request.checkOut(),
                request.attendanceStatus(), request.remarks());
    }

    private Employee findEmployeeForUpdate(long id) {
        return employees.findForUpdate(id).orElseThrow(() -> new ResourceNotFoundException("Employee", id));
    }

    private Attendance findForUpdate(long id) {
        return attendance.findForUpdate(id).orElseThrow(() -> new ResourceNotFoundException("Attendance record", id));
    }
}
