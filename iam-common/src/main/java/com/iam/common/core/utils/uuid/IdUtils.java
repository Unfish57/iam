package com.iam.common.core.utils.uuid;

/**
 * 生成标准与无连字符格式的随机标识。兼容旧的 fast 接口，统一使用 JDK 随机 UUID。
 */
public class IdUtils {
    public static String randomUUID() {
        return java.util.UUID.randomUUID().toString();
    }

    public static String simpleUUID() {
        return randomUUID().replace("-", "");
    }

    public static String fastUUID() {
        return randomUUID();
    }

    public static String fastSimpleUUID() {
        return simpleUUID();
    }
}
