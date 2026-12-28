package com.iam.data.service;

import com.iam.api.domain.SysLogininfor;
import com.iam.api.domain.SysOperLog;
import com.iam.common.core.web.domain.AjaxResult;
import com.iam.common.core.web.page.TableDataInfo;

import jakarta.servlet.http.HttpServletResponse;

public interface OperLogService {

    TableDataInfo list(SysOperLog operLog);

    void export(HttpServletResponse response, SysOperLog operLog);

    AjaxResult remove(Long[] operIds);

    AjaxResult clean();

    AjaxResult add(SysOperLog operLog);

    AjaxResult addLogininfor(SysLogininfor logininfor);
}
