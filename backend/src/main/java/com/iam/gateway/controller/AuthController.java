package com.iam.gateway.controller;

import com.iam.api.domain.SysOperLog;
import com.iam.api.model.LoginUser;
import com.iam.application.ApplicationIdentityService;
import com.iam.common.log.service.AsyncLogService;
import com.iam.gateway.utils.ServletUtils;
import com.iam.security.annotation.InnerAuth;
import com.iam.security.utils.SecurityUtils;

import jakarta.servlet.http.HttpServletRequest;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/**
 * @author unfish
 */
@Slf4j
@RestController
@RequestMapping("/rpc/v1/iam/inner/auth")
public class AuthController {

    @Autowired
    private ApplicationIdentityService identities;

    @Autowired
    private AsyncLogService asyncLogService;

    @PostMapping("/saveAsyncLog")
    @InnerAuth
    public void saveAsyncLog(@RequestBody SysOperLog sysOperLog, HttpServletRequest request) {
        String appCode = ServletUtils.getAppCode(request);
        sysOperLog.setOperName(SecurityUtils.getUsername());
        try {
            sysOperLog.setAppCode(appCode);
            asyncLogService.saveSysLog(sysOperLog);
        } catch (Exception e) {
            log.error("日志保存异常", e);
        }
    }

    /**
     * 限定到当前 Bearer 会话，不接受调用方指定的 Redis 键。
     */
    @InnerAuth
    @PostMapping("/getLoginInfo")
    public LoginUser getLoginInfo(HttpServletRequest request) {
        String code = ServletUtils.getAppCode(request);
        LoginUser current = SecurityUtils.getLoginUser();
        if (code == null || code.isBlank()) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        var view =
                identities
                        .find(current, code)
                        .filter(
                                id ->
                                        id.permissions().contains("*:*:*")
                                                || id.permissions().contains(code))
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        LoginUser result = new LoginUser();
        result.setUserid(current.getUserid());
        result.setUsername(current.getUsername());
        // 不将 Redis 会话键或密码散列交给业务服务。
        result.setRoles(view.roles());
        result.setPermissions(view.permissions());
        var user = new com.iam.api.domain.SysUser();
        user.setUserId(current.getUserid());
        user.setUserName(current.getUsername());
        user.setNickName(view.user().getNickName());
        result.setSysUser(user);
        return result;
    }
}
