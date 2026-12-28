package com.iam.facade.system.controller;

import com.iam.api.domain.SysDept;
import com.iam.api.domain.SysRole;
import com.iam.api.domain.SysUser;
import com.iam.api.model.LoginUser;
import com.iam.application.ApplicationIdentityService;
import com.iam.common.core.domain.ApiResponse;
import com.iam.common.core.utils.PageUtils;
import com.iam.common.core.utils.StringUtils;
import com.iam.common.core.utils.poi.ExcelUtil;
import com.iam.common.core.web.controller.BaseController;
import com.iam.common.core.web.domain.AjaxResult;
import com.iam.common.core.web.page.TableDataInfo;
import com.iam.common.log.annotation.Log;
import com.iam.common.log.enums.BusinessType;
import com.iam.data.service.*;
import com.iam.facade.system.req.UserRoleReq;
import com.iam.security.annotation.InnerAuth;
import com.iam.security.annotation.RequiresPermissions;
import com.iam.security.utils.SecurityUtils;

import jakarta.servlet.http.HttpServletResponse;

import org.apache.commons.lang3.ArrayUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.*;
import java.util.stream.Collectors;

/**
 * 用户信息
 *
 * @author unfish
 * @eo.api-type http
 * @eo.groupName iam.用户信息获取
 * @eo.path /api/v1/system/user
 */
@RestController
@RequestMapping("/api/v1/system/user")
public class SysUserController extends BaseController {
    @Autowired
    private ISysUserService userService;

    @Autowired
    private ISysRoleService roleService;

    @Autowired
    private ISysDeptService deptService;

    @Autowired
    private ISysPostService postService;

    @Autowired
    private ISysPermissionService permissionService;

    @Autowired
    private ISysConfigService configService;

    @Autowired
    private ApplicationIdentityService identityService;

    /**
     * 获取用户列表
     *
     * @param user
     * @eo.name 获取用户列表
     * @eo.url /list
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "分页查询用户", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:user:list")
    @GetMapping("/list")
    public TableDataInfo list(SysUser user) {
        return PageUtils.table(userService.selectUserPage(user, PageUtils.page(SysUser.class)));
    }

    /**
     * @param response
     * @param user
     * @return void
     * @eo.name export
     * @eo.url /export
     * @eo.method post
     * @eo.request-type formdata
     */
    @Log(title = "用户管理", businessType = BusinessType.EXPORT)
    @RequiresPermissions("system:user:export")
    @PostMapping("/export")
    public void export(HttpServletResponse response, SysUser user) {
        List<SysUser> list = userService.selectUserList(user);
        ExcelUtil<SysUser> util = new ExcelUtil<SysUser>(SysUser.class);
        util.exportExcel(response, list, "用户数据");
    }

    /**
     * @param file
     * @param updateSupport
     * @return AjaxResult
     * @eo.name importData
     * @eo.url /importData
     * @eo.method post
     * @eo.request-type formdata
     */
    @Log(title = "用户管理", businessType = BusinessType.IMPORT)
    @RequiresPermissions("system:user:import")
    @PostMapping("/importData")
    public AjaxResult importData(MultipartFile file, boolean updateSupport) throws Exception {
        ExcelUtil<SysUser> util = new ExcelUtil<SysUser>(SysUser.class);
        List<SysUser> userList = util.importExcel(file.getInputStream());
        String operName = SecurityUtils.getUsername();
        String message = userService.importUser(userList, updateSupport, operName);
        return success(message);
    }

    /**
     * @param response
     * @return void
     * @eo.name importTemplate
     * @eo.url /importTemplate
     * @eo.method post
     * @eo.request-type formdata
     */
    @Log(title = "导入用户数据", businessType = BusinessType.IMPORT)
    @PostMapping("/importTemplate")
    public void importTemplate(HttpServletResponse response) throws IOException {
        ExcelUtil<SysUser> util = new ExcelUtil<SysUser>(SysUser.class);
        util.importTemplateExcel(response, "用户数据");
    }

    /**
     * 获取当前用户信息
     *
     * @param username
     * @eo.name 获取当前用户信息
     * @eo.url /info/{username}
     * @eo.method get
     * @eo.request-type formdata
     */
    @InnerAuth
    @GetMapping("/info/{username}")
    public ApiResponse<LoginUser> info(@PathVariable("username") String username) {
        SysUser sysUser = userService.selectUserByUserName(username);
        if (StringUtils.isNull(sysUser)) {
            return ApiResponse.fail("用户名或密码错误");
        }
        // 角色集合
        Set<String> roles = permissionService.getRolePermission(sysUser);
        // 权限集合
        Set<String> permissions = permissionService.getMenuPermission(sysUser);
        LoginUser sysUserVo = new LoginUser();
        sysUserVo.setSysUser(sysUser);
        sysUserVo.setRoles(roles);
        sysUserVo.setPermissions(permissions);
        return ApiResponse.ok(sysUserVo);
    }

