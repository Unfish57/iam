package com.iam.data.mapper;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.iam.api.domain.SysLogininfor;
import com.iam.common.core.utils.StringUtils;
import com.iam.data.entity.ConsoleSummary;

import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

public interface SysLogininforMapper extends BaseMapper<SysLogininfor> {
    default LambdaQueryWrapper<SysLogininfor> filters(SysLogininfor filter) {
        var query = Wrappers.<SysLogininfor>lambdaQuery()
            .like(StringUtils.isNotBlank(filter.getIpaddr()), SysLogininfor::getIpaddr, filter.getIpaddr())
            .like(StringUtils.isNotBlank(filter.getUserName()), SysLogininfor::getUserName, filter.getUserName())
            .eq(StringUtils.isNotBlank(filter.getStatus()), SysLogininfor::getStatus, filter.getStatus())
            .orderByDesc(SysLogininfor::getInfoId);
        return QueryDates.from(filter).apply(query, SysLogininfor::getAccessTime);
    }

    @Update("TRUNCATE TABLE sys_logininfor")
    void cleanLogininfor();

    @Select("""
        SELECT (SELECT COUNT(*) FROM sys_user WHERE del_flag = '0') AS usersTotal,
               (SELECT COUNT(*) FROM sys_role WHERE del_flag = '0') AS rolesTotal,
               COUNT(CASE WHEN status = '0' THEN 1 END) AS logins,
               COUNT(CASE WHEN status = '1' THEN 1 END) AS failures
        FROM sys_logininfor WHERE access_time >= NOW() - INTERVAL 24 HOUR
        """)
    ConsoleSummary.Metrics metrics();
}
