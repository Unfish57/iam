package com.iam.security.service;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.iam.api.domain.SysUser;
import com.iam.api.model.LoginUser;
import com.iam.common.core.constant.UserConstants;
import com.iam.data.mapper.SysApplicationMapper;
import com.iam.data.mapper.SysAuthVersionMapper;
import com.iam.data.mapper.SysUserMapper;
import com.iam.data.service.ISysPermissionService;

import lombok.extern.slf4j.Slf4j;

import org.apache.commons.lang3.SerializationUtils;
import org.springframework.cloud.context.environment.EnvironmentChangeEvent;
import org.springframework.context.annotation.Lazy;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;

import java.time.Duration;
import java.util.HashSet;
import java.util.Set;

/**
 * 缓存授权数据，不缓存令牌有效性。不同版本及管理员身份永远使用不同的缓存键。
 */
@Slf4j
@Service
public class AuthorizationSnapshots {
    private static final String ATTRIBUTE = AuthorizationSnapshots.class.getName() + ".revision";

    private record Key(long revision, long userId, boolean admin) {
    }

    private record Snapshot(SysUser user, Set<String> roles, Set<String> permissions) {
    }

    private final Cache<Key, Snapshot> users =
        Caffeine.newBuilder().maximumSize(4096).expireAfterWrite(Duration.ofMinutes(5)).build();
    private final Cache<Long, Set<String>> apps =
        Caffeine.newBuilder().maximumSize(4).expireAfterWrite(Duration.ofMinutes(5)).build();
    private final Environment environment;
    private final SysAuthVersionMapper versions;
    private final SysApplicationMapper applications;
    private final SysUserMapper mapper;
    private final ISysPermissionService permissions;

    public AuthorizationSnapshots(
        SysAuthVersionMapper versions,
        SysApplicationMapper applications,
        SysUserMapper mapper,
        @Lazy ISysPermissionService permissions,
        Environment environment) {
        this.environment = environment;
        resize();
        this.versions = versions;
        this.applications = applications;
        this.mapper = mapper;
        this.permissions = permissions;
    }

    // 调整 Caffeine 的运行参数，保留仍有效的条目。授权版本校验始终独立执行。
    private void resize() {
        int max = environment.getProperty("iam.authorization-cache.max-users", Integer.class, 4096);
        int minutes = environment.getProperty("iam.authorization-cache.ttl-minutes", Integer.class, 5);
        if (max < 1 || max > 100000 || minutes < 1 || minutes > 60)
            throw new IllegalArgumentException("授权缓存参数超出允许范围");
        var eviction = users.policy().eviction().orElseThrow();
        var expiry = users.policy().expireAfterWrite().orElseThrow();
        var duration = Duration.ofMinutes(minutes);
        if (eviction.getMaximum() == max && expiry.getExpiresAfter().equals(duration)) return;
        eviction.setMaximum(max);
        expiry.setExpiresAfter(duration);
        apps.policy().expireAfterWrite().orElseThrow().setExpiresAfter(duration);
        log.info("授权缓存已调整 maxUsers={} ttlMinutes={}", max, minutes);
    }

    @EventListener
    public synchronized void refreshCache(EnvironmentChangeEvent event) {
        try {
            resize();
        } catch (RuntimeException ex) {
            log.warn("拒绝无效授权缓存设置，保留上次有效配置");
        }
    }

    /**
     * 同一次 HTTP 请求的账号和应用校验共用一个主库版本，绝不跨请求复用版本。
     */
    private long revision() {
        var request = RequestContextHolder.getRequestAttributes();
        if (request != null
            && request.getAttribute(ATTRIBUTE, RequestAttributes.SCOPE_REQUEST)
            instanceof Long value) return value;
        long value = versions.revision();
        if (request != null)
            request.setAttribute(ATTRIBUTE, value, RequestAttributes.SCOPE_REQUEST);
        return value;
    }

    private Snapshot load(Key key) {
        var user = mapper.selectUserById(key.userId());
        if (user == null || !"0".equals(user.getStatus()) || !"0".equals(user.getDelFlag()))
            return null;
        user.setPassword(null);
        var snapshot =
            new Snapshot(
                user,
                permissions.getRolePermission(user),
                permissions.getMenuPermission(user));
        if (user.isAdmin() != key.admin()) throw new IllegalStateException("管理员配置已更新，请重试");
        return snapshot;
    }

    /**
     * 相同键的并发未命中只回源一次。深复制内存中的领域对象，防止调用方污染共享快照。
     */
    public boolean hydrate(LoginUser session) {
        var key =
            new Key(
                revision(),
                session.getUserid(),
                UserConstants.isAdmin(session.getUserid()));
        var snapshot = users.get(key, this::load);
        if (snapshot == null) return false;
        session.setSysUser(SerializationUtils.clone(snapshot.user()));
        session.setPermissions(new HashSet<>(snapshot.permissions()));
        session.setRoles(new HashSet<>(snapshot.roles()));
        return true;
    }

    public boolean enabled(String code) {
        return code != null && apps.get(revision(), ignored -> applications.enabledCodes()).contains(code);
    }
}
