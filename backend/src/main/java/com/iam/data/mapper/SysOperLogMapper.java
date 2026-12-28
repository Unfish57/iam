package com.iam.data.mapper;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.iam.api.domain.SysOperLog;
import com.iam.common.core.utils.StringUtils;

import org.apache.ibatis.annotations.Update;

public interface SysOperLogMapper extends BaseMapper<SysOperLog> {
    default LambdaQueryWrapper<SysOperLog> filters(SysOperLog filter) {
        var query = Wrappers.<SysOperLog>lambdaQuery()
            .like(StringUtils.isNotBlank(filter.getOperIp()), SysOperLog::getOperIp, filter.getOperIp())
            .like(StringUtils.isNotBlank(filter.getTitle()), SysOperLog::getTitle, filter.getTitle())
            .like(StringUtils.isNotBlank(filter.getOperName()), SysOperLog::getOperName, filter.getOperName())
            .eq(StringUtils.isNotBlank(filter.getAppCode()), SysOperLog::getAppCode, filter.getAppCode())
            .eq(filter.getStatus() != null, SysOperLog::getStatus, filter.getStatus())
            .eq(filter.getBusinessType() != null, SysOperLog::getBusinessType, filter.getBusinessType())
            .orderByDesc(SysOperLog::getOperId);
        Integer[] types = filter.getBusinessTypes();
        if (types != null && types.length > 0) {
            query.in(SysOperLog::getBusinessType, (Object[]) types);
        }
        return QueryDates.from(filter).apply(query, SysOperLog::getOperTime);
    }

    @Update("TRUNCATE TABLE sys_oper_log")
    void cleanOperLog();
}
