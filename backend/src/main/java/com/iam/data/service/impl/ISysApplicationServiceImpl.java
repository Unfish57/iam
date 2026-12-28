package com.iam.data.service.impl;

import com.baomidou.mybatisplus.spring.service.impl.ServiceImpl;
import com.iam.data.entity.SysApplication;
import com.iam.data.mapper.SysApplicationMapper;
import com.iam.data.service.ISysApplicationService;

import org.apache.commons.collections4.CollectionUtils;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 应用管理 服务层实现
 *
 * @author unfish
 */
@Service
public class ISysApplicationServiceImpl extends ServiceImpl<SysApplicationMapper, SysApplication>
        implements ISysApplicationService {
    @Override
    public List<SysApplication> listAccessibleByPermissions(Set<String> permissionCodes) {
        if (CollectionUtils.isEmpty(permissionCodes)) {
            return Collections.emptyList();
        }
        // 管理端自身的登记记录只用于身份查询，不作为业务应用发布。
        var apps =
                lambdaQuery()
                        .ne(SysApplication::getAppCode, "iam")
                        .eq(SysApplication::getStatus, 1);
        if (permissionCodes.contains("*:*:*")) {
            return apps.list();
        }
        // 应用入口权限使用完整应用编码，按钮权限不能单独授予入口。
        Set<String> topLevel =
                permissionCodes.stream().filter(e -> !e.contains(":")).collect(Collectors.toSet());
        if (topLevel.isEmpty()) return List.of();
        return apps.in(SysApplication::getAppCode, topLevel).list();
    }
}
