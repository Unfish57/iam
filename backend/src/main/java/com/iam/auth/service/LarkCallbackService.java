package com.iam.auth.service;

/**
 * 飞书事件回调处理
 *
 * @author unfish
 */
public interface LarkCallbackService {

    /**
     * 处理飞书回调请求
     *
     * @param appKey 主体标识: lark-原主体(默认), cs-第二主体
     * @param body   原始请求体
     * @return 响应体, url_verification返回challenge, 事件处理返回空对象
     */
    String handle(String appKey, String body) throws Exception;
}
