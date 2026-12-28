package com.iam.data.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.iam.data.entity.SysApplication;

import java.util.Set;
import java.util.stream.Collectors;

/**
 * 应用登记表的数据访问接口。
 */
public interface SysApplicationMapper extends BaseMapper<SysApplication> {
    default Set<String> enabledCodes() {
        return selectList(Wrappers.<SysApplication>lambdaQuery()
            .select(SysApplication::getAppCode)
            .eq(SysApplication::getStatus, 1))
            .stream().map(SysApplication::getAppCode).collect(Collectors.toUnmodifiableSet());
    }

    /**
     * 兼容大小写不敏感的 MySQL 排序规则，授权时仍严格匹配应用编码。
     */
    default SysApplication findExact(String code) {
        if (code == null || code.isBlank()) {
            return null;
        }
        var app = selectOne(Wrappers.<SysApplication>lambdaQuery()
            .select(SysApplication::getAppCode, SysApplication::getStatus)
            .eq(SysApplication::getAppCode, code));
        return app != null && code.equals(app.getAppCode()) ? app : null;
    }
}
