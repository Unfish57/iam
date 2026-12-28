package com.iam.data.service;

import com.iam.common.core.web.page.TableDataInfo;

/**
 * 仅授权管理人员可查看会话摘要，强退只作用于指定会话。
 */
public interface ISysUserOnlineService {
    TableDataInfo list(String ipaddr, String userName, int pageNum, int pageSize);

    void forceLogout(String tokenId);
}
