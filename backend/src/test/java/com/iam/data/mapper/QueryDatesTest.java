package com.iam.data.mapper;

import static org.junit.jupiter.api.Assertions.*;

import com.iam.api.domain.SysUser;
import com.iam.common.core.exception.ServiceException;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

class QueryDatesTest {
    @Test
    void endDayIncludesTheEntireDayAcrossLeapMonth() {
        SysUser filter = new SysUser();
        filter.getParams().put("beginTime", "2024-02-29");
        filter.getParams().put("endTime", "2024-02-29");
        var dates = QueryDates.from(filter);
        assertEquals(LocalDateTime.of(2024, 2, 29, 0, 0), dates.start());
        assertEquals(LocalDateTime.of(2024, 3, 1, 0, 0), dates.end());
        assertFalse(dates.inclusiveEnd());
    }

    @Test
    void preciseEndRetainsTimeAndMissingStart() {
        SysUser filter = new SysUser();
        filter.getParams().put("endTime", "2026-01-01 10:15:41");
        var dates = QueryDates.from(filter);
        assertNull(dates.start());
        assertEquals(LocalDateTime.of(2026, 1, 1, 10, 15, 41), dates.end());
        assertTrue(dates.inclusiveEnd());
    }

    @Test
    void invalidDateIsRejectedInsteadOfRemovingTheFilter() {
        SysUser filter = new SysUser();
        filter.getParams().put("beginTime", "2025-02-29");
        assertThrows(ServiceException.class, () -> QueryDates.from(filter));
    }
}
