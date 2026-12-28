package com.iam.auth.controller;

import com.iam.api.model.LoginUser;
import com.iam.auth.config.AesProperties;
import com.iam.auth.form.LoginBody;
import com.iam.auth.service.SysLoginService;
import com.iam.auth.service.SysSmsService;
import com.iam.auth.utils.AESUtil;
import com.iam.common.core.domain.ApiResponse;
import com.iam.common.core.exception.ServiceException;
import com.iam.common.core.utils.JwtUtils;
import com.iam.common.core.utils.StringUtils;
import com.iam.security.auth.AuthUtil;
import com.iam.security.service.TokenService;
import com.iam.security.utils.SecurityUtils;

import jakarta.servlet.http.HttpServletRequest;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

import javax.crypto.BadPaddingException;

/**
 * token 控制
 *
 * @author unfish
 * @eo.api-type http
 * @eo.groupName iam.登录
 * @eo.path /api/v1/auth
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/auth")
public class TokenController {
    @Autowired
    private JwtUtils jwt;

    @Autowired
    private TokenService tokenService;

    @Autowired
    private SysLoginService sysLoginService;

    @Autowired
    private SysSmsService sysSmsService;

    @Autowired
    private AesProperties aesProperties;

    /**
     * @param form
     * @return ApiResponse
     * @eo.name login
     * @eo.url /login
     * @eo.method post
     * @eo.request-type json
     */
    @PostMapping("login")
    public ApiResponse<?> login(@RequestBody LoginBody form) {
        try {
            // 用户登录
            String userName =
                AESUtil.decrypt(
                    aesProperties.getKey(), aesProperties.getIv(), form.getUsername());
            String password =
                AESUtil.decrypt(
                    aesProperties.getKey(), aesProperties.getIv(), form.getPassword());
            LoginUser userInfo = sysLoginService.login(userName, password);

            // 获取登录token
            Map<String, Object> token = tokenService.createToken(userInfo);
            return ApiResponse.ok(token);
        } catch (ServiceException se) {
            log.warn("登录业务异常，类型 {}", se.getClass().getSimpleName());
            return ApiResponse.fail(se.getMessage());
        } catch (BadPaddingException be) {
            log.warn("登录解密异常，类型 {}", be.getClass().getSimpleName());
            return ApiResponse.fail("解密异常,请联系管理员");
        } catch (IllegalArgumentException ie) {
            log.warn("登录参数异常，类型 {}", ie.getClass().getSimpleName());
            return ApiResponse.fail("参数异常,请检查输入");
        } catch (Exception e) {
            log.warn("登录异常，类型 {}", e.getClass().getSimpleName());
            return ApiResponse.fail("登录异常");
        }
    }

    /**
     * @param request
     * @return ApiResponse
     * @eo.name logout
     * @eo.url /logout
     * @eo.method delete
     * @eo.request-type json
     */
    @DeleteMapping("logout")
    public ApiResponse<?> logout(HttpServletRequest request) {
        String token = SecurityUtils.getToken(request);
        if (StringUtils.isNotEmpty(token)) {
            String username = jwt.getUserName(token);
            // 删除用户缓存记录
            AuthUtil.logoutByToken(token);
            // 记录用户退出日志
            sysLoginService.logout(username);
        }
        return ApiResponse.ok();
    }

    /**
     * @return ApiResponse
     * @eo.name refresh
     * @eo.url /refresh
     * @eo.method post
     * @eo.request-type json
     */
    @PostMapping("refresh")
    public ApiResponse<?> refresh() {
        LoginUser loginUser = SecurityUtils.getLoginUser();
        if (loginUser == null || !tokenService.refreshToken(loginUser)) {
            return ApiResponse.fail(401, "会话已失效，请重新登录");
        }
        return ApiResponse.ok();
    }

    /**
     * @param form
     * @return ApiResponse
     * @eo.name sendSms
     * @eo.url /sendOtpSms
     * @eo.method post
     * @eo.request-type json
     */
    @PostMapping("sendOtpSms")
    public ApiResponse<?> sendSms(@RequestBody LoginBody form) {
        try {
            // 用户登录
            String userName =
                AESUtil.decrypt(
                    aesProperties.getKey(), aesProperties.getIv(), form.getUsername());
            String password =
                AESUtil.decrypt(
                    aesProperties.getKey(), aesProperties.getIv(), form.getPassword());
            return sysSmsService.sendCaptchaCode(userName, password);
        } catch (ServiceException se) {
            log.warn("发送验证码业务异常，类型 {}", se.getClass().getSimpleName());
            return ApiResponse.fail(se.getMessage());
        } catch (BadPaddingException be) {
            log.warn("发送验证码解密异常，类型 {}", be.getClass().getSimpleName());
            return ApiResponse.fail("解密异常,请联系管理员");
        } catch (IllegalArgumentException ie) {
            log.warn("发送验证码参数异常，类型 {}", ie.getClass().getSimpleName());
            return ApiResponse.fail("参数异常,请检查输入");
        } catch (Exception e) {
            log.warn("发送验证码异常，类型 {}", e.getClass().getSimpleName());
            return ApiResponse.fail("发送验证码异常");
        }
    }
}
