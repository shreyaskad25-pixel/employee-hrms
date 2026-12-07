package com.company.hr.leave;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface LeaveTypeRepository extends JpaRepository<LeaveType, Long> {
    @Query("""
            select t from LeaveType t
            where (:active is null or t.active = :active)
              and (:search is null
                   or locate(:search, lower(t.leaveCode)) > 0
                   or locate(:search, lower(t.leaveName)) > 0
                   or locate(:search, lower(t.description)) > 0)
            order by t.leaveCode
            """)
    List<LeaveType> findFiltered(String search, Boolean active);

    List<LeaveType> findAllByOrderByLeaveCodeAsc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from LeaveType t where t.leaveTypeId = :id")
    Optional<LeaveType> findForUpdate(long id);
}
