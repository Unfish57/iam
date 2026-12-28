package com.iam.auth.controller;

import com.iam.auth.service.LarkCallbackService;
import com.iam.common.core.exception.ServiceException;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * 飞书事件回调入口
 *
 * <p>支持双主体: appKey=lark(默认)-原主体, appKey=cs-第二主体 处理:
 * url_verification验证、contact.user.created_v3入职、contact.user.deleted_v3离职
 *
 * @author unfish
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/lark")
public class LarkCallbackController {

    @Autowired
    private LarkCallbackService larkCallbackService;

    /**
     * 飞书事件回调
     *
     * @param appKey 主体标识: lark-原主体(默认), cs-第二主体
     * @param body   原始请求体
     * @return 响应结果, url_verification返回challenge, 事件处理返回空对象
     */
    @PostMapping("/callback")
    public ResponseEntity<String> callback(
            @RequestParam(value = "appKey", required = false) String appKey,
            @RequestBody String body) {
        try {
            String result = larkCallbackService.handle(appKey, body);
            return ResponseEntity.ok(result);
        } catch (ServiceException e) {
            log.warn("飞书回调校验失败: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(e.getMessage());
        } catch (Exception e) {
            log.error("飞书回调处理异常", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("处理失败");
        }
    }
}
