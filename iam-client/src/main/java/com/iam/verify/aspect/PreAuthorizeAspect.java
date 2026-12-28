package com.iam.verify.aspect;

import com.iam.common.core.exception.auth.NotPermissionException;
import com.iam.verify.annotation.Logical;
import com.iam.verify.annotation.RequiresPermissions;
import com.iam.verify.utils.SecurityUtils;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.aop.support.AopUtils;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.stereotype.Component;

import java.lang.reflect.Method;
import java.util.Arrays;

/**
 * 类和方法上的权限约束分别生效，方法注解不能放宽类级约束。
 */
@Aspect
@Component
public class PreAuthorizeAspect {
    @Around(
            "@within(com.iam.verify.annotation.RequiresPermissions) ||"
                    + " @annotation(com.iam.verify.annotation.RequiresPermissions)")
    public Object around(ProceedingJoinPoint point) throws Throwable {
        Class<?> target = point.getTarget().getClass();
        Method method =
                AopUtils.getMostSpecificMethod(
                        ((MethodSignature) point.getSignature()).getMethod(), target);
        check(AnnotatedElementUtils.findMergedAnnotation(target, RequiresPermissions.class));
        check(AnnotatedElementUtils.findMergedAnnotation(method, RequiresPermissions.class));
        return point.proceed();
    }

    private void check(RequiresPermissions rule) {
        if (rule == null) return;
        String[] keys = rule.value();
        boolean granted =
                keys.length > 0
                        && (rule.logical() == Logical.AND
                        ? Arrays.stream(keys).allMatch(SecurityUtils::hasPerms)
                        : SecurityUtils.hasPerms(keys));
        if (!granted) throw new NotPermissionException("缺少业务操作权限");
    }
}
