package com.iam.data.mapper;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.iam.api.domain.SysDictData;
import com.iam.common.core.utils.StringUtils;

import java.util.List;

public interface SysDictDataMapper extends BaseMapper<SysDictData> {
    default LambdaQueryWrapper<SysDictData> filters(SysDictData filter) {
        var query = Wrappers.<SysDictData>lambdaQuery()
            .like(StringUtils.isNotBlank(filter.getDictLabel()), SysDictData::getDictLabel, filter.getDictLabel())
            .eq(StringUtils.isNotBlank(filter.getDictType()), SysDictData::getDictType, filter.getDictType())
            .eq(StringUtils.isNotBlank(filter.getStatus()), SysDictData::getStatus, filter.getStatus())
            .orderByAsc(SysDictData::getDictSort, SysDictData::getDictCode);
        return QueryDates.from(filter).apply(query, SysDictData::getCreateTime);
    }

    default List<SysDictData> selectDictDataByType(String type) {
        return selectList(Wrappers.<SysDictData>lambdaQuery().eq(SysDictData::getDictType, type)
            .eq(SysDictData::getStatus, "0")
            .orderByAsc(SysDictData::getDictSort, SysDictData::getDictCode));
    }

    default String selectDictLabel(String type, String value) {
        SysDictData data = selectOne(Wrappers.<SysDictData>lambdaQuery()
            .select(SysDictData::getDictLabel)
            .eq(SysDictData::getDictType, type)
            .eq(SysDictData::getDictValue, value));
        return data == null ? null : data.getDictLabel();
    }

    default boolean hasData(String type) {
        return exists(Wrappers.<SysDictData>lambdaQuery().eq(SysDictData::getDictType, type));
    }

    default void updateDictDataType(String oldType, String newType) {
        update(null, Wrappers.<SysDictData>lambdaUpdate()
            .eq(SysDictData::getDictType, oldType).set(SysDictData::getDictType, newType));
    }
}
