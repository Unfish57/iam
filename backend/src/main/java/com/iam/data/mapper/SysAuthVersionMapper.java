package com.iam.data.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.iam.data.entity.SysAuthVersion;

import org.apache.ibatis.annotations.Update;

public interface SysAuthVersionMapper extends BaseMapper<SysAuthVersion> {
    default long revision() {
        SysAuthVersion version = selectById(1);
        if (version == null) {
            throw new IllegalStateException("授权版本未初始化");
        }
        return version.getRevision();
    }

    @Update("UPDATE sys_auth_version SET revision = revision + 1 WHERE id = 1")
    int advance();
}
