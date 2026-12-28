package com.iam.auth.config;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * 飞书应用配置(多主体)
 *
 * <p>主体标识: lark-原主体(默认), cs-第二主体
 *
 * @author unfish
 */
@Configuration
@Data
@ConfigurationProperties(prefix = "lark")
public class LarkConfig {

    /**
     * 原主体(默认)应用凭证
     */
    private String appId;

    private String appSecret;
    private String accessTokenUrl;
    private String redirectUrl;
    private String userInfoUrl;

    /**
     * 原主体事件回调加解密密钥
     */
    private String encryptKey;

    /**
     * 前端登录页地址(创建账号后通知用, 各主体共用)
     */
    private String adminUrl;

    /**
     * 第二主体应用配置
     */
    private Cs cs;

    /**
     * 获取指定主体的应用配置, 未知主体回退原主体
     *
     * <p>access-token-url/redirect-url/user-info-url/admin-url 各主体共用根级配置, 主体间仅
     * app-id/app-secret/encrypt-key 不同
     *
     * @param appKey 主体标识: lark-原主体(默认), cs-第二主体
     * @return 应用配置
     */
    public AppConfig getApp(String appKey) {
        if ("cs".equals(appKey) && cs != null) {
            return new AppConfig(
                    cs.getAppId(),
                    cs.getAppSecret(),
                    accessTokenUrl,
                    redirectUrl,
                    userInfoUrl,
                    cs.getEncryptKey(),
                    adminUrl);
        }
        return new AppConfig(
                appId, appSecret, accessTokenUrl, redirectUrl, userInfoUrl, encryptKey, adminUrl);
    }

    /**
     * 第二主体配置(仅凭证与密钥与主体相关, URL等配置共用根级)
     */
    @Data
    public static class Cs {
        private String appId;
        private String appSecret;
        private String encryptKey;
    }

    /**
     * 单个飞书应用配置
     */
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AppConfig {
        private String appId;
        private String appSecret;
        private String accessTokenUrl;
        private String redirectUrl;
        private String userInfoUrl;
        private String encryptKey;

        /**
         * 前端登录页地址(创建账号后通知用)
         */
        private String adminUrl;
    }
}
