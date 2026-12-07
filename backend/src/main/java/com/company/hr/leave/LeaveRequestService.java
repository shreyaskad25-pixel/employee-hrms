package com.company.hr.leave;

import com.company.hr.common.BadRequestException;
import com.company.hr.common.ConflictException;
import com.company.hr.common.DateRange;
import com.company.hr.common.ResourceNotFoundException;
import com.company.hr.employee.Employee;
import com.company.hr.employee.EmployeeRepository;
import com.company.hr.employee.EmployeeStatus;
import com.company.hr.leave.LeaveRequestDtos.LeaveRequestInput;
import com.company.hr.leave.LeaveRequestDtos.LeaveRequestResponse;
import com.company.hr.leave.LeaveRequestDtos.LeaveStatusRequest;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class LeaveRequestService {
    private static final Set<LeaveStatus> OVERLAP_STATUSES = EnumSet.of(LeaveStatus.PENDING, LeaveStatus.APPROVED);

    private final LeaveRequestRepository leaveRequests;
    private final LeaveTypeRepository leaveTypes;
    private final EmployeeRepository employees;

    public LeaveRequestService(LeaveRequestRepository leaveRequests, LeaveTypeRepository leaveTypes,
                                EmployeeRepository employees) {
        this.leaveRequests = leaveRequests;
        this.leaveTypes = leaveTypes;
        this.employees = employees;
    }

    public List<LeaveRequestResponse> list(Long employeeId, LeaveStatus status, Long leaveTypeId) {
        return leaveRequests.findFiltered(employeeId, status, leaveTypeId).stream()
                .map(LeaveRequestResponse::from)
                .toList();
    }

    public LeaveRequestResponse get(long id) {
        return LeaveRequestResponse.from(find(id));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public LeaveRequestResponse create(LeaveRequestInput input) {
        Long employeeId = input.employeeId();
        if (employeeId == null) {
            throw new BadRequestException("employeeId", "Employee ID is required.");
        }
        Employee employee = employees.findForUpdate(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee", employeeId));
        LeaveRequest request = new LeaveRequest(employee);
        apply(request, input);
        return LeaveRequestResponse.from(leaveRequests.save(request));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public LeaveRequestResponse update(long id, LeaveRequestInput input) {
        LeaveRequest request = findForUpdate(id);
        if (request.getStatus() != LeaveStatus.PENDING) {
            throw new BadRequestException("Only pending leave requests can be updated.");
        }
        if (input.employeeId() != null && !input.employeeId().equals(request.getEmployee().getEmployeeId())) {
            throw new BadRequestException("employeeId", "The employee on a leave request cannot be changed.");
        }
        apply(request, input);
        return LeaveRequestResponse.from(request);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public LeaveRequestResponse updateStatus(long id, LeaveStatusRequest input) {
        LeaveRequest request = findForUpdate(id);
        LeaveStatus next = input.status();
        boolean validTransition = switch (request.getStatus()) {
            case PENDING -> next == LeaveStatus.APPROVED || next == LeaveStatus.REJECTED || next == LeaveStatus.CANCELLED;
            case APPROVED -> next == LeaveStatus.CANCELLED;
            case REJECTED, CANCELLED -> false;
        };
        if (!validTransition) {
            throw new BadRequestException("status", "Cannot change leave status from " + request.getStatus() + " to " + next + ".");
        }
        if (next == LeaveStatus.APPROVED) {
            validateQuota(request.getEmployee(), request.getLeaveType(),
                    new DateRange(request.getFromDate(), request.getToDate()));
        }
        request.review(next, input.reviewedBy(), input.reviewRemarks());
        return LeaveRequestResponse.from(request);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void delete(long id) {
        LeaveRequest request = findForUpdate(id);
        if (request.getStatus() != LeaveStatus.PENDING && request.getStatus() != LeaveStatus.CANCELLED) {
            throw new ConflictException("Only pending or cancelled leave requests can be deleted.");
        }
        leaveRequests.delete(request);
    }

    private void apply(LeaveRequest request, LeaveRequestInput input) {
        Employee employee = request.getEmployee();
        if (employee.getStatus() != EmployeeStatus.ACTIVE) {
            throw new BadRequestException("employeeId", "Leave requests require an active employee.");
        }
        LeaveType leaveType = leaveTypes.findById(input.leaveTypeId())
                .orElseThrow(() -> new ResourceNotFoundException("Leave type", input.leaveTypeId()));
        if (!leaveType.isActive()) {
            throw new BadRequestException("leaveTypeId", "Leave requests require an active leave type.");
        }
        if (input.toDate().isBefore(input.fromDate())) {
            throw new BadRequestException("toDate", "End date must be on or after the start date.");
        }
        if (input.fromDate().getYear() < 1000 || input.toDate().getYear() > 9999) {
            throw new BadRequestException("Leave dates must be within the MySQL DATE range (1000 to 9999).");
        }
        DateRange requested = new DateRange(input.fromDate(), input.toDate());
        List<LeaveRequest> overlaps = leaveRequests.findOverlaps(employee.getEmployeeId(), OVERLAP_STATUSES,
                requested.from(), requested.to(), request.getLeaveRequestId());
        if (!overlaps.isEmpty()) {
            LeaveRequest overlap = overlaps.getFirst();
            throw new ConflictException("Overlapping leave request exists for " + overlap.getFromDate() + " to "
                    + overlap.getToDate(), Map.of("fromDate", "Overlaps existing leave request"));
        }
        validateQuota(employee, leaveType, requested);
        request.update(leaveType, requested.from(), requested.to(), requested.days(), input.reason());
    }

    private void validateQuota(Employee employee, LeaveType leaveType, DateRange requested) {
        int firstYear = requested.from().getYear();
        int lastYear = requested.to().getYear();
        List<DateRange> approvedPeriods = leaveRequests.findApprovedInPeriod(employee.getEmployeeId(),
                        leaveType.getLeaveTypeId(), DateRange.year(firstYear).from(), DateRange.year(lastYear).to())
                .stream().map(leave -> new DateRange(leave.getFromDate(), leave.getToDate())).toList();
        for (int year = firstYear; year <= lastYear; year++) {
            DateRange yearPeriod = DateRange.year(year);
            int usedDays = approvedPeriods.stream().mapToInt(period -> period.overlappingDays(yearPeriod)).sum();
            if (requested.overlappingDays(yearPeriod) > leaveType.getAnnualQuota() - usedDays) {
                throw new BadRequestException("Leave request exceeds the annual quota for " + leaveType.getLeaveName()
                        + " in " + year + ".");
            }
        }
    }

    private LeaveRequest find(long id) {
        return leaveRequests.findById(id).orElseThrow(() -> new ResourceNotFoundException("Leave request", id));
    }

    private LeaveRequest findForUpdate(long id) {
        // Acquire the same employee lock for every leave write so quotas and overlaps reflect committed changes.
        long employeeId = leaveRequests.findEmployeeIdByLeaveRequestId(id)
                .orElseThrow(() -> new ResourceNotFoundException("Leave request", id));
        employees.findForUpdate(employeeId).orElseThrow(() -> new ResourceNotFoundException("Leave request", id));
        return find(id);
    }
}
