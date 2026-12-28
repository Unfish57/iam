package com.iam.auth.config;

import com.iam.common.core.constant.CacheConstants;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cloud.context.environment.EnvironmentChangeEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * 一次登录操作读取同一份策略。启动时拒绝无效值，运行中只替换通过校验的完整快照。
 */
@Slf4j
@Component
public class LoginPolicy {
    private final Environment env;
    private volatile Settings current;

    public record Settings(long sessionMinutes, long refreshMinutes, long smsMinutes,
                           long smsInterval, int attempts, long lockMinutes) {
        public Settings {
            if (sessionMinutes < 1 || sessionMinutes > 43200 || refreshMinutes < 0
                    || refreshMinutes >= sessionMinutes || smsMinutes < 1 || smsMinutes > 30
                    || smsInterval < 1 || smsInterval > 60 || attempts < 1 || attempts > 20
                    || lockMinutes < 1 || lockMinutes > 1440) {
                throw new IllegalArgumentException("登录策略超出允许范围");
            }
        }
    }

    public LoginPolicy(Environment env) {
        this.env = env;
        current = read();
    }

    public Settings current() {
        return current;
    }

    private Settings read() {
        return new Settings(env.getRequiredProperty("token.effective-time", Long.class),
                env.getRequiredProperty("token.refresh-time", Long.class),
                env.getRequiredProperty("sms.code.effective-time", Long.class),
                env.getRequiredProperty("sms.code.limit-time", Long.class),
                env.getProperty("iam.login.max-attempts", Integer.class, CacheConstants.PASSWORD_MAX_RETRY_COUNT),
                env.getProperty("iam.login.lock-minutes", Long.class, CacheConstants.PASSWORD_LOCK_TIME));
    }

    @EventListener
    public synchronized void reload(EnvironmentChangeEvent event) {
        try {
            var next = read();
            if (!next.equals(current)) {
                current = next;
                log.info("登录策略已刷新 {}", next);
            }
        } catch (RuntimeException ex) {
            log.warn("拒绝无效登录策略，保留上次有效配置");
        }
    }
}
