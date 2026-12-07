package com.company.hr.leave;

import com.company.hr.leave.LeaveRequestDtos.LeaveRequestInput;
import com.company.hr.leave.LeaveRequestDtos.LeaveRequestResponse;
import com.company.hr.leave.LeaveRequestDtos.LeaveStatusRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/leave-requests")
public class LeaveRequestController {
    private final LeaveRequestService service;

    public LeaveRequestController(LeaveRequestService service) {
        this.service = service;
    }

    @GetMapping
    public List<LeaveRequestResponse> list(@RequestParam(required = false) Long employeeId,
                                           @RequestParam(required = false) LeaveStatus status,
                                           @RequestParam(required = false) Long leaveTypeId) {
        return service.list(employeeId, status, leaveTypeId);
    }

    @GetMapping("/{id}")
    public LeaveRequestResponse get(@PathVariable long id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public LeaveRequestResponse create(@Valid @RequestBody LeaveRequestInput request) {
        return service.create(request);
    }

    @PutMapping("/{id}")
    public LeaveRequestResponse update(@PathVariable long id, @Valid @RequestBody LeaveRequestInput request) {
        return service.update(id, request);
    }

    @PatchMapping("/{id}/status")
    public LeaveRequestResponse updateStatus(@PathVariable long id, @Valid @RequestBody LeaveStatusRequest request) {
        return service.updateStatus(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        service.delete(id);
    }
}
