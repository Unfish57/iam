package com.iam.common.core.utils;

import com.iam.common.core.constant.SecurityConstants;
import com.iam.common.core.text.Convert;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;

import java.util.List;
import java.util.Map;

/**
 * Jwt工具类
 *
 * @author unfish
 */
@org.springframework.stereotype.Component
public class JwtUtils {
    private final String secret;

    // 共享会话需要共享验签密钥。只有本机单实例模式可以临时生成密钥。
    public JwtUtils(org.springframework.core.env.Environment environment) {
        String key = environment.getProperty("IAM_JWT_SECRET");
        if (key == null || key.isBlank()) {
            if (environment.matchesProfiles("cloud", "local-nacos")) {
                throw new IllegalStateException("多实例模式必须设置 IAM_JWT_SECRET");
            }
            key =
                    java.util.Base64.getEncoder()
                            .encodeToString(new java.security.SecureRandom().generateSeed(64));
        }
        this.secret = key;
    }

    /**
     * 从数据声明生成令牌
     *
     * @param claims 数据声明
     * @return 令牌
     */
    public String createToken(Map<String, Object> claims) {
        String token =
                Jwts.builder()
                        .setClaims(claims)
                        .signWith(SignatureAlgorithm.HS512, secret)
                        .compact();
        return token;
    }

    /**
     * 从令牌中获取数据声明
     *
     * @param token 令牌
     * @return 数据声明
     */
    public Claims parseToken(String token) {
        return Jwts.parser().setSigningKey(secret).parseClaimsJws(token).getBody();
    }

    /**
     * 根据令牌获取用户标识
     *
     * @param token 令牌
     * @return 用户ID
     */
    public String getUserKey(String token) {
        Claims claims = parseToken(token);
        return getValue(claims, SecurityConstants.USER_KEY);
    }

    /**
     * 根据令牌获取用户标识
     *
     * @param claims 身份信息
     * @return 用户ID
     */
    public String getUserKey(Claims claims) {
        return getValue(claims, SecurityConstants.USER_KEY);
    }

    /**
     * 根据令牌获取用户ID
     *
     * @param token 令牌
     * @return 用户ID
     */
    public String getUserId(String token) {
        Claims claims = parseToken(token);
        return getValue(claims, SecurityConstants.DETAILS_USER_ID);
    }

    /**
     * 根据身份信息获取用户ID
     *
     * @param claims 身份信息
     * @return 用户ID
     */
    public String getUserId(Claims claims) {
        return getValue(claims, SecurityConstants.DETAILS_USER_ID);
    }

    /**
     * 根据令牌获取用户
     *
     * @param token 令牌
     * @return nickname
     */
    public String getNickname(String token) {
        Claims claims = parseToken(token);
        return getValue(claims, SecurityConstants.DETAILS_NICKNAME);
    }

    /**
     * 根据令牌获取用户
     *
     * @param claims 身份信息
     * @return nickname
     */
    public String getNickname(Claims claims) {
        return getValue(claims, SecurityConstants.DETAILS_NICKNAME);
    }

    /**
     * 根据令牌获取用户名
     *
     * @param token 令牌
     * @return 用户名
     */
    public String getUserName(String token) {
        Claims claims = parseToken(token);
        return getValue(claims, SecurityConstants.DETAILS_USERNAME);
    }

    /**
     * 根据身份信息获取用户名
     *
     * @param claims 身份信息
     * @return 用户名
     */
    public String getUserName(Claims claims) {
        return getValue(claims, SecurityConstants.DETAILS_USERNAME);
    }

    private static List<String> getListValue(Claims claims, String detailsAppCode) {
        return (List<String>) claims.get(detailsAppCode);
    }

    /**
     * 根据身份信息获取键值
     *
     * @param claims 身份信息
     * @param key    键
     * @return 值
     */
    public String getValue(Claims claims, String key) {
        return Convert.toStr(claims.get(key), "");
    }
}
