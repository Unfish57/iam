package com.iam.facade.system.controller;

import com.iam.common.core.constant.UserConstants;
import com.iam.common.core.utils.StringUtils;
import com.iam.common.core.web.controller.BaseController;
import com.iam.common.core.web.domain.AjaxResult;
import com.iam.common.log.annotation.Log;
import com.iam.common.log.enums.BusinessType;
import com.iam.data.entity.SysApplication;
import com.iam.data.entity.SysMenu;
import com.iam.data.service.ISysApplicationService;
import com.iam.data.service.ISysMenuService;
import com.iam.security.annotation.RequiresPermissions;
import com.iam.security.utils.SecurityUtils;

import org.apache.commons.lang3.ObjectUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.stream.Collectors;

/**
 * 菜单信息
 *
 * @eo.api-type http
 * @eo.groupName 系统管理.菜单信息
 * @eo.path /api/v1/system/menu
 */
@RestController
@RequestMapping("/api/v1/system/menu")
public class SysMenuController extends BaseController {
    @Autowired
    private ISysMenuService menuService;

    @Autowired
    private ISysApplicationService applicationService;

    /**
     * 获取菜单列表
     *
     * @param menu
     * @eo.name 获取菜单列表
     * @eo.url /list
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "菜单信息分页查询", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:menu:list")
    @GetMapping("/list")
    public AjaxResult list(SysMenu menu) {
        Long userId = SecurityUtils.getUserId();
        List<SysMenu> menus = menuService.selectMenuList(menu, userId);
        return success(menus);
    }

    /**
     * 根据菜单编号获取详细信息
     *
     * @param menuId
     * @eo.name 根据菜单编号获取详细信息
     * @eo.url /{menuId}
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "根据菜单编号获取详细信息", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:menu:query")
    @GetMapping(value = "/{menuId}")
    public AjaxResult getInfo(@PathVariable Long menuId) {
        return success(menuService.selectMenuById(menuId));
    }

    /**
     * 获取菜单下拉树列表
     *
     * @param menu
     * @eo.name 获取菜单下拉树列表
     * @eo.url /treeselect
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "获取菜单下拉树列表", businessType = BusinessType.QUERY)
    @GetMapping("/treeselect")
    public AjaxResult treeselect(SysMenu menu) {
        Long userId = SecurityUtils.getUserId();
        List<SysMenu> menus = menuService.selectMenuList(menu, userId);
        return success(menuService.buildMenuTreeSelect(menus));
    }

    /**
     * 加载对应角色菜单列表树
     *
     * @param roleId
     * @eo.name 加载对应角色菜单列表树
     * @eo.url /roleMenuTreeselect/{roleId}
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "获取角色菜单列表树", businessType = BusinessType.QUERY)
    @GetMapping(value = "/roleMenuTreeselect/{roleId}")
    public AjaxResult roleMenuTreeselect(@PathVariable("roleId") Long roleId) {
        Long userId = SecurityUtils.getUserId();
        List<SysMenu> menus = menuService.selectMenuList(userId);
        AjaxResult ajax = AjaxResult.success();
        ajax.put("checkedKeys", menuService.selectMenuListByRoleId(roleId));
        ajax.put("menus", menuService.buildMenuTreeSelect(menus));
        return ajax;
    }

    /**
     * 新增菜单
     *
     * @param menu
     * @eo.name 新增菜单
     * @eo.url /
     * @eo.method post
     * @eo.request-type json
     */
    @RequiresPermissions("system:menu:add")
    @Log(title = "菜单管理", businessType = BusinessType.INSERT)
    @PostMapping
    public AjaxResult add(@Validated @RequestBody SysMenu menu) {
        if (!menuService.checkMenuNameUnique(menu)) {
            return error("新增菜单'" + menu.getMenuName() + "'失败，菜单名称已存在");
        } else if (UserConstants.YES_FRAME.equals(menu.getIsFrame())
                && !StringUtils.ishttp(menu.getPath())) {
            return error("新增菜单'" + menu.getMenuName() + "'失败，地址必须以http(s)://开头");
        }
        menu.setCreateBy(SecurityUtils.getUsername());
        return toAjax(menuService.insertMenu(menu));
    }

    /**
     * 修改菜单
     *
     * @param menu
     * @eo.name 修改菜单
     * @eo.url /
     * @eo.method put
     * @eo.request-type json
     */
    @RequiresPermissions("system:menu:edit")
    @Log(title = "菜单管理", businessType = BusinessType.UPDATE)
    @PutMapping
    public AjaxResult edit(@Validated @RequestBody SysMenu menu) {
        if (!menuService.checkMenuNameUnique(menu)) {
            return error("修改菜单'" + menu.getMenuName() + "'失败，菜单名称已存在");
        } else if (UserConstants.YES_FRAME.equals(menu.getIsFrame())
                && !StringUtils.ishttp(menu.getPath())) {
            return error("修改菜单'" + menu.getMenuName() + "'失败，地址必须以http(s)://开头");
        } else if (menu.getMenuId().equals(menu.getParentId())) {
            return error("修改菜单'" + menu.getMenuName() + "'失败，上级菜单不能选择自己");
        }
        menu.setUpdateBy(SecurityUtils.getUsername());
        return toAjax(menuService.updateMenu(menu));
    }

    /**
     * 删除菜单
     *
     * @param menuId
     * @eo.name 删除菜单
     * @eo.url /{menuId}
     * @eo.method delete
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:menu:remove")
    @Log(title = "菜单管理", businessType = BusinessType.DELETE)
    @DeleteMapping("/{menuId}")
    public AjaxResult remove(@PathVariable("menuId") Long menuId) {
        if (menuService.hasChildByMenuId(menuId)) {
            return warn("存在子菜单,不允许删除");
        }
        if (menuService.checkMenuExistRole(menuId)) {
            return warn("菜单已分配,不允许删除");
        }
        return toAjax(menuService.deleteMenuById(menuId));
    }

    /**
     * 获取路由信息
     *
     * @return 路由信息
     * @eo.name 获取路由信息
     * @eo.url /getRouters
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "获取路由信息", businessType = BusinessType.QUERY)
    @GetMapping("getRouters")
    public AjaxResult getRouters(@RequestParam(required = false) String appCode) {
        Long userId = SecurityUtils.getUserId();
        List<SysMenu> menus = menuService.selectMenuTreeByUserId(userId);
        if (org.apache.commons.lang3.StringUtils.isNotEmpty(appCode)) {
            SysApplication app =
                    applicationService.lambdaQuery().eq(SysApplication::getAppCode, appCode).one();
            if (ObjectUtils.isEmpty(app)) {
                return error("应用不存在");
            }

            // 过滤出需要的app路由信息
            menus =
                    menus.stream()
                            .filter(menu -> menu.getPerms().equals(appCode))
                            .collect(Collectors.toList());
        }
        return success(menuService.buildMenus(menus));
    }
}
