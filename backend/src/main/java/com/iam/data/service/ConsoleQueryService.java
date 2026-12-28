package com.iam.data.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.iam.data.entity.ConsoleSummary;
import com.iam.data.entity.SysApplication;
import com.iam.data.entity.SysMenu;
import com.iam.data.mapper.SysApplicationMapper;
import com.iam.data.mapper.SysLogininforMapper;
import com.iam.data.mapper.SysMenuMapper;
import com.iam.data.mapper.SysRoleMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ConsoleQueryService {
    private final SysApplicationMapper applications;
    private final SysLogininforMapper loginLogs;
    private final SysRoleMapper roles;
    private final SysMenuMapper menus;

    @Transactional(readOnly = true)
    public ConsoleSummary summary() {
        var apps = applications.selectList(Wrappers.<SysApplication>lambdaQuery()
                .select(SysApplication::getAppCode, SysApplication::getAppName,
                    SysApplication::getStatus, SysApplication::getRedirectUrl)
                .ne(SysApplication::getAppCode, "iam")
                .orderByAsc(SysApplication::getAppId))
            .stream().map(app -> new ConsoleSummary.App(app.getAppCode(), app.getAppName(),
                app.getStatus(), app.getRedirectUrl())).toList();
        var resources = menus.selectList(Wrappers.<SysMenu>lambdaQuery()
                .select(SysMenu::getMenuId, SysMenu::getMenuName, SysMenu::getPerms, SysMenu::getStatus)
                .ne(SysMenu::getPerms, "")
                .orderByAsc(SysMenu::getMenuId))
            .stream().map(menu -> new ConsoleSummary.Resource(menu.getMenuId(), menu.getMenuName(),
                menu.getPerms(), menu.getStatus())).toList();
        return new ConsoleSummary(loginLogs.metrics(), apps, roles.summary(), resources);
    }

    public boolean isActive(String code) {
        var app = applications.findExact(code);
        return app != null && !"iam".equals(code) && Integer.valueOf(1).equals(app.getStatus());
    }
}
