package com.iam.gateway.config;

import com.iam.common.core.utils.JwtUtils;
import com.iam.gateway.config.properties.CaptchaProperties;
import com.iam.gateway.config.properties.IgnoreWhiteProperties;
import com.iam.gateway.config.properties.XssProperties;
import com.iam.gateway.filter.*;
import com.iam.gateway.service.ValidateCodeService;
import com.iam.redis.service.RedisService;

import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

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
    public FilterRegistrationBean<ValidateCodeFilter> validateCodeFilter(
            ValidateCodeService validateCodeService, CaptchaProperties captchaProperties) {

        FilterRegistrationBean<ValidateCodeFilter> registration = new FilterRegistrationBean<>();
        registration.setFilter(new ValidateCodeFilter(validateCodeService, captchaProperties));
        registration.addUrlPatterns("/*");
        registration.setOrder(-300);
        return registration;
    }

    @Bean
    public FilterRegistrationBean<AuthFilter> authFilter(
            IgnoreWhiteProperties ignoreWhite, RedisService redisService, JwtUtils jwt) {
        FilterRegistrationBean<AuthFilter> registration = new FilterRegistrationBean<>();
        registration.setFilter(new AuthFilter(ignoreWhite, redisService, jwt));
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
}
