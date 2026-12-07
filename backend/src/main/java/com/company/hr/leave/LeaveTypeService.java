package com.company.hr.leave;

import com.company.hr.common.ConflictException;
import com.company.hr.common.ResourceNotFoundException;
import com.company.hr.leave.LeaveTypeDtos.LeaveTypeRequest;
import com.company.hr.leave.LeaveTypeDtos.LeaveTypeResponse;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class LeaveTypeService {
    private final LeaveTypeRepository leaveTypes;
    private final LeaveRequestRepository leaveRequests;

    public LeaveTypeService(LeaveTypeRepository leaveTypes, LeaveRequestRepository leaveRequests) {
        this.leaveTypes = leaveTypes;
        this.leaveRequests = leaveRequests;
    }

    public List<LeaveTypeResponse> list(String search, Boolean active) {
        String term = search == null || search.isBlank() ? null : search.strip().toLowerCase(Locale.ROOT);
        return leaveTypes.findFiltered(term, active).stream().map(LeaveTypeResponse::from).toList();
    }

    public LeaveTypeResponse get(long id) {
        return LeaveTypeResponse.from(leaveTypes.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Leave type", id)));
    }

    @Transactional
    public LeaveTypeResponse create(LeaveTypeRequest request) {
        LeaveType leaveType = new LeaveType();
        apply(leaveType, request);
        return LeaveTypeResponse.from(leaveTypes.save(leaveType));
    }

    @Transactional
    public LeaveTypeResponse update(long id, LeaveTypeRequest request) {
        LeaveType leaveType = findForUpdate(id);
        apply(leaveType, request);
        return LeaveTypeResponse.from(leaveType);
    }

    @Transactional
    public LeaveTypeResponse updateStatus(long id, boolean active) {
        LeaveType leaveType = findForUpdate(id);
        leaveType.setActive(active);
        return LeaveTypeResponse.from(leaveType);
    }

    @Transactional
    public void delete(long id) {
        LeaveType leaveType = findForUpdate(id);
        if (leaveRequests.existsByLeaveType_LeaveTypeId(id)) {
            throw new ConflictException("Cannot delete a leave type with leave requests.");
        }
        leaveTypes.delete(leaveType);
    }

    private LeaveType findForUpdate(long id) {
        return leaveTypes.findForUpdate(id).orElseThrow(() -> new ResourceNotFoundException("Leave type", id));
    }

    private static void apply(LeaveType leaveType, LeaveTypeRequest request) {
        leaveType.update(request.leaveCode(), request.leaveName(), request.annualQuota(), request.description(),
                request.active());
    }
}
