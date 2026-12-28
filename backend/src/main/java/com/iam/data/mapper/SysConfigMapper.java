package com.iam.data.mapper;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.iam.common.core.utils.StringUtils;
import com.iam.data.entity.SysConfig;

public interface SysConfigMapper extends BaseMapper<SysConfig> {
    default LambdaQueryWrapper<SysConfig> filters(SysConfig filter) {
        var query = Wrappers.<SysConfig>lambdaQuery()
            .like(StringUtils.isNotBlank(filter.getConfigName()), SysConfig::getConfigName, filter.getConfigName())
            .like(StringUtils.isNotBlank(filter.getConfigKey()), SysConfig::getConfigKey, filter.getConfigKey())
            .eq(StringUtils.isNotBlank(filter.getConfigType()), SysConfig::getConfigType, filter.getConfigType())
            .orderByAsc(SysConfig::getConfigId);
        return QueryDates.from(filter).apply(query, SysConfig::getCreateTime);
    }

    default SysConfig byKey(String key) {
        return selectOne(Wrappers.<SysConfig>lambdaQuery().eq(SysConfig::getConfigKey, key));
    }
}
