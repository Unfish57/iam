package com.iam.security.interceptor;

import com.iam.api.model.LoginUser;
import com.iam.common.core.constant.SecurityConstants;
import com.iam.common.core.context.SecurityContextHolder;
import com.iam.common.core.utils.ServletUtils;
import com.iam.common.core.utils.StringUtils;
import com.iam.security.auth.AuthUtil;
import com.iam.security.utils.SecurityUtils;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.AsyncHandlerInterceptor;

/**
 * 自定义请求头拦截器，将Header数据封装到线程变量中方便获取 注意：此拦截器会同时验证当前用户有效期自动刷新有效期
 *
 * @author unfish
 */
public class HeaderInterceptor implements AsyncHandlerInterceptor {
    @Override
    public boolean preHandle(
        HttpServletRequest request, HttpServletResponse response, Object handler)
        throws Exception {
        if (!(handler instanceof HandlerMethod)) {
            return true;
        }

        SecurityContextHolder.setUserId(
            ServletUtils.getHeader(request, SecurityConstants.DETAILS_USER_ID));
        SecurityContextHolder.setUserName(
            ServletUtils.getHeader(request, SecurityConstants.DETAILS_USERNAME));
        SecurityContextHolder.setUserKey(
            ServletUtils.getHeader(request, SecurityConstants.USER_KEY));

        String token = SecurityUtils.getToken();
        if (StringUtils.isNotEmpty(token)) {
            LoginUser loginUser = AuthUtil.getLoginUser(token);
            if ((loginUser == null && StringUtils.isNotEmpty(SecurityContextHolder.getUserKey()))
                || (loginUser != null && !AuthUtil.verifyLoginUserExpire(loginUser))) {
                SecurityContextHolder.remove();
                response.setStatus(401);
                response.setContentType("application/json");
                response.getWriter().write("{\"code\":401}");
                return false;
            }
            if (StringUtils.isNotNull(loginUser)) {
                SecurityContextHolder.set(SecurityConstants.LOGIN_USER, loginUser);
            }
        }
        return true;
    }

    @Override
    public void afterCompletion(
        HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex)
        throws Exception {
        SecurityContextHolder.remove();
    }
}
