package com.iam.data.entity;

import java.util.List;

/**
 * 只向诊断台投影必要字段，隐藏账号资料和应用配置。
 */
public record ConsoleSummary(Metrics metrics, List<App> apps, List<Role> roles, List<Resource> resources) {
    public record Metrics(long usersTotal, long rolesTotal, long logins, long failures) {
    }

    public record App(String code, String name, Integer status, String url) {
    }

    public record Role(String code, String name, String roleKey, String status, long members) {
    }

    public record Resource(Long id, String name, String permission, String status) {
    }
}
