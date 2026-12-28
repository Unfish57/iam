package com.iam.auth.req;

import lombok.Data;

/**
 * @author unfish
 */
@Data
public class LarkReq {
    /**
     * 授权码 AES加密
     */
    String code;

    /**
     * 飞书主体标识: lark-原主体(默认), cs-第二主体
     */
    String appKey;
}
