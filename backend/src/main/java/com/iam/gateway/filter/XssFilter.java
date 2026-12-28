package com.iam.gateway.filter;

import com.iam.common.core.utils.StringUtils;
import com.iam.common.core.xss.JsonTextPolicy;
import com.iam.gateway.config.properties.XssProperties;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.util.StreamUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.ByteArrayInputStream;
import java.io.IOException;

/**
 * 跨站脚本过滤器 - MVC 模式
 *
 * @author unfish
 */
@ConditionalOnProperty(value = "security.xss.enabled", havingValue = "true")
public class XssFilter extends OncePerRequestFilter {

    private final XssProperties xss;

    // 构造函数注入
    public XssFilter(XssProperties xss) {
        this.xss = xss;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String type = request.getContentType();
        if (!xss.getEnabled() || StringUtils.matches(request.getRequestURI(), xss.getExcludeUrls())
                || "GET".equalsIgnoreCase(request.getMethod()) || "DELETE".equalsIgnoreCase(request.getMethod())
                || type == null || !type.split(";", 2)[0].trim().equalsIgnoreCase("application/json")) {
            filterChain.doFilter(request, response);
            return;
        }

        byte[] body = StreamUtils.copyToByteArray(request.getInputStream());
        if (!JsonTextPolicy.accepts(body)) {
            response.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write("""
                    {"success":false,"code":400,"msg":"请提交有效的纯文本 JSON 数据"}
                    """);
            return;
        }
        filterChain.doFilter(new XssHttpRequestWrapper(request, body), response);
    }

    /**
     * 请求包装类，用于拦截并处理 body 内容
     */
    static class XssHttpRequestWrapper extends HttpServletRequestWrapper {

        private final byte[] rawData;

        public XssHttpRequestWrapper(HttpServletRequest request, byte[] rawData) {
            super(request);
            this.rawData = rawData;
        }

        @Override
        public ServletInputStream getInputStream() {
            return new DelegatingServletInputStream(new ByteArrayInputStream(rawData));
        }

        @Override
        public int getContentLength() {
            return rawData.length;
        }

        @Override
        public long getContentLengthLong() {
            return rawData.length;
        }
    }
}
