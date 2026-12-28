package com.iam.verify.feign;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.convert.DurationStyle;
import org.springframework.cloud.context.environment.EnvironmentChangeEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * Feign 子上下文复用父容器中的策略，避免只刷新配置而继续使用创建客户端时的超时。
 */
@Component
public class FailoverPolicy {
    private static final Logger log = LoggerFactory.getLogger(FailoverPolicy.class);
    private final Environment environment;
    private volatile Settings current;

    record Settings(Duration connect, Duration read, Duration open) {
    }

    public FailoverPolicy(Environment environment) {
        this.environment = environment;
        current = read();
    }

    Settings current() {
        return current;
    }

    private Duration duration(String name, String fallback, int maxSeconds) {
        Duration value = DurationStyle.detectAndParse(environment.getProperty("iam.failover." + name, fallback));
        if (value.compareTo(Duration.ofMillis(1)) < 0 || value.compareTo(Duration.ofSeconds(maxSeconds)) > 0)
            throw new IllegalArgumentException(name);
        return value;
    }

    private Settings read() {
        return new Settings(duration("connect-timeout", "300ms", 30), duration("read-timeout", "800ms", 60),
                duration("open-duration", "3s", 600));
    }

    @EventListener
    public synchronized void reload(EnvironmentChangeEvent event) {
        try {
            Settings next = read();
            if (!next.equals(current)) {
                current = next;
                log.info("IAM 鉴权策略已刷新 {}", next);
            }
        } catch (RuntimeException ex) {
            log.warn("拒绝无效鉴权策略，保留上次有效配置");
        }
    }
}
