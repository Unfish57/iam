package com.iam.data.mapper;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.iam.api.domain.SysDictType;
import com.iam.common.core.utils.StringUtils;

public interface SysDictTypeMapper extends BaseMapper<SysDictType> {
    default LambdaQueryWrapper<SysDictType> filters(SysDictType filter) {
        var query = Wrappers.<SysDictType>lambdaQuery()
            .like(StringUtils.isNotBlank(filter.getDictName()), SysDictType::getDictName, filter.getDictName())
            .like(StringUtils.isNotBlank(filter.getDictType()), SysDictType::getDictType, filter.getDictType())
            .eq(StringUtils.isNotBlank(filter.getStatus()), SysDictType::getStatus, filter.getStatus())
            .orderByAsc(SysDictType::getDictId);
        return QueryDates.from(filter).apply(query, SysDictType::getCreateTime);
    }

    default SysDictType selectDictTypeByType(String type) {
        return selectOne(Wrappers.<SysDictType>lambdaQuery().eq(SysDictType::getDictType, type));
    }
}
