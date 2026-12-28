package com.iam.gateway.filter;

import com.iam.common.core.utils.ServletUtils;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * 黑名单 URL 过滤器 - MVC 模式
 */
public class BlackListUrlFilter extends OncePerRequestFilter {

    private List<Pattern> blacklistUrlPattern = new ArrayList<>();

    // 示例黑名单
    private List<String> blacklistUrl = List.of("/api/v1/admin/secret/**");

    public BlackListUrlFilter() {
        // 初始化黑名单正则表达式
        for (String pattern : blacklistUrl) {
            String regex = pattern.replaceAll("\\*\\*", "(.*)").replaceAll("\\*", "([^/]*)");
            blacklistUrlPattern.add(Pattern.compile(regex, Pattern.CASE_INSENSITIVE));
        }
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String url = request.getRequestURI();

        if (matchBlacklist(url)) {
            ServletUtils.writeJsonResponse(response, "请求地址不允许访问", HttpServletResponse.SC_FORBIDDEN);
            return;
        }

        filterChain.doFilter(request, response);
    }

    private boolean matchBlacklist(String url) {
        return !blacklistUrlPattern.isEmpty()
                && blacklistUrlPattern.stream().anyMatch(p -> p.matcher(url).matches());
    }
}
