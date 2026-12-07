package com.company.hr.department;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.ColumnDefault;

@Entity
@Table(name = "departments", uniqueConstraints = @UniqueConstraint(
        name = "uk_departments_code", columnNames = "department_code"))
public class Department {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "department_id")
    private Long departmentId;

    @Column(name = "department_code", nullable = false, length = 20)
    private String departmentCode;

    @Column(name = "department_name", nullable = false, length = 100)
    private String departmentName;

    @Column(length = 100)
    private String location;

    @Column(nullable = false)
    @ColumnDefault("true")
    private boolean active = true;

    protected Department() {
    }

    void update(String departmentCode, String departmentName, String location, Boolean active) {
        this.departmentCode = departmentCode;
        this.departmentName = departmentName;
        this.location = location;
        if (active != null) {
            this.active = active;
        }
    }

    void setActive(boolean active) {
        this.active = active;
    }

    public Long getDepartmentId() {
        return departmentId;
    }

    public String getDepartmentCode() {
        return departmentCode;
    }

    public String getDepartmentName() {
        return departmentName;
    }

    public String getLocation() {
        return location;
    }

    public boolean isActive() {
        return active;
    }
}
