package com.iam.common.core.utils.uuid;

import java.io.Serial;
import java.io.Serializable;
import java.security.SecureRandom;
import java.util.concurrent.ThreadLocalRandom;

/**
 * 兼容既有 UUID 类型和序列化格式。新代码可直接使用 {@link java.util.UUID}。
 */
public final class UUID implements Serializable, Comparable<UUID> {
    @Serial
    private static final long serialVersionUID = -1185015143654744140L;

    // 保留已有序列化字段，避免升级后旧值被反序列化为零。
    private final long mostSigBits;
    private final long leastSigBits;

    public UUID(long mostSigBits, long leastSigBits) {
        this.mostSigBits = mostSigBits;
        this.leastSigBits = leastSigBits;
    }

    private UUID(java.util.UUID value) {
        this(value.getMostSignificantBits(), value.getLeastSignificantBits());
    }

    private java.util.UUID value() {
        return new java.util.UUID(mostSigBits, leastSigBits);
    }

    public static UUID randomUUID() {
        return new UUID(java.util.UUID.randomUUID());
    }

    /**
     * 保留旧签名。会话标识也由这些入口签发，所有模式统一使用 JDK 的安全随机源。
     */
    public static UUID randomUUID(boolean isSecure) {
        return randomUUID();
    }

    public static UUID fastUUID() {
        return randomUUID();
    }

    public static UUID nameUUIDFromBytes(byte[] name) {
        return new UUID(java.util.UUID.nameUUIDFromBytes(name));
    }

    public static UUID fromString(String name) {
        return new UUID(java.util.UUID.fromString(name));
    }

    public long getLeastSignificantBits() {
        return leastSigBits;
    }

    public long getMostSignificantBits() {
        return mostSigBits;
    }

    public int version() {
        return value().version();
    }

    public int variant() {
        return value().variant();
    }

    public long timestamp() {
        return value().timestamp();
    }

    public int clockSequence() {
        return value().clockSequence();
    }

    public long node() {
        return value().node();
    }

    @Override
    public String toString() {
        return value().toString();
    }

    public String toString(boolean isSimple) {
        return isSimple ? toString().replace("-", "") : toString();
    }

    @Override
    public int hashCode() {
        return value().hashCode();
    }

    @Override
    public boolean equals(Object obj) {
        return obj instanceof UUID other
                && mostSigBits == other.mostSigBits
                && leastSigBits == other.leastSigBits;
    }

    @Override
    public int compareTo(UUID other) {
        return value().compareTo(other.value());
    }

    public static SecureRandom getSecureRandom() {
        return new SecureRandom();
    }

    /**
     * 供需要线程局部随机数的旧调用方使用。不要用于会话或凭据。
     */
    public static ThreadLocalRandom getRandom() {
        return ThreadLocalRandom.current();
    }
}
