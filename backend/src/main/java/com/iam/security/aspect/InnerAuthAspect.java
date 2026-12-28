package com.iam.security.aspect;

import com.iam.common.core.constant.SecurityConstants;
import com.iam.common.core.exception.InnerAuthException;
import com.iam.common.core.utils.ServletUtils;
import com.iam.common.core.utils.StringUtils;
import com.iam.security.annotation.InnerAuth;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * 内部服务调用验证处理
 *
 * @author unfish
 */
@Aspect
@Component
public class InnerAuthAspect implements Ordered {
    // 来源标记不能证明调用方身份。未配置服务凭证时关闭内部接口。
    @Value("${iam.rpc.secret:}")
    private String secret;

    @Around("@annotation(innerAuth)")
    public Object innerAround(ProceedingJoinPoint point, InnerAuth innerAuth) throws Throwable {
        String source = ServletUtils.getRequest().getHeader(SecurityConstants.FROM_SOURCE);
        // 内部请求验证
        String supplied = ServletUtils.getRequest().getHeader(SecurityConstants.RPC_SECRET);
        if (StringUtils.isBlank(secret)
                || supplied == null
                || !SecurityConstants.INNER.equals(source)
                || !MessageDigest.isEqual(
                secret.getBytes(StandardCharsets.UTF_8),
                supplied.getBytes(StandardCharsets.UTF_8))) {
            throw new InnerAuthException("没有内部访问权限，不允许访问");
        }

        String userid = ServletUtils.getRequest().getHeader(SecurityConstants.DETAILS_USER_ID);
        String username = ServletUtils.getRequest().getHeader(SecurityConstants.DETAILS_USERNAME);
        // 用户信息验证
        if (innerAuth.isUser() && (StringUtils.isEmpty(userid) || StringUtils.isEmpty(username))) {
            throw new InnerAuthException("没有设置用户信息，不允许访问 ");
        }
        return point.proceed();
    }

    /**
     * 确保在权限认证aop执行前执行
     */
    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 1;
    }
}
