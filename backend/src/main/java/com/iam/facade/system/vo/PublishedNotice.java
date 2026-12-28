package com.iam.facade.system.vo;

import com.iam.data.entity.SysNotice;

import java.util.Date;

/**
 * 门户只展示已发布的正文和时间，不向普通账号返回后台备注、操作人或查询参数。
 */
public record PublishedNotice(
    Long noticeId, String noticeTitle, String noticeType, String noticeContent, Date publishedAt) {
    public static PublishedNotice from(SysNotice notice) {
        return new PublishedNotice(
            notice.getNoticeId(), notice.getNoticeTitle(), notice.getNoticeType(),
            notice.getNoticeContent(),
            notice.getUpdateTime() == null ? notice.getCreateTime() : notice.getUpdateTime());
    }
}
