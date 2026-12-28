package com.iam.redis.service;

import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;

/**
 * 缓存键为字符串，值按 Java 类型序列化。仅连接本应用独占的 Redis。 更换包名后，旧会话无法反序列化，需要重新登录。
 *
 * @author unfish
 */
@Component
public class RedisService {
    private final RedisTemplate<String, Object> cache = new RedisTemplate<>();

    public RedisService(org.springframework.data.redis.connection.RedisConnectionFactory factory) {
        cache.setConnectionFactory(factory);
        cache.setKeySerializer(
            new org.springframework.data.redis.serializer.StringRedisSerializer());
        cache.afterPropertiesSet();
    }

    /**
     * 一次性取走验证码，防止并发请求重复消费。
     */
    public String takeCode(String key) {
        return (String) cache.opsForValue().getAndDelete(key);
    }

    public boolean hasKey(String key) {
        return Boolean.TRUE.equals(cache.hasKey(key));
    }

    public Collection<String> keys(String pattern) {
        var keys = new HashSet<String>();
        scan(pattern, keys::add);
        return keys;
    }

    private void scan(String pattern, Consumer<String> visitor) {
        var options = ScanOptions.scanOptions().match(pattern).count(256).build();
        try (var cursor = cache.scan(options)) {
            cursor.forEachRemaining(visitor);
        }
    }

    /**
     * SCAN 可能重复返回键，且键在 MGET 前可能已过期。分批读取，避免全库阻塞和逐条往返。
     */
    public <T> void scanValues(String pattern, Class<T> type, Consumer<T> visitor) {
        var batch = new ArrayList<String>(128);
        var seen = new HashSet<String>();
        scan(pattern, key -> {
            if (!seen.add(key)) return;
            batch.add(key);
            if (batch.size() == 128) {
                readBatch(batch, type, visitor);
                batch.clear();
            }
        });
        if (!batch.isEmpty()) readBatch(batch, type, visitor);
    }

    private <T> void readBatch(List<String> batch, Class<T> type, Consumer<T> visitor) {
        List<Object> values = cache.opsForValue().multiGet(batch);
        if (values == null) throw new IllegalStateException("无法读取缓存");
        for (var value : values) {
            if (value != null) visitor.accept(type.cast(value));
        }
    }

    public boolean replaceIfPresent(String key, Object value, long ttl, TimeUnit unit) {
        return Boolean.TRUE.equals(cache.opsForValue().setIfPresent(key, value, ttl, unit));
    }

    public void deleteObject(String key) {
        cache.delete(key);
    }

    public void deleteObject(Collection<String> keys) {
        cache.delete(keys);
    }

    @SuppressWarnings("unchecked")
    public <T> T getCacheObject(String key) {
        return (T) cache.opsForValue().get(key);
    }

    public void setCacheObject(String key, Object value) {
        cache.opsForValue().set(key, value);
    }

    public void setCacheObject(String key, Object value, long ttl, TimeUnit unit) {
        cache.opsForValue().set(key, value, ttl, unit);
    }
}
