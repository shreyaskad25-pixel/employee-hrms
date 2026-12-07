package com.company.hr.employee;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface EmployeeRepository extends JpaRepository<Employee, Long> {
    @EntityGraph(attributePaths = "department")
    @Query("""
            select e from Employee e
            where (:departmentId is null or e.department.departmentId = :departmentId)
              and (:status is null or e.status = :status)
              and (:search is null
                   or locate(:search, lower(e.employeeCode)) > 0
                   or locate(:search, lower(concat(e.firstName, ' ', e.lastName))) > 0
                   or locate(:search, lower(e.email)) > 0
                   or locate(:search, lower(e.phone)) > 0
                   or locate(:search, lower(e.designation)) > 0)
            order by e.employeeCode
            """)
    List<Employee> findFiltered(String search, Long departmentId, EmployeeStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from Employee e where e.employeeId = :id")
    Optional<Employee> findForUpdate(long id);

    boolean existsByDepartment_DepartmentId(long departmentId);

    long countByDepartment_DepartmentId(long departmentId);

    long countByStatus(EmployeeStatus status);

    @Query("""
            select e.department.departmentId as departmentId, count(e) as employeeCount
            from Employee e
            where (:status is null or e.status = :status)
            group by e.department.departmentId
            """)
    List<DepartmentEmployeeCount> countByDepartment(EmployeeStatus status);

    interface DepartmentEmployeeCount {
        Long getDepartmentId();
        long getEmployeeCount();
    }
}
