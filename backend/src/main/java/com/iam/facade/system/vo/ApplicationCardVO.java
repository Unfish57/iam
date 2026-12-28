package com.iam.facade.system.vo;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 应用门户卡片展示对象 用于前端应用门户页面显示应用卡片信息
 *
 * @author unfish
 */
@Data
public class ApplicationCardVO {
    /**
     * 应用ID（主键）
     */
    private Long appId;

    /**
     * 应用编码（唯一标识，如admin-web）
     */
    private String appCode;

    /**
     * 应用名称（展示用）
     */
    private String appName;

    /**
     * 应用类型（WEB-网页应用，APP-移动端应用，API-接口服务）
     */
    private String appType;

    /**
     * 认证回调地址（多个用逗号分隔）
     */
    private String redirectUrl;

    /**
     * 状态（0-禁用，1-启用）
     */
    private String status;

    /**
     * 是否内部应用（0-否，1-是）
     */
    private String isInternal;

    /**
     * 应用图标URL
     */
    private String icon;

    /**
     * 应用描述
     */
    private String description;

    /**
     * 创建时间
     */
    private LocalDateTime createdAt;
}
