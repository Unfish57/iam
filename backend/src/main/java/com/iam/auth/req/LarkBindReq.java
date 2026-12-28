package com.iam.auth.req;

import lombok.Data;

/**
 * @author unfish
 */
@Data
public class LarkBindReq {
    /**
     * 用户名 AES加密
     */
    private String userName;

    /**
     * 密码 AES加密
     */
    private String password;

    /**
     * openId AES加密
     */
    private String openId;

    /**
     * 飞书主体标识: lark-原主体(默认), cs-第二主体
     */
    private String appKey;
}
