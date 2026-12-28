package com.iam.gateway.config;

import jakarta.annotation.PostConstruct;

import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.util.StringUtils;

/**
 * 云端多实例必须使用同一组外部密钥，缺少密钥时拒绝启动。
 */
@Configuration
@Profile("cloud")
public class CloudSettings {
    @PostConstruct
    public void checkSecrets() {
        for (String key : new String[]{"IAM_JWT_SECRET", "IAM_RPC_SECRET"}) {
            if (!StringUtils.hasText(System.getenv(key))) {
                throw new IllegalStateException("缺少必需的环境变量 " + key);
            }
        }
    }
}