    /**
     * 注册用户信息
     *
     * @param sysUser
     * @eo.name 注册用户信息
     * @eo.url /register
     * @eo.method post
     * @eo.request-type json
     */
    @InnerAuth
    @PostMapping("/register")
    public ApiResponse<Boolean> register(@RequestBody SysUser sysUser) {
        String username = sysUser.getUserName();
        if (!("true".equals(configService.selectConfigByKey("sys.account.registerUser")))) {
            return ApiResponse.fail("当前系统没有开启注册功能！");
        }
        if (!userService.checkUserNameUnique(sysUser)) {
            return ApiResponse.fail("保存用户'" + username + "'失败，注册账号已存在");
        }
        return ApiResponse.ok(userService.registerUser(sysUser));
    }

    /**
     * 记录用户登录IP地址和登录时间
     *
     * @param sysUser
     * @eo.name 记录用户登录IP地址和登录时间
     * @eo.url /recordlogin
     * @eo.method put
     * @eo.request-type json
     */
    @InnerAuth
    @PutMapping("/recordlogin")
    public ApiResponse<Boolean> recordlogin(@RequestBody SysUser sysUser) {
        return ApiResponse.ok(userService.recordLogin(sysUser));
    }

    /**
     * 返回当前账号在指定应用中的权限，保留管理端和报表约定的顶层字段。
     */
    @GetMapping("getInfo")
    public AjaxResult getInfo(@RequestParam String appCode) {
        if (StringUtils.isBlank(appCode)) {
            return AjaxResult.error("appCode不能为空");
        }
        return identityService
            .find(SecurityUtils.getLoginUser(), appCode)
            .map(
                identity -> {
                    AjaxResult result = AjaxResult.success();
                    result.put("user", identity.user());
                    result.put("roles", identity.roles());
                    result.put("permissions", identity.permissions());
                    return result;
                })
            .orElseGet(() -> AjaxResult.error("无效的appCode"));
    }

    /**
     * 根据用户编号获取详细信息
     *
     * @param userId
     * @eo.name 根据用户编号获取详细信息
     * @eo.url /
     * @eo.method get
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:user:query")
    @GetMapping(value = {"/", "/{userId}"})
    public AjaxResult getInfo(@PathVariable(value = "userId", required = false) Long userId) {
        AjaxResult ajax = AjaxResult.success();
        if (StringUtils.isNotNull(userId)) {
            userService.checkUserDataScope(userId);
            SysUser sysUser = userService.selectUserById(userId);
            sysUser.setPassword(null);
            ajax.put(AjaxResult.DATA_TAG, sysUser);
            ajax.put("postIds", postService.selectPostListByUserId(userId));
            ajax.put(
                "roleIds",
                sysUser.getRoles().stream()
                    .map(SysRole::getRoleId)
                    .collect(Collectors.toList()));
        }
        List<SysRole> roles = roleService.selectRoleAll();
        ajax.put(
            "roles",
            SysUser.isAdmin(userId)
                ? roles
                : roles.stream().filter(r -> !r.isAdmin()).collect(Collectors.toList()));
        ajax.put("posts", postService.selectPostAll());
        return ajax;
    }

    /**
     * 新增用户
     *
     * @param user
     * @eo.name 新增用户
     * @eo.url /
     * @eo.method post
     * @eo.request-type json
     */
    @RequiresPermissions("system:user:add")
    @Log(title = "用户管理", businessType = BusinessType.INSERT)
    @PostMapping
    public AjaxResult add(@Validated @RequestBody SysUser user) {
        deptService.checkDeptDataScope(user.getDeptId());
        roleService.checkRoleDataScope(user.getRoleIds());
        if (!userService.checkUserNameUnique(user)) {
            return error("新增用户'" + user.getUserName() + "'失败，登录账号已存在");
        } else if (StringUtils.isNotEmpty(user.getPhonenumber())
            && !userService.checkPhoneUnique(user)) {
            return error("新增用户'" + user.getUserName() + "'失败，手机号码已存在");
        } else if (StringUtils.isNotEmpty(user.getEmail()) && !userService.checkEmailUnique(user)) {
            return error("新增用户'" + user.getUserName() + "'失败，邮箱账号已存在");
        }
        user.setCreateBy(SecurityUtils.getUsername());
        user.setPassword(SecurityUtils.encryptPassword(user.getPassword()));
        return toAjax(userService.insertUser(user));
    }

