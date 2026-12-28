package com.iam.facade.system.controller;

import com.iam.api.domain.SysDept;
import com.iam.api.domain.SysRole;
import com.iam.api.domain.SysUser;
import com.iam.common.core.utils.PageUtils;
import com.iam.common.core.web.controller.BaseController;
import com.iam.common.core.web.domain.AjaxResult;
import com.iam.common.core.web.page.TableDataInfo;
import com.iam.common.log.annotation.Log;
import com.iam.common.log.enums.BusinessType;
import com.iam.data.entity.SysUserRole;
import com.iam.data.service.ISysDeptService;
import com.iam.data.service.ISysRoleService;
import com.iam.data.service.ISysUserService;
import com.iam.security.annotation.RequiresPermissions;
import com.iam.security.utils.SecurityUtils;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

/**
 * 角色信息
 *
 * @author unfish
 * @eo.api-type http
 * @eo.groupName 默认分组
 * @eo.path /api/v1/system/role
 */
@RestController
@RequestMapping("/api/v1/system/role")
public class SysRoleController extends BaseController {
    @Autowired
    private ISysRoleService roleService;

    @Autowired
    private ISysUserService userService;

    @Autowired
    private ISysDeptService deptService;

    /**
     * @param role
     * @return TableDataInfo
     * @eo.name list
     * @eo.url /list
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "分页查询角色信息", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:role:list")
    @GetMapping("/list")
    public TableDataInfo list(SysRole role, HttpServletRequest request) {
        return PageUtils.table(roleService.selectRolePage(role, PageUtils.page(SysRole.class)));
    }

    /**
     * 根据角色编号获取详细信息
     *
     * @param roleId
     * @eo.name 根据角色编号获取详细信息
     * @eo.url /{roleId}
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "角色管理", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:role:query")
    @GetMapping(value = "/{roleId}")
    public AjaxResult getInfo(@PathVariable Long roleId) {
        roleService.checkRoleDataScope(roleId);
        return success(roleService.selectRoleById(roleId));
    }

    /**
     * 新增角色
     *
     * @param role
     * @eo.name 新增角色
     * @eo.url /
     * @eo.method post
     * @eo.request-type json
     */
    @RequiresPermissions("system:role:add")
    @Log(title = "角色管理", businessType = BusinessType.INSERT)
    @PostMapping
    public AjaxResult add(@Validated @RequestBody SysRole role) {
        if (!roleService.checkRoleNameUnique(role)) {
            return error("新增角色'" + role.getRoleName() + "'失败，角色名称已存在");
        } else if (!roleService.checkRoleKeyUnique(role)) {
            return error("新增角色'" + role.getRoleName() + "'失败，角色权限已存在");
        }
        role.setCreateBy(SecurityUtils.getUsername());
        return toAjax(roleService.insertRole(role));
    }

    /**
     * 修改保存角色
     *
     * @param role
     * @eo.name 修改保存角色
     * @eo.url /
     * @eo.method put
     * @eo.request-type json
     */
    @RequiresPermissions("system:role:edit")
    @Log(title = "角色管理", businessType = BusinessType.UPDATE)
    @PutMapping
    public AjaxResult edit(@Validated @RequestBody SysRole role) {
        roleService.checkRoleAllowed(role);
        roleService.checkRoleDataScope(role.getRoleId());
        if (!roleService.checkRoleNameUnique(role)) {
            return error("修改角色'" + role.getRoleName() + "'失败，角色名称已存在");
        } else if (!roleService.checkRoleKeyUnique(role)) {
            return error("修改角色'" + role.getRoleName() + "'失败，角色权限已存在");
        }
        role.setUpdateBy(SecurityUtils.getUsername());
        return toAjax(roleService.updateRole(role));
    }

    /**
     * 修改保存数据权限
     *
     * @param role
     * @eo.name 修改保存数据权限
     * @eo.url /dataScope
     * @eo.method put
     * @eo.request-type json
     */
    @RequiresPermissions("system:role:edit")
    @Log(title = "角色管理", businessType = BusinessType.UPDATE)
    @PutMapping("/dataScope")
    public AjaxResult dataScope(@RequestBody SysRole role) {
        roleService.checkRoleAllowed(role);
        roleService.checkRoleDataScope(role.getRoleId());
        return toAjax(roleService.authDataScope(role));
    }

