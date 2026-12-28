package com.iam.verify.fillter;

import com.alibaba.fastjson2.JSONObject;
import com.iam.common.core.constant.SecurityConstants;
import com.iam.common.core.constant.TokenConstants;
import com.iam.common.core.context.SecurityContextHolder;
import com.iam.common.core.utils.StringUtils;
import com.iam.common.response.OResult;
import com.iam.verify.feign.RemoteAuthService;
import com.iam.verify.model.LoginUser;
import com.iam.verify.properties.IgnoreWhiteProperties;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.*;

/**
 * 网关鉴权 - MVC 模式
 */
public class AuthFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(AuthFilter.class);

    private final IgnoreWhiteProperties ignoreWhite;
    private final RemoteAuthService remoteAuthService;

    // 构造函数注入
    public AuthFilter(IgnoreWhiteProperties ignoreWhite, RemoteAuthService remoteAuthService) {
        this.ignoreWhite = ignoreWhite;
        this.remoteAuthService = remoteAuthService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        try {
            String url = request.getRequestURI();

            // 跳过不需要验证的路径
            if (StringUtils.matches(url, ignoreWhite.getWhites())) {
                log.info("跳过验证的路径: {}", url);
                filterChain.doFilter(request, response);
                return;
            }

            String token = getToken(request);
            if (StringUtils.isEmpty(token)) {
                log.info("令牌不能为空 url {}", url);
                unauthorizedResponse(
                        response, JSONObject.toJSONString(OResult.fail("401", "令牌不能为空")));
                return;
            }

            // 由 IAM 核验令牌、Redis 会话及应用授权。业务服务不持有 JWT 签名密钥。
            LoginUser loginInfo;
            try {
                loginInfo = resolveIdentity();
            } catch (feign.FeignException error) {
                int status =
                        switch (error.status()) {
                            case 401, 403 -> error.status();
                            default -> 503;
                        };
                response.sendError(status);
                return;
            }
            if (loginInfo == null
                    || loginInfo.getUserid() == null
                    || loginInfo.getSysUser() == null) {
                response.sendError(401);
                return;
            }
            String userid = loginInfo.getUserid().toString();
            String username = loginInfo.getUsername();
            String nickname = loginInfo.getSysUser().getNickName();

            // 设置用户信息到请求头中
            Map<String, String> headers = new HashMap<>();
            headers.put(SecurityConstants.USER_KEY, ""); // 屏蔽外部传入的会话键
            headers.put(SecurityConstants.DETAILS_USER_ID, userid);
            headers.put(SecurityConstants.DETAILS_USERNAME, username);
            headers.put(SecurityConstants.DETAILS_NICKNAME, nickname);

            // 设置用户信息
            SecurityContextHolder.set(SecurityConstants.LOGIN_USER, loginInfo);

            HttpServletRequest wrappedRequest = new CustomHttpRequestWrapper(request, headers);

            filterChain.doFilter(wrappedRequest, response);
        } finally {
            SecurityContextHolder.remove();
        }
    }

    /**
     * 实例摘除与连接关闭之间可能存在短暂间隔。只在未收到 HTTP 响应时 对身份查询重选一次实例，避免重放业务写入或重试权限拒绝。
     */
    private LoginUser resolveIdentity() {
        try {
            return remoteAuthService.getLoginInfo();
        } catch (feign.RetryableException error) {
            if (error.status() != -1) throw error;
            log.warn("IAM 身份查询连接失败，重新选择实例");
            return remoteAuthService.getLoginInfo();
        }
    }

    public static String getToken(HttpServletRequest request) {
        String token = request.getHeader(SecurityConstants.AUTHORIZATION_HEADER);
        if (StringUtils.isNotEmpty(token) && token.startsWith(TokenConstants.PREFIX)) {
            token = token.replaceFirst(TokenConstants.PREFIX, "");
        }
        return token;
    }

    private void unauthorizedResponse(HttpServletResponse response, String jsonMsg)
            throws IOException {
        response.setCharacterEncoding("UTF-8");
        response.setContentType("application/json");
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.getWriter().write(jsonMsg);
    }

    /**
     * 自定义 Request 包装类，支持添加 Header
     */
    public static class CustomHttpRequestWrapper extends HttpServletRequestWrapper {

        private final Map<String, String> customHeaders;

        public CustomHttpRequestWrapper(HttpServletRequest request, Map<String, String> headers) {
            super(request);
            this.customHeaders = new HashMap<>(headers);
        }

        @Override
        public String getHeader(String name) {
            String value = customHeaders.get(name);
            return value != null ? value : super.getHeader(name);
        }

        @Override
        public Enumeration<String> getHeaderNames() {
            return Collections.enumeration(customHeaders.keySet());
        }
    }
}
