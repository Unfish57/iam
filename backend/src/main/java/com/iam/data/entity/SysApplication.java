package com.iam.data.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 应用表 @TableName sys_application
 */
@TableName(value = "sys_application")
@Data
public class SysApplication {
    /**
     * 应用ID（主键）
     */
    @TableId(value = "app_id", type = IdType.AUTO)
    private Long appId;

    /**
     * 应用编码（唯一标识，如admin-web）
     */
    @TableField(value = "app_code")
    private String appCode;

    /**
     * 应用名称（展示用）
     */
    @TableField(value = "app_name")
    private String appName;

    /**
     * 应用类型（WEB-网页应用，APP-移动端应用，API-接口服务）
     */
    @TableField(value = "app_type")
    private String appType;

    /**
     * 认证回调地址（多个用逗号分隔）
     */
    @TableField(value = "redirect_url")
    private String redirectUrl;

    /**
     * 状态（0-禁用，1-启用）
     */
    @TableField(value = "status")
    private Integer status;

    /**
     * 是否内部应用（0-否，1-是）
     */
    @TableField(value = "is_internal")
    private Integer isInternal;

    /**
     * 应用图标URL
     */
    @TableField(value = "icon")
    private String icon;

    /**
     * 应用描述
     */
    @TableField(value = "description")
    private String description;

    /**
     * 创建时间
     */
    @TableField(value = "created_at")
    private LocalDateTime createdAt;

    /**
     * 更新时间
     */
    @TableField(value = "updated_at")
    private LocalDateTime updatedAt;

    /**
     * 创建人
     */
    @TableField(value = "created_by")
    private String createdBy;

    /**
     * 更新人
     */
    @TableField(value = "updated_by")
    private String updatedBy;
}
