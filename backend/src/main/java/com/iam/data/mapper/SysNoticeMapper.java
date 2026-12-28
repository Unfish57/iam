package com.iam.data.mapper;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.iam.common.core.utils.StringUtils;
import com.iam.data.entity.SysNotice;

import java.util.List;

public interface SysNoticeMapper extends BaseMapper<SysNotice> {
    default LambdaQueryWrapper<SysNotice> filters(SysNotice filter) {
        return Wrappers.<SysNotice>lambdaQuery()
            .select(SysNotice::getNoticeId, SysNotice::getNoticeTitle, SysNotice::getNoticeType,
                SysNotice::getStatus, SysNotice::getCreateBy, SysNotice::getCreateTime, SysNotice::getUpdateTime)
            .like(StringUtils.isNotBlank(filter.getNoticeTitle()), SysNotice::getNoticeTitle, filter.getNoticeTitle())
            .like(StringUtils.isNotBlank(filter.getCreateBy()), SysNotice::getCreateBy, filter.getCreateBy())
            .eq(StringUtils.isNotBlank(filter.getStatus()), SysNotice::getStatus, filter.getStatus())
            .eq(StringUtils.isNotBlank(filter.getNoticeType()), SysNotice::getNoticeType, filter.getNoticeType())
            .orderByDesc(SysNotice::getNoticeId);
    }

    /**
     * 门户只读取最近发布的十条公告，不返回草稿、创建人和内部备注。
     */
    default List<SysNotice> selectPublished() {
        return selectList(Wrappers.<SysNotice>lambdaQuery()
            .select(SysNotice::getNoticeId, SysNotice::getNoticeTitle, SysNotice::getNoticeType,
                SysNotice::getNoticeContent, SysNotice::getCreateTime, SysNotice::getUpdateTime)
            .eq(SysNotice::getStatus, "0")
            .last("ORDER BY COALESCE(update_time, create_time) DESC, notice_id DESC LIMIT 10"));
    }
}