    /**
     * 修改用户
     *
     * @param user
     * @eo.name 修改用户
     * @eo.url /
     * @eo.method put
     * @eo.request-type json
     */
    @RequiresPermissions("system:user:edit")
    @Log(title = "用户管理", businessType = BusinessType.UPDATE)
    @PutMapping
    public AjaxResult edit(@Validated @RequestBody SysUser user) {
        userService.checkUserAllowed(user);
        userService.checkUserDataScope(user.getUserId());
        deptService.checkDeptDataScope(user.getDeptId());
        roleService.checkRoleDataScope(user.getRoleIds());
        if (!userService.checkUserNameUnique(user)) {
            return error("修改用户'" + user.getUserName() + "'失败，登录账号已存在");
        } else if (StringUtils.isNotEmpty(user.getPhonenumber())
            && !userService.checkPhoneUnique(user)) {
            return error("修改用户'" + user.getUserName() + "'失败，手机号码已存在");
        } else if (StringUtils.isNotEmpty(user.getEmail()) && !userService.checkEmailUnique(user)) {
            return error("修改用户'" + user.getUserName() + "'失败，邮箱账号已存在");
        }
        user.setUpdateBy(SecurityUtils.getUsername());
        return toAjax(userService.updateUser(user));
    }

    /**
     * 删除用户
     *
     * @param userIds
     * @eo.name 删除用户
     * @eo.url /{userIds}
     * @eo.method delete
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:user:remove")
    @Log(title = "用户管理", businessType = BusinessType.DELETE)
    @DeleteMapping("/{userIds}")
    public AjaxResult remove(@PathVariable Long[] userIds) {
        if (ArrayUtils.contains(userIds, SecurityUtils.getUserId())) {
            return error("当前用户不能删除");
        }
        return toAjax(userService.deleteUserByIds(userIds));
    }

    /**
     * 重置密码
     *
     * @param user
     * @eo.name 重置密码
     * @eo.url /resetPwd
     * @eo.method put
     * @eo.request-type json
     */
    @RequiresPermissions("system:user:edit")
    @Log(title = "用户管理", businessType = BusinessType.UPDATE)
    @PutMapping("/resetPwd")
    public AjaxResult resetPwd(@RequestBody SysUser user) {
        userService.checkUserAllowed(user);
        userService.checkUserDataScope(user.getUserId());
        user.setPassword(SecurityUtils.encryptPassword(user.getPassword()));
        user.setUpdateBy(SecurityUtils.getUsername());
        return toAjax(userService.resetPwd(user));
    }

    /**
     * 状态修改
     *
     * @param user
     * @eo.name 状态修改
     * @eo.url /changeStatus
     * @eo.method put
     * @eo.request-type json
     */
    @RequiresPermissions("system:user:edit")
    @Log(title = "用户管理", businessType = BusinessType.UPDATE)
    @PutMapping("/changeStatus")
    public AjaxResult changeStatus(@RequestBody SysUser user) {
        userService.checkUserAllowed(user);
        userService.checkUserDataScope(user.getUserId());
        user.setUpdateBy(SecurityUtils.getUsername());
        return toAjax(userService.updateUserStatus(user));
    }

    /**
     * 根据用户编号获取授权角色
     *
     * @param userId
     * @eo.name 根据用户编号获取授权角色
     * @eo.url /authRole/{userId}
     * @eo.method get
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:user:query")
    @GetMapping("/authRole/{userId}")
    public AjaxResult authRole(@PathVariable("userId") Long userId) {
        AjaxResult ajax = AjaxResult.success();
        SysUser user = userService.selectUserById(userId);
        List<SysRole> roles = roleService.selectRolesByUserId(userId);
        ajax.put("user", user);
        ajax.put(
            "roles",
            SysUser.isAdmin(userId)
                ? roles
                : roles.stream().filter(r -> !r.isAdmin()).collect(Collectors.toList()));
        return ajax;
    }

    /**
     * 用户授权角色
     *
     * @param req
     * @eo.name 用户授权角色
     * @eo.url /authRole
     * @eo.method put
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:user:edit")
    @Log(title = "用户管理", businessType = BusinessType.GRANT)
    @PutMapping("/authRole")
    public AjaxResult insertAuthRole(@RequestBody UserRoleReq req) {
        Long userId = req.getUserId();
        List<Long> roleIds = req.getRoleIds();

        userService.checkUserDataScope(userId);
        roleService.checkRoleDataScope(roleIds.toArray(new Long[0]));
        userService.insertUserAuth(userId, roleIds.toArray(new Long[0]));
        return success();
    }

    /**
     * 获取部门树列表
     *
     * @param dept
     * @eo.name 获取部门树列表
     * @eo.url /deptTree
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "获取部门树列表", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:user:list")
    @GetMapping("/deptTree")
    public AjaxResult deptTree(SysDept dept) {
        return success(deptService.selectDeptTreeList(dept));
    }
}
