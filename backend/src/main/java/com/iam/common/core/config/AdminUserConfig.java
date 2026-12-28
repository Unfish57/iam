package com.iam.common.core.config;

import com.iam.common.core.constant.UserConstants;

import jakarta.annotation.PostConstruct;

import lombok.extern.slf4j.Slf4j;

import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.cloud.context.environment.EnvironmentChangeEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 管理员用户ID配置,支持Nacos配置动态调整,支持配置多个
 *
 * @author unfish
 */
@Slf4j
@Component
public class AdminUserConfig implements ApplicationListener<EnvironmentChangeEvent> {

    /**
     * 管理员用户ID配置项(多个用英文逗号分隔)
     */
    public static final String ADMIN_USER_IDS_KEY = "admin.user-ids";

    private final Environment environment;

    public AdminUserConfig(Environment environment) {
        this.environment = environment;
    }

    @PostConstruct
    public void init() {
        refreshAdminUserIds();
        log.info("管理员用户ID初始化完成: {}", UserConstants.getAdminUserIds());
    }

    @Override
    public void onApplicationEvent(EnvironmentChangeEvent event) {
        refreshAdminUserIds();
    }

    /**
     * 重新读取配置并刷新管理员用户ID
     */
    private void refreshAdminUserIds() {
        Set<Long> oldAdminUserIds = UserConstants.getAdminUserIds();
        List<Long> configAdminUserIds =
                Binder.get(environment)
                        .bind(ADMIN_USER_IDS_KEY, Bindable.listOf(Long.class))
                        .orElse(Collections.emptyList());
        Set<Long> newAdminUserIds =
                configAdminUserIds.stream()
                        .filter(Objects::nonNull)
                        .collect(Collectors.toCollection(LinkedHashSet::new));
        if (newAdminUserIds.isEmpty()) {
            newAdminUserIds = UserConstants.DEFAULT_ADMIN_USER_IDS;
        }
        if (!newAdminUserIds.equals(oldAdminUserIds)) {
            log.info("管理员用户ID已更新: {} -> {}", oldAdminUserIds, newAdminUserIds);
        }
        UserConstants.setAdminUserIds(newAdminUserIds);
    }
}
