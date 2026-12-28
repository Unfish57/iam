package com.iam.facade.system.controller;

import com.iam.common.core.web.domain.AjaxResult;
import com.iam.common.core.web.page.TableDataInfo;
import com.iam.common.core.web.page.TableSupport;
import com.iam.common.log.annotation.Log;
import com.iam.common.log.enums.BusinessType;
import com.iam.data.service.ISysUserOnlineService;
import com.iam.security.annotation.RequiresPermissions;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;

/**
 * 使用管理端的 system 权限前缀，避免普通业务应用的同名操作获得平台管理能力。
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/system/online")
public class SysUserOnlineController {
    private final ISysUserOnlineService userOnlineService;

    public record LogoutRequest(String tokenId) {
    }

    @Log(title = "查询在线会话", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:online:list")
    @GetMapping("/list")
    public TableDataInfo list(String ipaddr, String userName) {
        var page = TableSupport.getPageDomain();
        return userOnlineService.list(ipaddr, userName, page.getPageNum(), page.getPageSize());
    }

    /**
     * 会话编号放在请求体中，避免写入访问日志。
     */
    @RequiresPermissions("system:online:forceLogout")
    @Log(title = "强制下线", businessType = BusinessType.FORCE)
    @PostMapping("/logout")
    public AjaxResult forceLogout(@RequestBody LogoutRequest request) {
        userOnlineService.forceLogout(request.tokenId());
        return AjaxResult.success();
    }

    /**
     * 兼容旧版管理客户端。
     */
    @RequiresPermissions("system:online:forceLogout")
    @Log(title = "强制下线", businessType = BusinessType.FORCE)
    @DeleteMapping("/{tokenId}")
    public AjaxResult forceLogoutById(@PathVariable String tokenId) {
        userOnlineService.forceLogout(tokenId);
        return AjaxResult.success();
    }
}
