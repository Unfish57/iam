package com.iam.common.datascope;

import com.iam.api.domain.SysRole;
import com.iam.api.domain.SysUser;
import com.iam.common.core.context.SecurityContextHolder;
import com.iam.security.utils.SecurityUtils;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * 服务端从当前会话计算的可见范围，绝不从查询参数或客户端提交的角色读取。
 * IAM 角色需要同时拥有当前操作权限。多个有效范围取并集，缺少匹配时没有可见数据。
 */
public record DataScope(boolean unrestricted, Long owner, Long department,
                        boolean descendants, Set<Long> customRoles) {
    public static final String ALL = "1";
    public static final String CUSTOM = "2";
    public static final String DEPARTMENT = "3";
    public static final String SUBTREE = "4";
    public static final String SELF = "5";

    private static final DataScope NONE = new DataScope(false, null, null, false, Set.of());
    private static final DataScope FULL = new DataScope(true, null, null, false, Set.of());

    public static DataScope current() {
        var login = SecurityUtils.getLoginUser();
        return resolve(login == null ? null : login.getSysUser(), SecurityContextHolder.getPermission());
    }

    static DataScope resolve(SysUser user, String permission) {
        if (user == null) {
            return NONE;
        }
        if (user.isAdmin()) {
            return FULL;
        }
        if (user.getRoles() == null || permission == null || permission.isBlank()) {
            return NONE;
        }
        var required = Arrays.asList(permission.split(","));
        Long owner = null;
        Long department = null;
        boolean descendants = false;
        Set<Long> custom = new HashSet<>();
        for (SysRole role : user.getRoles()) {
            if (!"iam".equals(role.getAppCode()) || !"0".equals(role.getStatus()) || role.isAdmin()
                || role.getDataScope() == null || role.getPermissions() == null
                || required.stream().noneMatch(role.getPermissions()::contains)) {
                continue;
            }
            switch (role.getDataScope()) {
                case ALL -> {
                    return FULL;
                }
                case SELF -> owner = user.getUserId();
                case CUSTOM -> {
                    if (role.getRoleId() != null) {
                        custom.add(role.getRoleId());
                    }
                }
                case DEPARTMENT, SUBTREE -> {
                    department = user.getDeptId();
                    descendants |= SUBTREE.equals(role.getDataScope());
                }
                default -> {
                    // 旧数据中的未知编码不授予任何额外范围。
                }
            }
        }
        return new DataScope(false, owner, department, descendants, Set.copyOf(custom));
    }
}
