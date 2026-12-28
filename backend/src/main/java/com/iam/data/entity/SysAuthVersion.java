package com.iam.data.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import lombok.Getter;
import lombok.Setter;

/**
 * 跨 IAM 实例共享的授权版本，仅使用主键为 1 的一行。
 */
@Getter
@Setter
@TableName("sys_auth_version")
public class SysAuthVersion {
    @TableId(type = IdType.INPUT)
    private Integer id;
    private Long revision;
}
