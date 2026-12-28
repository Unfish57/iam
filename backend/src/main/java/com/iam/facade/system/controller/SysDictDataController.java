package com.iam.facade.system.controller;

import com.iam.api.domain.SysDictData;
import com.iam.common.core.utils.PageUtils;
import com.iam.common.core.utils.StringUtils;
import com.iam.common.core.utils.poi.ExcelUtil;
import com.iam.common.core.web.controller.BaseController;
import com.iam.common.core.web.domain.AjaxResult;
import com.iam.common.core.web.page.TableDataInfo;
import com.iam.common.log.annotation.Log;
import com.iam.common.log.enums.BusinessType;
import com.iam.data.service.ISysDictDataService;
import com.iam.data.service.ISysDictTypeService;
import com.iam.security.annotation.RequiresPermissions;
import com.iam.security.utils.SecurityUtils;

import jakarta.servlet.http.HttpServletResponse;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.List;

/**
 * 数据字典信息
 *
 * @eo.api-type http
 * @eo.groupName 系统管理.数据字典信息
 * @eo.path /api/v1/system/dict/data
 */
@RestController
@RequestMapping("/api/v1/system/dict/data")
public class SysDictDataController extends BaseController {
    @Autowired
    private ISysDictDataService dictDataService;

    @Autowired
    private ISysDictTypeService dictTypeService;

    /**
     * @param dictData
     * @return TableDataInfo
     * @eo.name list
     * @eo.url /list
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "分页查询字典数据", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:dict:list")
    @GetMapping("/list")
    public TableDataInfo list(SysDictData dictData) {
        return PageUtils.table(dictDataService.selectDictDataPage(dictData, PageUtils.page(SysDictData.class)));
    }

    /**
     * @param response
     * @param dictData
     * @return void
     * @eo.name export
     * @eo.url /export
     * @eo.method post
     * @eo.request-type formdata
     */
    @Log(title = "字典数据", businessType = BusinessType.EXPORT)
    @RequiresPermissions("system:dict:export")
    @PostMapping("/export")
    public void export(HttpServletResponse response, SysDictData dictData) {
        List<SysDictData> list = dictDataService.selectDictDataList(dictData);
        ExcelUtil<SysDictData> util = new ExcelUtil<SysDictData>(SysDictData.class);
        util.exportExcel(response, list, "字典数据");
    }

    /**
     * 查询字典数据详细
     *
     * @param dictCode
     * @eo.name 查询字典数据详细
     * @eo.url /{dictCode}
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "查询字典数据详细", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:dict:query")
    @GetMapping(value = "/{dictCode}")
    public AjaxResult getInfo(@PathVariable Long dictCode) {
        return success(dictDataService.selectDictDataById(dictCode));
    }

    /**
     * 根据字典类型查询字典数据信息
     *
     * @param dictType
     * @eo.name 根据字典类型查询字典数据信息
     * @eo.url /type/{dictType}
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "根据字典类型查询字典数据信息", businessType = BusinessType.QUERY)
    @GetMapping(value = "/type/{dictType}")
    public AjaxResult dictType(@PathVariable String dictType) {
        List<SysDictData> data = dictTypeService.selectDictDataByType(dictType);
        if (StringUtils.isNull(data)) {
            data = new ArrayList<SysDictData>();
        }
        return success(data);
    }

    /**
     * 新增字典类型
     *
     * @param dict
     * @eo.name 新增字典类型
     * @eo.url /
     * @eo.method post
     * @eo.request-type json
     */
    @RequiresPermissions("system:dict:add")
    @Log(title = "字典数据", businessType = BusinessType.INSERT)
    @PostMapping
    public AjaxResult add(@Validated @RequestBody SysDictData dict) {
        dict.setCreateBy(SecurityUtils.getUsername());
        return toAjax(dictDataService.insertDictData(dict));
    }

    /**
     * 修改保存字典类型
     *
     * @param dict
     * @eo.name 修改保存字典类型
     * @eo.url /
     * @eo.method put
     * @eo.request-type json
     */
    @RequiresPermissions("system:dict:edit")
    @Log(title = "字典数据", businessType = BusinessType.UPDATE)
    @PutMapping
    public AjaxResult edit(@Validated @RequestBody SysDictData dict) {
        dict.setUpdateBy(SecurityUtils.getUsername());
        return toAjax(dictDataService.updateDictData(dict));
    }

    /**
     * 删除字典类型
     *
     * @param dictCodes
     * @eo.name 删除字典类型
     * @eo.url /{dictCodes}
     * @eo.method delete
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:dict:remove")
    @Log(title = "字典类型", businessType = BusinessType.DELETE)
    @DeleteMapping("/{dictCodes}")
    public AjaxResult remove(@PathVariable Long[] dictCodes) {
        dictDataService.deleteDictDataByIds(dictCodes);
        return success();
    }
}
