package com.iam.facade.system.controller;

import com.iam.api.domain.SysLogininfor;
import com.iam.common.core.constant.CacheConstants;
import com.iam.common.core.utils.PageUtils;
import com.iam.common.core.utils.poi.ExcelUtil;
import com.iam.common.core.web.controller.BaseController;
import com.iam.common.core.web.domain.AjaxResult;
import com.iam.common.core.web.page.TableDataInfo;
import com.iam.common.log.annotation.Log;
import com.iam.common.log.enums.BusinessType;
import com.iam.data.service.ISysLogininforService;
import com.iam.redis.service.RedisService;
import com.iam.security.annotation.InnerAuth;
import com.iam.security.annotation.RequiresPermissions;

import jakarta.servlet.http.HttpServletResponse;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 系统访问记录
 *
 * @eo.api-type http
 * @eo.groupName 系统管理.系统访问记录
 * @eo.path /api/v1/system/logininfor
 */
@RestController
@RequestMapping("/api/v1/system/logininfor")
public class SysLogininforController extends BaseController {
    @Autowired
    private ISysLogininforService logininforService;

    @Autowired
    private RedisService redisService;

    /**
     * @param logininfor
     * @return TableDataInfo
     * @eo.name list
     * @eo.url /list
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "系统访问记录分页查询", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:logininfor:list")
    @GetMapping("/list")
    public TableDataInfo list(SysLogininfor logininfor) {
        return PageUtils.table(logininforService.selectLogininforPage(logininfor, PageUtils.page(SysLogininfor.class)));
    }

    /**
     * @param response
     * @param logininfor
     * @return void
     * @eo.name export
     * @eo.url /export
     * @eo.method post
     * @eo.request-type formdata
     */
    @Log(title = "登录日志", businessType = BusinessType.EXPORT)
    @RequiresPermissions("system:logininfor:export")
    @PostMapping("/export")
    public void export(HttpServletResponse response, SysLogininfor logininfor) {
        List<SysLogininfor> list = logininforService.selectLogininforList(logininfor);
        ExcelUtil<SysLogininfor> util = new ExcelUtil<SysLogininfor>(SysLogininfor.class);
        util.exportExcel(response, list, "登录日志");
    }

    /**
     * @param infoIds
     * @return AjaxResult
     * @eo.name remove
     * @eo.url /{infoIds}
     * @eo.method delete
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:logininfor:remove")
    @Log(title = "登录日志", businessType = BusinessType.DELETE)
    @DeleteMapping("/{infoIds}")
    public AjaxResult remove(@PathVariable Long[] infoIds) {
        return toAjax(logininforService.deleteLogininforByIds(infoIds));
    }

    /**
     * @return AjaxResult
     * @eo.name clean
     * @eo.url /clean
     * @eo.method delete
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:logininfor:remove")
    @Log(title = "登录日志", businessType = BusinessType.DELETE)
    @DeleteMapping("/clean")
    public AjaxResult clean() {
        logininforService.cleanLogininfor();
        return success();
    }

    /**
     * @param userName
     * @return AjaxResult
     * @eo.name unlock
     * @eo.url /unlock/{userName}
     * @eo.method get
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:logininfor:unlock")
    @Log(title = "账户解锁", businessType = BusinessType.OTHER)
    @GetMapping("/unlock/{userName}")
    public AjaxResult unlock(@PathVariable("userName") String userName) {
        redisService.deleteObject(CacheConstants.PWD_ERR_CNT_KEY + userName);
        return success();
    }

    /**
     * @param logininfor
     * @return AjaxResult
     * @eo.name add
     * @eo.url /
     * @eo.method post
     * @eo.request-type json
     */
    @InnerAuth
    @PostMapping
    public AjaxResult add(@RequestBody SysLogininfor logininfor) {
        return toAjax(logininforService.insertLogininfor(logininfor));
    }
}
