package com.iam.security.service;

import com.iam.api.model.LoginUser;
import com.iam.auth.config.LoginPolicy;
import com.iam.common.core.constant.CacheConstants;
import com.iam.common.core.constant.SecurityConstants;
import com.iam.common.core.utils.JwtUtils;
import com.iam.common.core.utils.ServletUtils;
import com.iam.common.core.utils.StringUtils;
import com.iam.common.core.utils.ip.IpUtils;
import com.iam.common.core.utils.uuid.IdUtils;
import com.iam.redis.service.RedisService;
import com.iam.security.utils.SecurityUtils;

import jakarta.servlet.http.HttpServletRequest;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * token验证处理
 *
 * @author unfish
 */
@Component
public class TokenService {
    @Autowired
    private LoginPolicy policy;
    private static final Logger log = LoggerFactory.getLogger(TokenService.class);

    @Autowired
    private JwtUtils jwt;

    @Autowired
    private AuthorizationSnapshots snapshots;

    @Autowired
    private RedisService redisService;

    protected static final long MILLIS_SECOND = 1000;

    protected static final long MILLIS_MINUTE = 60 * MILLIS_SECOND;

    private static final String ACCESS_TOKEN = CacheConstants.LOGIN_TOKEN_KEY;

    /**
     * 将会话写入 Redis，JWT 只携带会话标识及基础身份信息。 网关同时验证签名和会话是否存在，因此退出后原令牌立即失效。
     */
    public Map<String, Object> createToken(LoginUser loginUser) {
        String token = IdUtils.fastUUID();
        Long userId = loginUser.getSysUser().getUserId();
        String userName = loginUser.getSysUser().getUserName();
        String nickName = loginUser.getSysUser().getNickName();
        loginUser.setToken(token);
        loginUser.setUserid(userId);
        loginUser.setUsername(userName);
        loginUser.setIpaddr(IpUtils.getIpAddr());
        long tokenExpireTime = policy.current().sessionMinutes();
        loginUser.setLoginTime(System.currentTimeMillis());
        loginUser.setExpireTime(loginUser.getLoginTime() + tokenExpireTime * MILLIS_MINUTE);
        redisService.setCacheObject(
            getTokenKey(token), sessionRecord(loginUser), tokenExpireTime, TimeUnit.MINUTES);

        // Jwt存储信息
        Map<String, Object> claimsMap = new HashMap<String, Object>();
        claimsMap.put(SecurityConstants.USER_KEY, token);
        claimsMap.put(SecurityConstants.DETAILS_USER_ID, userId);
        claimsMap.put(SecurityConstants.DETAILS_USERNAME, userName);
        claimsMap.put(SecurityConstants.DETAILS_NICKNAME, nickName);

        // 接口返回信息
        Map<String, Object> rspMap = new HashMap<String, Object>();
        rspMap.put("access_token", jwt.createToken(claimsMap));
        rspMap.put("expires_in", tokenExpireTime);
        return rspMap;
    }

    /**
     * 获取用户身份信息
     *
     * @return 用户信息
     */
    public LoginUser getLoginUser() {
        return getLoginUser(ServletUtils.getRequest());
    }

    /**
     * 获取用户身份信息
     *
     * @return 用户信息
     */
    public LoginUser getLoginUser(HttpServletRequest request) {
        // 获取请求携带的令牌
        String token = SecurityUtils.getToken(request);
        return getLoginUser(token);
    }

    /**
     * 获取用户身份信息
     *
     * @return 用户信息
     */
    public LoginUser getLoginUser(String token) {
        if (StringUtils.isEmpty(token)) return null;
        try {
            String key = getTokenKey(jwt.getUserKey(token));
            LoginUser user = redisService.getCacheObject(key);
            if (user != null && !snapshots.hydrate(user)) {
                redisService.deleteObject(key);
                return null;
            }
            return user;
        } catch (Exception e) {
            // 授权查询异常时不能返回 Redis 里上一次的权限。
            log.error("获取用户信息失败，拒绝使用旧会话权限：{}", e.getClass().getSimpleName());
            return null;
        }
    }

    /**
     * 设置用户身份信息
     */
    public void setLoginUser(LoginUser loginUser) {
        if (StringUtils.isNotNull(loginUser) && StringUtils.isNotEmpty(loginUser.getToken())) {
            refreshToken(loginUser);
        }
    }

    /**
     * 删除用户缓存信息
     */
    public void delLoginUser(String token) {
        if (StringUtils.isNotEmpty(token)) {
            String userkey = jwt.getUserKey(token);
            redisService.deleteObject(getTokenKey(userkey));
        }
    }

    /**
     * 验证令牌有效期，剩余时间进入续期窗口时，自动刷新缓存
     *
     * @param loginUser 登录信息
     */
    public boolean verifyToken(LoginUser loginUser) {
        long expireTime = loginUser.getExpireTime();
        long currentTime = System.currentTimeMillis();
        var settings = policy.current();
        if (expireTime - currentTime <= settings.refreshMinutes() * MILLIS_MINUTE) {
            return refreshToken(loginUser, settings.sessionMinutes());
        }
        return true;
    }

    /**
     * 刷新令牌有效期
     *
     * @param loginUser 登录信息
     */
    public boolean refreshToken(LoginUser loginUser) {
        return refreshToken(loginUser, policy.current().sessionMinutes());
    }

    private boolean refreshToken(LoginUser loginUser, long tokenExpireTime) {
        // 强制下线、主动退出和超时均以 Redis 为准。续期只允许更新仍存在的会话。
        loginUser.setExpireTime(System.currentTimeMillis() + tokenExpireTime * MILLIS_MINUTE);
        return redisService.replaceIfPresent(
            getTokenKey(loginUser.getToken()), sessionRecord(loginUser), tokenExpireTime, TimeUnit.MINUTES);
    }

    /**
     * Redis 仅保留会话元数据。用户资料、密码摘要与角色集合不进入新会话，
     * 每次请求按授权版本重新装配，续期也不会修改首次登录时间。
     */
    static LoginUser sessionRecord(LoginUser source) {
        LoginUser record = new LoginUser();
        record.setUserid(source.getUserid());
        record.setUsername(source.getUsername());
        record.setToken(source.getToken());
        record.setLoginTime(source.getLoginTime());
        record.setExpireTime(source.getExpireTime());
        record.setIpaddr(source.getIpaddr());
        return record;
    }

    public static String getTokenKey(String token) {
        return ACCESS_TOKEN + token;
    }
}
