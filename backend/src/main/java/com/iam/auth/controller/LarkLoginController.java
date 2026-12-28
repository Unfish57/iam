package com.iam.auth.controller;

import com.iam.auth.req.LarkBindReq;
import com.iam.auth.req.LarkReq;
import com.iam.auth.service.LarkLoginService;
import com.iam.common.core.domain.ApiResponse;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

/**
 * 飞书登录
 *
 * @author unfish
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/auth/lark")
public class LarkLoginController {

    @Autowired
    private LarkLoginService larkLoginService;

    /**
     * 飞书登录
     *
     * @param req 需要AES加密
     * @return 登录结果
     */
    @PostMapping("/login")
    public ApiResponse<?> login(@RequestBody LarkReq req) {
        return larkLoginService.login(req.getCode(), req.getAppKey());
    }

    /**
     * 飞书绑定
     *
     * @param req 需要AES加密
     * @return 绑定结果
     */
    @PostMapping("/bind")
    public ApiResponse<?> bind(@RequestBody LarkBindReq req) {
        return larkLoginService.bind(req);
    }
}
