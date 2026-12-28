package com.iam.gateway.filter;

import com.alibaba.fastjson2.JSONObject;
import com.iam.common.core.constant.CacheConstants;
import com.iam.common.core.constant.SecurityConstants;
import com.iam.common.core.constant.TokenConstants;
import com.iam.common.core.utils.JwtUtils;
import com.iam.common.core.utils.StringUtils;
import com.iam.common.response.OResult;
import com.iam.gateway.config.properties.IgnoreWhiteProperties;
import com.iam.redis.service.RedisService;

import io.jsonwebtoken.Claims;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.Map;

/**
 * 网关鉴权 - MVC 模式
 */
public class AuthFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(AuthFilter.class);

    private final IgnoreWhiteProperties ignoreWhite;
    private final RedisService redisService;
    private final JwtUtils jwt;

    // 构造函数注入
    public AuthFilter(IgnoreWhiteProperties ignoreWhite, RedisService redisService, JwtUtils jwt) {
        this.jwt = jwt;
        this.ignoreWhite = ignoreWhite;
        this.redisService = redisService;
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

            Claims claims;
            try {
                claims = jwt.parseToken(token);
            } catch (Exception e) {
                log.debug("令牌解析失败，类型 {}", e.getClass().getSimpleName());
                unauthorizedResponse(
                        response, JSONObject.toJSONString(OResult.fail("401", "令牌已过期或验证不正确")));
                return;
            }
            if (claims == null) {
                log.info("令牌已过期或验证不正确 url {}", url);
                unauthorizedResponse(
                        response, JSONObject.toJSONString(OResult.fail("401", "令牌已过期或验证不正确")));
                return;
            }

            String userkey;
            try {
                userkey = jwt.getUserKey(claims);
                boolean islogin = redisService.hasKey(getTokenKey(userkey));
                if (!islogin) {
                    log.info("登录状态已过期 url {}", url);
                    unauthorizedResponse(
                            response, JSONObject.toJSONString(OResult.fail("401", "登录状态已过期")));
                    return;
                }
            } catch (Exception e) {
                log.warn("会话读取失败，类型 {}", e.getClass().getSimpleName());
                unauthorizedResponse(
                        response, JSONObject.toJSONString(OResult.fail("401", "登录状态已过期")));
                return;
            }

            String userid;
            String username;
            try {
                userid = jwt.getUserId(claims);
                username = jwt.getUserName(claims);
                if (StringUtils.isEmpty(userid) || StringUtils.isEmpty(username)) {
                    log.info("令牌验证失败 url {}", url);
                    unauthorizedResponse(
                            response, JSONObject.toJSONString(OResult.fail("401", "令牌验证失败")));
                    return;
                }
            } catch (Exception e) {
                log.warn("令牌验证失败，类型 {}", e.getClass().getSimpleName());
                unauthorizedResponse(
                        response, JSONObject.toJSONString(OResult.fail("401", "令牌验证失败")));
                return;
            }

            // 设置用户信息到请求头中
            Map<String, String> headers = new HashMap<>();
            headers.put(SecurityConstants.USER_KEY, userkey);
            headers.put(SecurityConstants.DETAILS_USER_ID, userid);
            headers.put(SecurityConstants.DETAILS_USERNAME, username);

            HttpServletRequest wrappedRequest = new CustomHttpRequestWrapper(request, headers);

            filterChain.doFilter(wrappedRequest, response);
        } catch (Exception ex) {
            log.error("请求处理异常，类型 {}", ex.getClass().getSimpleName());
            response.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write(JSONObject.toJSONString(OResult.fail("500", "系统异常")));
        }
    }

    private String getToken(HttpServletRequest request) {
        String token = request.getHeader(SecurityConstants.AUTHORIZATION_HEADER);
        if (StringUtils.isNotEmpty(token) && token.startsWith(TokenConstants.PREFIX)) {
            token = token.replaceFirst(TokenConstants.PREFIX, "");
        }
        return token;
    }

    private String getTokenKey(String token) {
        return CacheConstants.LOGIN_TOKEN_KEY + token;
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

        public void removeHeader(String name) {
            customHeaders.remove(name);
        }
    }
}
