package com.iam.data.service.impl;

import com.iam.api.model.LoginUser;
import com.iam.common.core.constant.CacheConstants;
import com.iam.common.core.exception.ServiceException;
import com.iam.common.core.web.page.TableDataInfo;
import com.iam.data.entity.SysUserOnline;
import com.iam.data.service.ISysUserOnlineService;
import com.iam.redis.service.RedisService;
import com.iam.security.service.TokenService;
import com.iam.security.utils.SecurityUtils;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.Objects;
import java.util.UUID;

/**
 * 在线列表按会话展示，同一账号在不同终端登录时可单独下线。
 */
@Service
@RequiredArgsConstructor
public class SysUserOnlineServiceImpl implements ISysUserOnlineService {
    private final RedisService redis;

    @Override
    public TableDataInfo list(String ipaddr, String userName, int pageNum, int pageSize) {
        if (pageNum < 1 || pageSize < 1 || pageSize > 100) {
            throw new ServiceException("页码必须为正数，每页可显示 1 至 100 条会话", 400);
        }
        String current = SecurityUtils.getUserKey();
        boolean admin = SecurityUtils.isAdmin(SecurityUtils.getUserId());
        var sessions = new ArrayList<SysUserOnline>();
        redis.scanValues(CacheConstants.LOGIN_TOKEN_KEY + "*", LoginUser.class, user -> {
            if (matches(ipaddr, user.getIpaddr()) && matches(userName, user.getUsername())) {
                sessions.add(new SysUserOnline(
                    user.getToken(), user.getUsername(), user.getIpaddr(), user.getLoginTime(),
                    user.getExpireTime(), Objects.equals(current, user.getToken()),
                    !admin && SecurityUtils.isAdmin(user.getUserid())));
            }
        });
        // Redis 的游标顺序不固定。时间相同时用编号打破平局，确保静态数据翻页稳定。
        sessions.sort(Comparator.comparing(SysUserOnline::loginTime,
            Comparator.nullsLast(Comparator.reverseOrder())).thenComparing(SysUserOnline::tokenId));
        int from = (int) Math.min(sessions.size(), (long) (pageNum - 1) * pageSize);
        int to = Math.min(sessions.size(), from + pageSize);
        var result = new TableDataInfo(sessions.subList(from, to), sessions.size());
        result.setCode(200);
        result.setMsg("查询成功");
        return result;
    }

    private boolean matches(String query, String value) {
        return query == null || query.isBlank() || query.trim().equals(value);
    }

    @Override
    public void forceLogout(String tokenId) {
        try {
            if (tokenId == null || !UUID.fromString(tokenId).toString().equals(tokenId)) {
                throw new IllegalArgumentException();
            }
        } catch (IllegalArgumentException ex) {
            throw new ServiceException("无效的会话编号", 400);
        }
        if (tokenId.equals(SecurityUtils.getUserKey())) {
            throw new ServiceException("请使用个人菜单退出当前会话", 400);
        }
        String key = TokenService.getTokenKey(tokenId);
        LoginUser user = redis.getCacheObject(key);
        if (user == null) return; // 会话可能在打开确认框后自然过期，重复下线是幂等操作。
        if (SecurityUtils.isAdmin(user.getUserid()) && !SecurityUtils.isAdmin(SecurityUtils.getUserId())) {
            throw new ServiceException("不能强制下线超级管理员", 403);
        }
        redis.deleteObject(key);
    }
}
