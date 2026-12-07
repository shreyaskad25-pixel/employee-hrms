package com.company.hr.department;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface DepartmentRepository extends JpaRepository<Department, Long> {
    @Query("""
            select d from Department d
            where (:active is null or d.active = :active)
              and (:search is null
                   or locate(:search, lower(d.departmentCode)) > 0
                   or locate(:search, lower(d.departmentName)) > 0
                   or locate(:search, lower(d.location)) > 0)
            order by d.departmentCode
            """)
    List<Department> findFiltered(String search, Boolean active);

    List<Department> findAllByOrderByDepartmentCodeAsc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Department d where d.departmentId = :id")
    Optional<Department> findForUpdate(long id);
}
