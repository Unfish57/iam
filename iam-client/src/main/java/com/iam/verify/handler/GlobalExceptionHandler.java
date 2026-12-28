package com.iam.verify.handler;

import com.iam.common.core.exception.auth.NotPermissionException;
import com.iam.common.response.OResult;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * 客户端只处理权限异常，让业务服务自行处理其他错误。
 */
@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler(NotPermissionException.class)
    @ResponseStatus(HttpStatus.FORBIDDEN)
    public OResult<Void> forbidden() {
        return OResult.fail("403", "权限不足");
    }
}
