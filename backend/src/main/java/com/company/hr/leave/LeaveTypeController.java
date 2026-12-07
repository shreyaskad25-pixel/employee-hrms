package com.company.hr.leave;

import com.company.hr.leave.LeaveTypeDtos.LeaveTypeRequest;
import com.company.hr.leave.LeaveTypeDtos.LeaveTypeResponse;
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
@RequestMapping("/api/leave-types")
public class LeaveTypeController {
    private final LeaveTypeService service;

    public LeaveTypeController(LeaveTypeService service) {
        this.service = service;
    }

    @GetMapping
    public List<LeaveTypeResponse> list(@RequestParam(required = false) String search,
                                        @RequestParam(required = false) Boolean active) {
        return service.list(search, active);
    }

    @GetMapping("/{id}")
    public LeaveTypeResponse get(@PathVariable long id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public LeaveTypeResponse create(@Valid @RequestBody LeaveTypeRequest request) {
        return service.create(request);
    }

    @PutMapping("/{id}")
    public LeaveTypeResponse update(@PathVariable long id, @Valid @RequestBody LeaveTypeRequest request) {
        return service.update(id, request);
    }

    @PatchMapping("/{id}/status")
    public LeaveTypeResponse updateStatus(@PathVariable long id, @RequestParam boolean active) {
        return service.updateStatus(id, active);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        service.delete(id);
    }
}
