package com.iam.data.service.impl;

import static com.iam.common.core.web.domain.AjaxResult.success;

import com.iam.api.domain.SysLogininfor;
import com.iam.api.domain.SysOperLog;
import com.iam.common.core.utils.PageUtils;
import com.iam.common.core.utils.poi.ExcelUtil;
import com.iam.common.core.web.domain.AjaxResult;
import com.iam.common.core.web.page.TableDataInfo;
import com.iam.data.service.ISysLogininforService;
import com.iam.data.service.ISysOperLogService;
import com.iam.data.service.OperLogService;

import jakarta.servlet.http.HttpServletResponse;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * @author unfish
 */
@Service
public class OperLogServiceImpl implements OperLogService {
    @Autowired
    private ISysOperLogService operLogService;
    @Autowired
    private ISysLogininforService logininforService;

    @Override
    public TableDataInfo list(SysOperLog operLog) {
        return PageUtils.table(operLogService.selectOperLogPage(operLog, PageUtils.page(SysOperLog.class)));
    }

    @Override
    public void export(HttpServletResponse response, SysOperLog operLog) {
        List<SysOperLog> list = operLogService.selectOperLogList(operLog);
        ExcelUtil<SysOperLog> util = new ExcelUtil<SysOperLog>(SysOperLog.class);
        util.exportExcel(response, list, "操作日志");
    }

    @Override
    public AjaxResult remove(Long[] operIds) {
        return toAjax(operLogService.deleteOperLogByIds(operIds));
    }

    @Override
    public AjaxResult clean() {
        operLogService.cleanOperLog();
        return success();
    }

    @Override
    public AjaxResult add(SysOperLog operLog) {
        return toAjax(operLogService.insertOperlog(operLog));
    }

    @Override
    public AjaxResult addLogininfor(SysLogininfor logininfor) {
        return toAjax(logininforService.insertLogininfor(logininfor));
    }

    /**
     * 响应返回结果
     *
     * @param rows 影响行数
     * @return 操作结果
     */
    protected AjaxResult toAjax(int rows) {
        return rows > 0 ? AjaxResult.success() : AjaxResult.error();
    }
}
