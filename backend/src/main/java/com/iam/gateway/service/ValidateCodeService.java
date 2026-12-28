package com.iam.gateway.service;

/**
 * 验证码处理
 *
 * @author unfish
 */
public interface ValidateCodeService {
    /**
     * 校验验证码
     */
    void checkCaptcha(String username, String code, String uuid) throws Exception;
}
