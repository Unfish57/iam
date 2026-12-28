package com.iam.facade.system.controller;

import com.iam.api.domain.SysOperLog;
import com.iam.common.core.utils.PageUtils;
import com.iam.common.core.utils.poi.ExcelUtil;
import com.iam.common.core.web.controller.BaseController;
import com.iam.common.core.web.domain.AjaxResult;
import com.iam.common.core.web.page.TableDataInfo;
import com.iam.common.log.annotation.Log;
import com.iam.common.log.enums.BusinessType;
import com.iam.data.entity.SysApplication;
import com.iam.data.service.ISysApplicationService;
import com.iam.data.service.ISysOperLogService;
import com.iam.facade.system.vo.SysOperLogVO;
import com.iam.security.annotation.InnerAuth;
import com.iam.security.annotation.RequiresPermissions;

import jakarta.servlet.http.HttpServletResponse;

import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

/**
 * 操作日志记录
 *
 * @author unfish
 * @eo.api-type http
 * @eo.groupName 系统管理.操作日志记录
 * @eo.path /api/v1/system/operlog
 */
@RestController
@RequestMapping("/api/v1/system/operlog")
public class SysOperlogController extends BaseController {
    @Autowired
    private ISysOperLogService operLogService;

    @Autowired
    private ISysApplicationService applicationService;

    /**
     * @param operLog
     * @return TableDataInfo
     * @eo.name list
     * @eo.url /list
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "分页查询操作日志", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:operlog:list")
    @GetMapping("/list")
    public TableDataInfo list(SysOperLog operLog) {
        var page = operLogService.selectOperLogPage(operLog, PageUtils.page(SysOperLog.class));
        List<SysOperLog> list = page.getRecords();
        TableDataInfo dataTable = PageUtils.table(page);

        List<String> appCodes =
            list.stream()
                .map(SysOperLog::getAppCode)
                .filter(StringUtils::isNotEmpty)
                .distinct()
                .collect(Collectors.toList());

        Map<String, String> appMap = new HashMap<>();
        if (!appCodes.isEmpty()) {
            List<SysApplication> applications =
                applicationService
                    .lambdaQuery()
                    .in(SysApplication::getAppCode, appCodes)
                    .list();

            appMap =
                applications.stream()
                    .collect(
                        Collectors.toMap(
                            SysApplication::getAppCode,
                            SysApplication::getAppName));
        }

        List<SysOperLogVO> voList = new ArrayList<>();
        for (SysOperLog sysOperLog : list) {
            SysOperLogVO vo = new SysOperLogVO();
            BeanUtils.copyProperties(sysOperLog, vo);
            String appName;
            String appCode = sysOperLog.getAppCode();
            if (StringUtils.equals("iam", appCode)) {
                appName = "应用管理中心";
            } else if (StringUtils.isEmpty(appCode)) {
                appName = "未知应用";
            } else {
                appName = appMap.getOrDefault(sysOperLog.getAppCode(), sysOperLog.getAppCode());
            }
            vo.setAppName(appName);
            voList.add(vo);
        }

        dataTable.setRows(voList);
        return dataTable;
    }

    /**
     * @param response
     * @param operLog
     * @return void
     * @eo.name export
     * @eo.url /export
     * @eo.method post
     * @eo.request-type formdata
     */
    @Log(title = "操作日志", businessType = BusinessType.EXPORT)
    @RequiresPermissions("system:operlog:export")
    @PostMapping("/export")
    public void export(HttpServletResponse response, SysOperLog operLog) {
        List<SysOperLog> list = operLogService.selectOperLogList(operLog);
        ExcelUtil<SysOperLog> util = new ExcelUtil<SysOperLog>(SysOperLog.class);
        util.exportExcel(response, list, "操作日志");
    }

    /**
     * @param operIds
     * @return AjaxResult
     * @eo.name remove
     * @eo.url /{operIds}
     * @eo.method delete
     * @eo.request-type formdata
     */
    @Log(title = "操作日志", businessType = BusinessType.DELETE)
    @RequiresPermissions("system:operlog:remove")
    @DeleteMapping("/{operIds}")
    public AjaxResult remove(@PathVariable Long[] operIds) {
        return toAjax(operLogService.deleteOperLogByIds(operIds));
    }

    /**
     * @return AjaxResult
     * @eo.name clean
     * @eo.url /clean
     * @eo.method delete
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:operlog:remove")
    @Log(title = "操作日志", businessType = BusinessType.CLEAN)
    @DeleteMapping("/clean")
    public AjaxResult clean() {
        operLogService.cleanOperLog();
        return success();
    }

    /**
     * @param operLog
     * @return AjaxResult
     * @eo.name add
     * @eo.url /
     * @eo.method post
     * @eo.request-type json
     */
    @InnerAuth
    @PostMapping
    public AjaxResult add(@RequestBody SysOperLog operLog) {
        return toAjax(operLogService.insertOperlog(operLog));
    }
}
