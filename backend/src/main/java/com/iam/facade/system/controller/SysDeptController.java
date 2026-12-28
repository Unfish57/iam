package com.iam.facade.system.controller;

import com.iam.api.domain.SysDept;
import com.iam.common.core.constant.UserConstants;
import com.iam.common.core.utils.StringUtils;
import com.iam.common.core.web.controller.BaseController;
import com.iam.common.core.web.domain.AjaxResult;
import com.iam.common.log.annotation.Log;
import com.iam.common.log.enums.BusinessType;
import com.iam.data.service.ISysDeptService;
import com.iam.security.annotation.RequiresPermissions;
import com.iam.security.utils.SecurityUtils;

import org.apache.commons.lang3.ArrayUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 部门信息
 *
 * @eo.api-type http
 * @eo.groupName 系统管理.部门信息
 * @eo.path /api/v1/system/dept
 */
@RestController
@RequestMapping("/api/v1/system/dept")
public class SysDeptController extends BaseController {
    @Autowired
    private ISysDeptService deptService;

    /**
     * 获取部门列表
     *
     * @param dept
     * @eo.name 获取部门列表
     * @eo.url /list
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "获取部门列表", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:dept:list")
    @GetMapping("/list")
    public AjaxResult list(SysDept dept) {
        List<SysDept> depts = deptService.selectDeptList(dept);
        return success(depts);
    }

    /**
     * 查询部门列表（排除节点）
     *
     * @param deptId
     * @eo.name 查询部门列表（排除节点）
     * @eo.url /list/exclude/{deptId}
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "查询部门列表", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:dept:list")
    @GetMapping("/list/exclude/{deptId}")
    public AjaxResult excludeChild(@PathVariable(value = "deptId", required = false) Long deptId) {
        List<SysDept> depts = deptService.selectDeptList(new SysDept());
        depts.removeIf(
                d ->
                        d.getDeptId().intValue() == deptId
                                || ArrayUtils.contains(
                                StringUtils.split(d.getAncestors(), ","), deptId + ""));
        return success(depts);
    }

    /**
     * 根据部门编号获取详细信息
     *
     * @param deptId
     * @eo.name 根据部门编号获取详细信息
     * @eo.url /{deptId}
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "根据部门编号获取详细信息", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:dept:query")
    @GetMapping(value = "/{deptId}")
    public AjaxResult getInfo(@PathVariable Long deptId) {
        deptService.checkDeptDataScope(deptId);
        return success(deptService.selectDeptById(deptId));
    }

    /**
     * 新增部门
     *
     * @param dept
     * @eo.name 新增部门
     * @eo.url /
     * @eo.method post
     * @eo.request-type json
     */
    @RequiresPermissions("system:dept:add")
    @Log(title = "部门管理", businessType = BusinessType.INSERT)
    @PostMapping
    public AjaxResult add(@Validated @RequestBody SysDept dept) {
        if (!deptService.checkDeptNameUnique(dept)) {
            return error("新增部门'" + dept.getDeptName() + "'失败，部门名称已存在");
        }
        dept.setCreateBy(SecurityUtils.getUsername());
        return toAjax(deptService.insertDept(dept));
    }

    /**
     * 修改部门
     *
     * @param dept
     * @eo.name 修改部门
     * @eo.url /
     * @eo.method put
     * @eo.request-type json
     */
    @RequiresPermissions("system:dept:edit")
    @Log(title = "部门管理", businessType = BusinessType.UPDATE)
    @PutMapping
    public AjaxResult edit(@Validated @RequestBody SysDept dept) {
        Long deptId = dept.getDeptId();
        deptService.checkDeptDataScope(deptId);
        if (!deptService.checkDeptNameUnique(dept)) {
            return error("修改部门'" + dept.getDeptName() + "'失败，部门名称已存在");
        } else if (dept.getParentId().equals(deptId)) {
            return error("修改部门'" + dept.getDeptName() + "'失败，上级部门不能是自己");
        } else if (StringUtils.equals(UserConstants.DEPT_DISABLE, dept.getStatus())
                && deptService.selectNormalChildrenDeptById(deptId) > 0) {
            return error("该部门包含未停用的子部门！");
        }
        dept.setUpdateBy(SecurityUtils.getUsername());
        return toAjax(deptService.updateDept(dept));
    }

    /**
     * 删除部门
     *
     * @param deptId
     * @eo.name 删除部门
     * @eo.url /{deptId}
     * @eo.method delete
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:dept:remove")
    @Log(title = "部门管理", businessType = BusinessType.DELETE)
    @DeleteMapping("/{deptId}")
    public AjaxResult remove(@PathVariable Long deptId) {
        if (deptService.hasChildByDeptId(deptId)) {
            return warn("存在下级部门,不允许删除");
        }
        if (deptService.checkDeptExistUser(deptId)) {
            return warn("部门存在用户,不允许删除");
        }
        deptService.checkDeptDataScope(deptId);
        return toAjax(deptService.deleteDeptById(deptId));
    }
}
