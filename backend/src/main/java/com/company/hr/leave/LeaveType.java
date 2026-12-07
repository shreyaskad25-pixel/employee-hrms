package com.company.hr.leave;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;

@Entity
@Table(name = "leave_types", uniqueConstraints = @UniqueConstraint(
        name = "uk_leave_types_code", columnNames = "leave_code"))
@Check(name = "ck_leave_types_quota", constraints = "annual_quota >= 0")
public class LeaveType {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "leave_type_id")
    private Long leaveTypeId;

    @Column(name = "leave_code", nullable = false, length = 20)
    private String leaveCode;

    @Column(name = "leave_name", nullable = false, length = 80)
    private String leaveName;

    @Column(name = "annual_quota", nullable = false)
    private int annualQuota;

    @Column(length = 255)
    private String description;

    @Column(nullable = false)
    @ColumnDefault("true")
    private boolean active = true;

    protected LeaveType() {
    }

    void update(String leaveCode, String leaveName, int annualQuota, String description, Boolean active) {
        this.leaveCode = leaveCode;
        this.leaveName = leaveName;
        this.annualQuota = annualQuota;
        this.description = description;
        if (active != null) {
            this.active = active;
        }
    }

    void setActive(boolean active) {
        this.active = active;
    }

    public Long getLeaveTypeId() {
        return leaveTypeId;
    }

    public String getLeaveCode() {
        return leaveCode;
    }

    public String getLeaveName() {
        return leaveName;
    }

    public int getAnnualQuota() {
        return annualQuota;
    }

    public String getDescription() {
        return description;
    }

    public boolean isActive() {
        return active;
    }
}
