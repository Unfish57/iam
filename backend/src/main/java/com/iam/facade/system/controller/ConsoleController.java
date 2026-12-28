package com.iam.facade.system.controller;

import com.iam.api.domain.SysRole;
import com.iam.common.core.domain.ApiResponse;
import com.iam.data.mapper.SysUserMapper;
import com.iam.data.service.ConsoleQueryService;
import com.iam.data.service.ISysPermissionService;
import com.iam.security.utils.SecurityUtils;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;

import java.util.*;

/**
 * 管理员诊断使用与线上校验相同的权限计算，不创建被查询人的会话。
 */
@RestController
@RequestMapping("/api/v1/system/console")
@RequiredArgsConstructor
public class ConsoleController {
    private final ConsoleQueryService console;
    private final SysUserMapper users;
    private final ISysPermissionService permissions;

    private boolean admin() {
        return SecurityUtils.getLoginUser() != null
            && SecurityUtils.getLoginUser().getSysUser().isAdmin();
    }

    @GetMapping
    public ApiResponse<?> console() {
        if (!admin()) return ApiResponse.fail("仅限超级管理员");
        return ApiResponse.ok(console.summary());
    }

    @GetMapping("/explain")
    public ApiResponse<?> explain(
        @RequestParam String username,
        @RequestParam String app,
        @RequestParam String permission) {
        if (!admin()) return ApiResponse.fail("仅限超级管理员");
        var user = users.selectUserByUserName(username);
        if (user == null) return ApiResponse.fail("账号不存在");
        if (!permission.equals(app) && !permission.startsWith(app + ":"))
            return ApiResponse.fail("权限不属于所选应用");
        boolean enabled = "0".equals(user.getStatus());
        boolean active = console.isActive(app);
        var keys = permissions.getMenuPermission(user);
        var required = new LinkedHashSet<String>();
        required.add(app);
        if (permission.equals("demo:report:export")) required.add("demo:report:read");
        if (permission.startsWith("wms:outbound:")) required.add("wms:stock:read");
        required.add(permission);
        var checks = new ArrayList<Map<String, Object>>();
        boolean allowed = enabled && active;
        for (var key : required) {
            var sources = new ArrayList<String>();
            if (user.isAdmin()) sources.add("超级管理员 (*:*:*)");
            else if (user.getRoles() != null)
                for (SysRole role : user.getRoles()) {
                    if (app.equals(role.getAppCode())
                        && role.getPermissions() != null
                        && role.getPermissions().contains(key))
                        sources.add(role.getRoleName() + " · " + role.getRoleKey());
                }
            boolean pass = user.isAdmin() || keys.contains(key);
            checks.add(Map.of("key", key, "pass", pass, "sources", sources));
            allowed &= pass;
        }
        return ApiResponse.ok(
            Map.of("enabled", enabled, "active", active, "checks", checks, "allowed", allowed));
    }
}
