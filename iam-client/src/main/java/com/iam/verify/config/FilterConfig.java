package com.iam.verify.config;

import com.iam.verify.feign.RemoteAuthService;
import com.iam.verify.fillter.AuthFilter;
import com.iam.verify.fillter.BlackListUrlFilter;
import com.iam.verify.fillter.XssFilter;
import com.iam.verify.properties.IgnoreWhiteProperties;
import com.iam.verify.properties.XssProperties;

import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.context.request.RequestContextListener;

@Configuration
public class FilterConfig {

    @Bean
    public FilterRegistrationBean<BlackListUrlFilter> blackListUrlFilter() {
        FilterRegistrationBean<BlackListUrlFilter> registration = new FilterRegistrationBean<>();
        registration.setFilter(new BlackListUrlFilter());
        registration.addUrlPatterns("/*");
        registration.setOrder(-400);
        return registration;
    }

    @Bean
    public FilterRegistrationBean<AuthFilter> authFilter(
            IgnoreWhiteProperties ignoreWhite, RemoteAuthService remoteAuthService) {
        FilterRegistrationBean<AuthFilter> registration = new FilterRegistrationBean<>();
        registration.setFilter(new AuthFilter(ignoreWhite, remoteAuthService));
        registration.addUrlPatterns("/*");
        registration.setOrder(-200);
        return registration;
    }

    @Bean
    public FilterRegistrationBean<XssFilter> xssFilter(XssProperties xssProperties) {
        FilterRegistrationBean<XssFilter> registration = new FilterRegistrationBean<>();
        registration.setFilter(new XssFilter(xssProperties));
        registration.addUrlPatterns("/*");
        registration.setOrder(-100);
        return registration;
    }

    @Bean("iamRequestContextListener")
    public RequestContextListener requestContextListener() {
        return new RequestContextListener();
    }
}
