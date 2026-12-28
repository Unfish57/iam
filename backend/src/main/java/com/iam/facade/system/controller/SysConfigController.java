package com.iam.facade.system.controller;

import com.iam.common.core.utils.PageUtils;
import com.iam.common.core.utils.poi.ExcelUtil;
import com.iam.common.core.web.controller.BaseController;
import com.iam.common.core.web.domain.AjaxResult;
import com.iam.common.core.web.page.TableDataInfo;
import com.iam.common.log.annotation.Log;
import com.iam.common.log.enums.BusinessType;
import com.iam.data.entity.SysConfig;
import com.iam.data.service.ISysConfigService;
import com.iam.security.annotation.RequiresPermissions;
import com.iam.security.utils.SecurityUtils;

import jakarta.servlet.http.HttpServletResponse;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 参数配置 信息操作处理
 *
 * @eo.api-type http
 * @eo.groupName 系统管理.参数配置
 * @eo.path /api/v1/system/config
 */
@RestController
@RequestMapping("/api/v1/system/config")
public class SysConfigController extends BaseController {
    @Autowired
    private ISysConfigService configService;

    /**
     * 获取参数配置列表
     *
     * @param config
     * @eo.name 获取参数配置列表
     * @eo.url /list
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "分页查询参数配置", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:config:list")
    @GetMapping("/list")
    public TableDataInfo list(SysConfig config) {
        return PageUtils.table(configService.selectConfigPage(config, PageUtils.page(SysConfig.class)));
    }

    /**
     * @param response
     * @param config
     * @return void
     * @eo.name export
     * @eo.url /export
     * @eo.method post
     * @eo.request-type formdata
     */
    @Log(title = "参数管理", businessType = BusinessType.EXPORT)
    @RequiresPermissions("system:config:export")
    @PostMapping("/export")
    public void export(HttpServletResponse response, SysConfig config) {
        List<SysConfig> list = configService.selectConfigList(config);
        ExcelUtil<SysConfig> util = new ExcelUtil<SysConfig>(SysConfig.class);
        util.exportExcel(response, list, "参数数据");
    }

    /**
     * 根据参数编号获取详细信息
     *
     * @param configId
     * @eo.name 根据参数编号获取详细信息
     * @eo.url /{configId}
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "根据参数编号获取详细信息", businessType = BusinessType.QUERY)
    @GetMapping(value = "/{configId}")
    public AjaxResult getInfo(@PathVariable Long configId) {
        return success(configService.selectConfigById(configId));
    }

    /**
     * 根据参数键名查询参数值
     *
     * @param configKey
     * @eo.name 根据参数键名查询参数值
     * @eo.url /configKey/{configKey}
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "根据参数键名查询参数值", businessType = BusinessType.QUERY)
    @GetMapping(value = "/configKey/{configKey}")
    public AjaxResult getConfigKey(@PathVariable String configKey) {
        return success(configService.selectConfigByKey(configKey));
    }

    /**
     * 新增参数配置
     *
     * @param config
     * @eo.name 新增参数配置
     * @eo.url /
     * @eo.method post
     * @eo.request-type json
     */
    @RequiresPermissions("system:config:add")
    @Log(title = "参数管理", businessType = BusinessType.INSERT)
    @PostMapping
    public AjaxResult add(@Validated @RequestBody SysConfig config) {
        if (!configService.checkConfigKeyUnique(config)) {
            return error("新增参数'" + config.getConfigName() + "'失败，参数键名已存在");
        }
        config.setCreateBy(SecurityUtils.getUsername());
        return toAjax(configService.insertConfig(config));
    }

    /**
     * 修改参数配置
     *
     * @param config
     * @eo.name 修改参数配置
     * @eo.url /
     * @eo.method put
     * @eo.request-type json
     */
    @RequiresPermissions("system:config:edit")
    @Log(title = "参数管理", businessType = BusinessType.UPDATE)
    @PutMapping
    public AjaxResult edit(@Validated @RequestBody SysConfig config) {
        if (!configService.checkConfigKeyUnique(config)) {
            return error("修改参数'" + config.getConfigName() + "'失败，参数键名已存在");
        }
        config.setUpdateBy(SecurityUtils.getUsername());
        return toAjax(configService.updateConfig(config));
    }

    /**
     * 删除参数配置
     *
     * @param configIds
     * @eo.name 删除参数配置
     * @eo.url /{configIds}
     * @eo.method delete
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:config:remove")
    @Log(title = "参数管理", businessType = BusinessType.DELETE)
    @DeleteMapping("/{configIds}")
    public AjaxResult remove(@PathVariable Long[] configIds) {
        configService.deleteConfigByIds(configIds);
        return success();
    }

    /**
     * 刷新参数缓存
     *
     * @eo.name 刷新参数缓存
     * @eo.url /refreshCache
     * @eo.method delete
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:config:remove")
    @Log(title = "参数管理", businessType = BusinessType.CLEAN)
    @DeleteMapping("/refreshCache")
    public AjaxResult refreshCache() {
        configService.resetConfigCache();
        return success();
    }
}