    /**
     * 状态修改
     *
     * @param role
     * @eo.name 状态修改
     * @eo.url /changeStatus
     * @eo.method put
     * @eo.request-type json
     */
    @RequiresPermissions("system:role:edit")
    @Log(title = "角色管理", businessType = BusinessType.UPDATE)
    @PutMapping("/changeStatus")
    public AjaxResult changeStatus(@RequestBody SysRole role) {
        roleService.checkRoleAllowed(role);
        roleService.checkRoleDataScope(role.getRoleId());
        role.setUpdateBy(SecurityUtils.getUsername());
        return toAjax(roleService.updateRoleStatus(role));
    }

    /**
     * 删除角色
     *
     * @param roleIds
     * @eo.name 删除角色
     * @eo.url /{roleIds}
     * @eo.method delete
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:role:remove")
    @Log(title = "角色管理", businessType = BusinessType.DELETE)
    @DeleteMapping("/{roleIds}")
    public AjaxResult remove(@PathVariable Long[] roleIds) {
        return toAjax(roleService.deleteRoleByIds(roleIds));
    }

    /**
     * 获取角色选择框列表
     *
     * @eo.name 获取角色选择框列表
     * @eo.url /optionselect
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "获取角色选择框列表", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:role:query")
    @GetMapping("/optionselect")
    public AjaxResult optionselect() {
        return success(roleService.selectRoleAll());
    }

    /**
     * 查询已分配用户角色列表
     *
     * @param user
     * @eo.name 查询已分配用户角色列表
     * @eo.url /authUser/allocatedList
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "查询已分配用户角色列表", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:role:list")
    @GetMapping("/authUser/allocatedList")
    public TableDataInfo allocatedList(SysUser user) {
        return PageUtils.table(userService.selectAllocatedPage(user, PageUtils.page(SysUser.class)));
    }

    /**
     * 查询未分配用户角色列表
     *
     * @param user
     * @eo.name 查询未分配用户角色列表
     * @eo.url /authUser/unallocatedList
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "查询未分配用户角色列表", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:role:list")
    @GetMapping("/authUser/unallocatedList")
    public TableDataInfo unallocatedList(SysUser user) {
        return PageUtils.table(userService.selectUnallocatedPage(user, PageUtils.page(SysUser.class)));
    }

    /**
     * 取消授权用户
     *
     * @param userRole
     * @eo.name 取消授权用户
     * @eo.url /authUser/cancel
     * @eo.method put
     * @eo.request-type json
     */
    @RequiresPermissions("system:role:edit")
    @Log(title = "角色管理", businessType = BusinessType.GRANT)
    @PutMapping("/authUser/cancel")
    public AjaxResult cancelAuthUser(@RequestBody SysUserRole userRole) {
        return toAjax(roleService.deleteAuthUser(userRole));
    }

    /**
     * 批量取消授权用户
     *
     * @param roleId
     * @param userIds
     * @eo.name 批量取消授权用户
     * @eo.url /authUser/cancelAll
     * @eo.method put
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:role:edit")
    @Log(title = "角色管理", businessType = BusinessType.GRANT)
    @PutMapping("/authUser/cancelAll")
    public AjaxResult cancelAuthUserAll(Long roleId, Long[] userIds) {
        return toAjax(roleService.deleteAuthUsers(roleId, userIds));
    }

    /**
     * 批量选择用户授权
     *
     * @param roleId
     * @param userIds
     * @eo.name 批量选择用户授权
     * @eo.url /authUser/selectAll
     * @eo.method put
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:role:edit")
    @Log(title = "角色管理", businessType = BusinessType.GRANT)
    @PutMapping("/authUser/selectAll")
    public AjaxResult selectAuthUserAll(Long roleId, Long[] userIds) {
        roleService.checkRoleDataScope(roleId);
        return toAjax(roleService.insertAuthUsers(roleId, userIds));
    }

    /**
     * 获取对应角色部门树列表
     *
     * @param roleId
     * @eo.name 获取对应角色部门树列表
     * @eo.url /deptTree/{roleId}
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "获取对应角色部门树列表", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:role:query")
    @GetMapping(value = "/deptTree/{roleId}")
    public AjaxResult deptTree(@PathVariable("roleId") Long roleId) {
        roleService.checkRoleDataScope(roleId);
        AjaxResult ajax = AjaxResult.success();
        ajax.put("checkedKeys", deptService.selectDeptListByRoleId(roleId));
        SysDept filter = new SysDept();
        filter.setStatus("0");
        ajax.put("depts", deptService.selectDeptTreeList(filter));
        return ajax;
    }
}
