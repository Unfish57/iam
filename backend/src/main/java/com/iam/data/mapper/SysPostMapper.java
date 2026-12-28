package com.iam.data.mapper;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.iam.common.core.utils.StringUtils;
import com.iam.data.entity.SysPost;

import java.util.List;

public interface SysPostMapper extends BaseMapper<SysPost> {
    default LambdaQueryWrapper<SysPost> filters(SysPost filter) {
        var query = Wrappers.<SysPost>lambdaQuery()
            .like(StringUtils.isNotBlank(filter.getPostCode()), SysPost::getPostCode, filter.getPostCode())
            .like(StringUtils.isNotBlank(filter.getPostName()), SysPost::getPostName, filter.getPostName())
            .eq(StringUtils.isNotBlank(filter.getStatus()), SysPost::getStatus, filter.getStatus())
            .orderByAsc(SysPost::getPostSort, SysPost::getPostId);
        return query;
    }

    List<Long> selectPostListByUserId(Long userId);

    List<SysPost> selectPostsByUserName(String userName);

    default SysPost checkPostNameUnique(String name) {
        return selectOne(Wrappers.<SysPost>lambdaQuery().eq(SysPost::getPostName, name));
    }

    default SysPost checkPostCodeUnique(String code) {
        return selectOne(Wrappers.<SysPost>lambdaQuery().eq(SysPost::getPostCode, code));
    }
}
