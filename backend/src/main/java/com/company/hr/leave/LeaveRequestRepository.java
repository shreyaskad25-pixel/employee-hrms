package com.company.hr.leave;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface LeaveRequestRepository extends JpaRepository<LeaveRequest, Long> {
    @EntityGraph(attributePaths = {"employee", "employee.department", "leaveType"})
    @Query("""
            select r from LeaveRequest r
            where (:employeeId is null or r.employee.employeeId = :employeeId)
              and (:status is null or r.status = :status)
              and (:leaveTypeId is null or r.leaveType.leaveTypeId = :leaveTypeId)
            order by r.leaveRequestId desc
            """)
    List<LeaveRequest> findFiltered(Long employeeId, LeaveStatus status, Long leaveTypeId);

    @Query("select r.employee.employeeId from LeaveRequest r where r.leaveRequestId = :id")
    Optional<Long> findEmployeeIdByLeaveRequestId(long id);

    @Query("""
            select r from LeaveRequest r
            where r.employee.employeeId = :employeeId
              and r.status in :statuses
              and r.fromDate <= :toDate and r.toDate >= :fromDate
              and (:excludedId is null or r.leaveRequestId <> :excludedId)
            order by r.fromDate, r.leaveRequestId
            """)
    List<LeaveRequest> findOverlaps(
            long employeeId, Collection<LeaveStatus> statuses, LocalDate fromDate, LocalDate toDate, Long excludedId);

    @EntityGraph(attributePaths = "leaveType")
    @Query("""
            select r from LeaveRequest r
            where r.employee.employeeId = :employeeId
              and (:leaveTypeId is null or r.leaveType.leaveTypeId = :leaveTypeId)
              and r.status = com.company.hr.leave.LeaveStatus.APPROVED
              and r.fromDate <= :toDate and r.toDate >= :fromDate
            """)
    List<LeaveRequest> findApprovedInPeriod(long employeeId, Long leaveTypeId, LocalDate fromDate, LocalDate toDate);

    @EntityGraph(attributePaths = {"employee", "employee.department", "leaveType"})
    List<LeaveRequest> findTop5ByEmployee_EmployeeIdOrderByLeaveRequestIdDesc(long employeeId);

    @EntityGraph(attributePaths = {"employee", "employee.department", "leaveType"})
    List<LeaveRequest> findTop5ByStatusOrderByLeaveRequestIdDesc(LeaveStatus status);

    boolean existsByEmployee_EmployeeId(long employeeId);

    boolean existsByLeaveType_LeaveTypeId(long leaveTypeId);

    long countByStatus(LeaveStatus status);

    long countByStatusAndFromDateLessThanEqualAndToDateGreaterThanEqual(
            LeaveStatus status, LocalDate endOfPeriod, LocalDate startOfPeriod);
}
