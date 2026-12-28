package com.iam.security.service;

import com.iam.data.mapper.SysAuthVersionMapper;

import org.apache.ibatis.executor.Executor;
import org.apache.ibatis.mapping.MappedStatement;
import org.apache.ibatis.plugin.*;
import org.springframework.stereotype.Component;

import java.sql.Connection;
import java.util.Set;

/**
 * 在 MyBatis-Plus 的同一执行器中提交或回滚授权变更和共享版本号。
 */
@Component
@Intercepts(
    @Signature(
        type = Executor.class,
        method = "update",
        args = {MappedStatement.class, Object.class}))
public class AuthorizationRevisionInterceptor implements Interceptor {
    private static final Set<String> MAPPERS =
        Set.of(
            "SysApplicationMapper",
            "SysUserMapper",
            "SysUserRoleMapper",
            "SysUserPostMapper",
            "SysRoleMapper",
            "SysRoleMenuMapper",
            "SysRoleDeptMapper",
            "SysMenuMapper",
            "SysDeptMapper");

    @Override
    public Object intercept(Invocation invocation) throws Throwable {
        var statement = (MappedStatement) invocation.getArgs()[0];
        var id = statement.getId();
        int end = id.lastIndexOf('.');
        if (end < 0 || !MAPPERS.contains(id.substring(id.lastIndexOf('.', end - 1) + 1, end)))
            return invocation.proceed();

        // 登录时间和 IP 的更新不改变访问权限，不应使全体用户的缓存失效。
        if (id.endsWith(".SysUserMapper.recordLogin")) {
            return invocation.proceed();
        }

        var executor = (Executor) invocation.getTarget();
        Connection connection = executor.getTransaction().getConnection();
        // 已有事务由 Spring 负责。独立的自动提交语句先启用本地事务。
        boolean local = connection.getAutoCommit();
        if (local) connection.setAutoCommit(false);
        try {
            // 先取版本行写锁。版本缺失时拒绝业务写入，避免产生未标记的权限变更。
            var bump = statement.getConfiguration().getMappedStatement(
                SysAuthVersionMapper.class.getName() + ".advance");
            if (executor.update(bump, null) != 1) {
                throw new IllegalStateException("授权版本未初始化");
            }
            var result = invocation.proceed();
            if (local) connection.commit();
            return result;
        } catch (Throwable e) {
            if (local) connection.rollback();
            throw e;
        } finally {
            if (local) connection.setAutoCommit(true);
        }
    }
}
