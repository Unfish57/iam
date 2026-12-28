package com.iam.data.service.impl;

import com.iam.common.core.web.domain.BaseEntity;

import java.util.Date;

/**
 * 忽略客户端回传的历史审计字段，编辑时由 MyBatis-Plus 的非空更新策略保留原创建信息。
 */
final class EntityAudit {
    private EntityAudit() {
    }

    static void creating(BaseEntity entity) {
        entity.setCreateTime(new Date());
        entity.setUpdateBy(null);
        entity.setUpdateTime(null);
    }

    static void updating(BaseEntity entity) {
        entity.setCreateBy(null);
        entity.setCreateTime(null);
        entity.setUpdateTime(new Date());
    }
}
