package com.iam.application;

import com.iam.api.domain.SysDept;
import com.iam.api.domain.SysRole;
import com.iam.api.domain.SysUser;
import com.iam.api.model.LoginUser;
import com.iam.security.service.AuthorizationSnapshots;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

/**
 * 应用身份查询只依赖登录上下文和应用编码，不处理 HTTP 请求。
 */
@Service
@RequiredArgsConstructor
public class ApplicationIdentityService {
    private final AuthorizationSnapshots snapshots;

    public record Identity(SysUser user, Set<String> roles, Set<String> permissions) {
    }

    /**
     * 停用和未登记的应用返回空结果。仅返回当前应用的角色与权限。
     */
    public Optional<Identity> find(LoginUser loginUser, String appCode) {
        if (!snapshots.enabled(appCode)) return Optional.empty();

        SysUser user = loginUser.getSysUser();
        Set<String> roles = new HashSet<>(loginUser.getRoles());
        Set<String> permissions = loginUser.getPermissions();
        SysUser responseUser = copyForResponse(user);

        // 精确匹配命名空间，避免 demo 读取 demo2 的按钮权限。
        // 仅裁剪响应副本，不能修改 Redis 会话中其他应用的授权。
        if (!responseUser.isAdmin()) {
            roles.clear();
            String scope = "iam".equals(appCode) ? "system" : appCode;
            permissions = permissionsFor(permissions, scope);
            if (responseUser.getRoles() != null) {
                List<SysRole> scopedRoles = new ArrayList<>();
                for (SysRole role : responseUser.getRoles()) {
                    if (!appCode.equals(role.getAppCode())
                            || !"0".equals(role.getStatus())
                            || role.isAdmin()) continue;
                    roles.add(role.getRoleKey());
                    SysRole copy = new SysRole();
                    BeanUtils.copyProperties(role, copy);
                    copy.setPermissions(permissionsFor(role.getPermissions(), scope));
                    scopedRoles.add(copy);
                }
                responseUser.setRoles(scopedRoles);
            }
        }

        return Optional.of(new Identity(responseUser, roles, permissions));
    }

    private Set<String> permissionsFor(Set<String> permissions, String scope) {
        return Optional.ofNullable(permissions).orElseGet(Collections::emptySet).stream()
                .filter(Objects::nonNull)
                .filter(key -> key.equals(scope) || key.startsWith(scope + ":"))
                .collect(Collectors.toSet());
    }

    private SysUser copyForResponse(SysUser user) {
        SysUser sysUser = new SysUser();
        BeanUtils.copyProperties(user, sysUser);
        sysUser.setParams(null);
        sysUser.setPassword(null);
        sysUser.setStatus(null);
        if (user.getDept() != null) {
            SysDept dept = new SysDept();
            BeanUtils.copyProperties(user.getDept(), dept);
            dept.setParams(null);
            sysUser.setDept(dept);
        }
        return sysUser;
    }
}
