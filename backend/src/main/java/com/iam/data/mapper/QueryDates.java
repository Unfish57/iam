package com.iam.data.mapper;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.support.SFunction;
import com.iam.common.core.exception.ServiceException;
import com.iam.common.core.web.domain.BaseEntity;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.Date;

/**
 * 列表和导出共用的时间区间。结束日期使用次日零点的开区间，精确时间则包含端点。
 * 保持索引列本身不参与函数运算。
 */
public record QueryDates(LocalDateTime start, LocalDateTime end, boolean inclusiveEnd) {
    public static QueryDates from(BaseEntity filter) {
        String begin = text(filter.getParams().get("beginTime"));
        String end = text(filter.getParams().get("endTime"));
        try {
            if (end.length() == 10) {
                return new QueryDates(parse(begin), LocalDate.parse(end).plusDays(1).atStartOfDay(), false);
            }
            return new QueryDates(parse(begin), parse(end), true);
        } catch (DateTimeParseException ex) {
            throw new ServiceException("日期格式应为 yyyy-MM-dd 或 yyyy-MM-dd HH:mm:ss", 400);
        }
    }

    <T> LambdaQueryWrapper<T> apply(LambdaQueryWrapper<T> query, SFunction<T, Date> column) {
        query.ge(start != null, column, start);
        return inclusiveEnd ? query.le(end != null, column, end) : query.lt(column, end);
    }

    private static String text(Object value) {
        return value == null ? "" : value.toString().trim();
    }

    private static LocalDateTime parse(String value) {
        if (value.isEmpty()) {
            return null;
        }
        return value.length() == 10 ? LocalDate.parse(value).atStartOfDay()
            : LocalDateTime.parse(value.replace(' ', 'T'));
    }
}
