package com.company.hr.common;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;

public record DateRange(LocalDate from, LocalDate to) {

    public static DateRange month(int year, int month) {
        if (year < 1000 || year > 9999) {
            throw new BadRequestException("year", "Year must be between 1000 and 9999.");
        }
        if (month < 1 || month > 12) {
            throw new BadRequestException("month", "Month must be between 1 and 12.");
        }
        YearMonth period = YearMonth.of(year, month);
        return new DateRange(period.atDay(1), period.atEndOfMonth());
    }

    public static DateRange year(int year) {
        return new DateRange(LocalDate.of(year, 1, 1), LocalDate.of(year, 12, 31));
    }

    public int days() {
        return (int) ChronoUnit.DAYS.between(from, to) + 1;
    }

    public int overlappingDays(DateRange other) {
        LocalDate first = from.isAfter(other.from) ? from : other.from;
        LocalDate last = to.isBefore(other.to) ? to : other.to;
        return last.isBefore(first) ? 0 : new DateRange(first, last).days();
    }
}
