package com.company.hr.attendance;

import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface AttendanceRepository extends JpaRepository<Attendance, Long> {
    @EntityGraph(attributePaths = {"employee", "employee.department"})
    @Query("""
            select a from Attendance a
            where (:employeeId is null or a.employee.employeeId = :employeeId)
              and (:date is null or a.attendanceDate = :date)
              and (:fromDate is null or a.attendanceDate >= :fromDate)
              and (:toDate is null or a.attendanceDate <= :toDate)
              and (:status is null or a.attendanceStatus = :status)
            order by a.attendanceDate desc, a.attendanceId desc
            """)
    List<Attendance> findFiltered(
            Long employeeId, LocalDate date, LocalDate fromDate, LocalDate toDate, AttendanceStatus status);

    @EntityGraph(attributePaths = {"employee", "employee.department"})
    List<Attendance> findByEmployee_EmployeeIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(
            long employeeId, LocalDate fromDate, LocalDate toDate);

    @EntityGraph(attributePaths = {"employee", "employee.department"})
    List<Attendance> findTop5ByAttendanceDateLessThanEqualOrderByAttendanceDateDescAttendanceIdDesc(LocalDate date);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Attendance a where a.attendanceId = :id")
    Optional<Attendance> findForUpdate(long id);

    @Query("""
            select a.attendanceId from Attendance a
            where a.employee.employeeId = :employeeId and a.attendanceDate = :attendanceDate
            """)
    Optional<Long> findMarkedId(long employeeId, LocalDate attendanceDate);

    boolean existsByEmployee_EmployeeId(long employeeId);

    long countByAttendanceDate(LocalDate date);

    long countByAttendanceDateAndAttendanceStatus(LocalDate date, AttendanceStatus status);
}
