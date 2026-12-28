package com.iam.data.entity;

/**
 * 在线会话摘要。tokenId 是会话编号，不是可用于访问接口的 JWT。
 */
public record SysUserOnline(
    String tokenId,
    String userName,
    String ipaddr,
    Long loginTime,
    Long expireTime,
    boolean current,
    boolean protectedAccount) {
}
