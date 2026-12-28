package com.iam.data.service.impl;

import com.iam.api.domain.SysRole;
import com.iam.api.domain.SysUser;
import com.iam.data.service.ISysMenuService;
import com.iam.data.service.ISysPermissionService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.Set;

/**
 * 用户权限处理
 *
 * @author unfish
 */
@Service
public class SysPermissionServiceImpl implements ISysPermissionService {

    @Autowired
    private ISysMenuService menuService;

    /**
     * 获取角色数据权限
     *
     * @param user 当前用户
     * @return 角色权限信息
     */
    @Override
    public Set<String> getRolePermission(SysUser user) {
        Set<String> roles = new HashSet<String>();
        // 管理员拥有所有权限
        if (user.isAdmin()) {
            roles.add("admin");
        } else {
            if (user.getRoles() != null)
                for (SysRole role : user.getRoles()) {
                    if ("0".equals(role.getStatus()) && !role.isAdmin())
                        roles.add(role.getRoleKey());
                }
        }
        return roles;
    }

    /**
     * 始终按角色所属应用裁剪，即使菜单编码被修改也不能跨域授权。
     */
    @Override
    public Set<String> getMenuPermission(SysUser user) {
        Set<String> perms = new HashSet<>();
        if (user.isAdmin()) {
            perms.add("*:*:*");
            return perms;
        }
        if (user.getRoles() == null) return perms;
        for (SysRole role : user.getRoles()) {
            if (!"0".equals(role.getStatus()) || role.isAdmin() || role.getAppCode() == null)
                continue;
            String scope = "iam".equals(role.getAppCode()) ? "system" : role.getAppCode();
            Set<String> keys = new HashSet<>(menuService.selectMenuPermsByRoleId(role.getRoleId()));
            keys.removeIf(
                    key -> key == null || !(scope.equals(key) || key.startsWith(scope + ":")));
            role.setPermissions(keys);
            perms.addAll(keys);
        }
        return perms;
    }
}
