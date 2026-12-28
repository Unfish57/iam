package com.iam.gateway.filter;

import com.alibaba.fastjson2.JSON;
import com.alibaba.fastjson2.JSONObject;
import com.iam.common.core.utils.ServletUtils;
import com.iam.common.core.utils.StringUtils;
import com.iam.gateway.config.properties.CaptchaProperties;
import com.iam.gateway.http.CachedBodyHttpServletRequest;
import com.iam.gateway.service.ValidateCodeService;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.web.filter.OncePerRequestFilter;

import java.io.BufferedReader;
import java.io.IOException;

/**
 * 验证码过滤器 - MVC 模式
 *
 * @author unfish
 */
public class ValidateCodeFilter extends OncePerRequestFilter {

    private static final String[] VALIDATE_URL = new String[]{"/api/v1/auth/login"};

    private final ValidateCodeService validateCodeService;

    private final CaptchaProperties captchaProperties;

    // 改为构造器注入
    public ValidateCodeFilter(
            ValidateCodeService validateCodeService, CaptchaProperties captchaProperties) {
        this.validateCodeService = validateCodeService;
        this.captchaProperties = captchaProperties;
    }

    private static final String CODE = "code";
    private static final String USERNAME = "username";
    private static final String UUID = "uuid";

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String url = request.getRequestURI();

        // 非登录请求或验证码关闭，不处理
        if (!StringUtils.equalsAnyIgnoreCase(url, VALIDATE_URL)
                || !captchaProperties.getEnabled()) {
            filterChain.doFilter(request, response);
            return;
        }

        // 包装请求以缓存 body
        CachedBodyHttpServletRequest wrappedRequest = new CachedBodyHttpServletRequest(request);

        try {
            JSONObject obj = readJsonBody(wrappedRequest);

            if (obj == null
                    || !obj.containsKey(USERNAME)
                    || !obj.containsKey(CODE)
                    || !obj.containsKey(UUID)) {
                ServletUtils.writeJsonResponse(
                        response, "请提供验证码和请求标识", HttpServletResponse.SC_BAD_REQUEST);
                return;
            }

            validateCodeService.checkCaptcha(
                    obj.getString(USERNAME), obj.getString(CODE), obj.getString(UUID));
        } catch (Exception e) {
            ServletUtils.writeJsonResponse(
                    response, e.getMessage(), HttpServletResponse.SC_BAD_REQUEST);
            return;
        }

        filterChain.doFilter(wrappedRequest, response);
    }

    /**
     * 读取 JSON 请求体
     */
    private JSONObject readJsonBody(HttpServletRequest request) throws IOException {
        StringBuilder sb = new StringBuilder();
        BufferedReader reader = request.getReader();
        char[] buff = new char[1024];
        int len;
        while ((len = reader.read(buff)) > 0) {
            sb.append(buff, 0, len);
        }
        String body = sb.toString();

        // 处理空请求体的情况
        if (StringUtils.isEmpty(body)) {
            return null;
        }

        try {
            return JSON.parseObject(body);
        } catch (Exception e) {
            // JSON解析失败时返回null，由调用方处理
            return null;
        }
    }
}
