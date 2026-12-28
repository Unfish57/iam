package com.iam.verify.utils;

import com.iam.common.core.constant.SecurityConstants;
import com.iam.common.core.constant.TokenConstants;
import com.iam.common.core.constant.UserConstants;
import com.iam.common.core.context.SecurityContextHolder;
import com.iam.common.core.utils.ServletUtils;
import com.iam.common.core.utils.StringUtils;
import com.iam.verify.model.LoginUser;

import jakarta.servlet.http.HttpServletRequest;

/**
 * 权限获取工具类
 *
 * @author unfish
 */
public class SecurityUtils {
    /**
     * 获取用户ID
     */
    public static Long getUserId() {
        return SecurityContextHolder.getUserId();
    }

    /**
     * 获取用户名称
     */
    public static String getUserName() {
        return SecurityContextHolder.getUserName();
    }

    /**
     * 获取用户key
     */
    public static String getUserKey() {
        return SecurityContextHolder.getUserKey();
    }

    /**
     * 获取用户昵称
     */
    public static String getUserNickname() {
        return SecurityContextHolder.getNickname();
    }

    /**
     * 获取登录用户信息
     */
    public static LoginUser getLoginUser() {
        return SecurityContextHolder.get(SecurityConstants.LOGIN_USER, LoginUser.class);
    }

    public static boolean hasPerms(String... perms) {
        if (perms == null || perms.length == 0) {
            return true;
        }
        LoginUser loginUser = getLoginUser();
        if (StringUtils.isNull(loginUser) || StringUtils.isEmpty(loginUser.getPermissions())) {
            return false;
        }
        // 判断是否包含 *
        if (loginUser.getPermissions().contains("*:*:*")) {
            return true;
        }
        for (String perm : perms) {
            if (perm != null && loginUser.getPermissions().contains(perm)) {
                return true;
            }
        }
        return false;
    }

    /**
     * 获取请求token
     */
    public static String getToken() {
        return getToken(ServletUtils.getRequest());
    }

    /**
     * 根据request获取请求token
     */
    public static String getToken(HttpServletRequest request) {
        // 从header获取token标识
        String token = request.getHeader(SecurityConstants.AUTHORIZATION_HEADER);
        return replaceTokenPrefix(token);
    }

    /**
     * 裁剪token前缀
     */
    public static String replaceTokenPrefix(String token) {
        // 如果前端设置了令牌前缀，则裁剪掉前缀
        if (StringUtils.isNotEmpty(token) && token.startsWith(TokenConstants.PREFIX)) {
            token = token.replaceFirst(TokenConstants.PREFIX, "");
        }
        return token;
    }

    /**
     * 是否为管理员
     *
     * @param userId 用户ID
     * @return 结果
     */
    public static boolean isAdmin(Long userId) {
        return UserConstants.isAdmin(userId);
    }
}
