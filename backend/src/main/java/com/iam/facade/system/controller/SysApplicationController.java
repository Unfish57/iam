package com.iam.facade.system.controller;

import com.alibaba.fastjson2.JSONObject;
import com.iam.api.model.LoginUser;
import com.iam.common.core.domain.ApiResponse;
import com.iam.common.core.utils.PageUtils;
import com.iam.common.core.web.controller.BaseController;
import com.iam.common.core.web.page.TableDataInfo;
import com.iam.common.log.annotation.Log;
import com.iam.common.log.enums.BusinessType;
import com.iam.data.entity.SysApplication;
import com.iam.data.service.ISysApplicationService;
import com.iam.facade.system.vo.ApplicationCardVO;
import com.iam.security.annotation.RequiresPermissions;
import com.iam.security.utils.SecurityUtils;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 应用门户控制器
 *
 * @eo.api-type http
 * @eo.groupName iam.应用管理
 * @eo.path /api/v1/system/app
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/system/app")
public class SysApplicationController extends BaseController {

    @Autowired
    private ISysApplicationService applicationService;

    /**
     * 获取当前用户可访问的应用门户列表
     *
     * @eo.name 获取当前用户可访问的应用门户列表
     * @eo.url /accessible
     * @eo.method get
     * @eo.request-type json
     */
    @Log(title = "查询可访问应用列表", businessType = BusinessType.QUERY)
    @GetMapping("/accessible")
    public ApiResponse<List<ApplicationCardVO>> getAccessibleApplications() {
        try {
            // 获取当前登录用户
            LoginUser loginUser = SecurityUtils.getLoginUser();
            if (loginUser == null) {
                return ApiResponse.fail("用户未登录");
            }

            log.info(
                "获取用户可访问应用列表: 用户[{}] 权限[{}]",
                loginUser.getUsername(),
                loginUser.getPermissions());

            // 获取用户权限集合
            Set<String> permissions = loginUser.getPermissions();
            if (permissions == null || permissions.isEmpty()) {
                log.warn("用户无任何权限: {}", loginUser.getUsername());
                return ApiResponse.ok(List.of());
            }

            // 查询用户有权限访问的应用（基于app_code权限标识）
            List<SysApplication> applications =
                applicationService.listAccessibleByPermissions(permissions);

            // 转换为前端展示VO
            List<ApplicationCardVO> applicationCards =
                applications.stream()
                    .map(
                        app -> {
                            ApplicationCardVO card = new ApplicationCardVO();
                            BeanUtils.copyProperties(app, card);
                            // 设置应用状态描述
                            card.setStatus(app.getStatus() == 1 ? "运行中" : "已停用");
                            card.setIsInternal(app.getIsInternal() == 1 ? "是" : "否");
                            return card;
                        })
                    .collect(Collectors.toList());

            log.info(
                "返回可访问应用列表: 用户[{}] 应用[{}]",
                loginUser.getUsername(),
                JSONObject.toJSONString(
                    applicationCards.stream()
                        .map(ApplicationCardVO::getAppName)
                        .collect(Collectors.toSet())));

            return ApiResponse.ok(applicationCards);

        } catch (Exception e) {
            log.error("获取可访问应用列表失败: {}", e.getMessage(), e);
            return ApiResponse.fail("获取应用列表失败: " + e.getMessage());
        }
    }

    /**
     * 分页
     *
     * @param query
     * @eo.name 分页
     * @eo.url /list
     * @eo.method get
     * @eo.request-type json
     */
    @Log(title = "查询应用", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:app:query")
    @GetMapping("/list")
    public TableDataInfo list(SysApplication query) {
        var page =
            applicationService
                .lambdaQuery()
                .ne(SysApplication::getAppCode, "iam")
                .like(
                    query.getAppName() != null,
                    SysApplication::getAppName,
                    query.getAppName())
                .like(
                    query.getAppCode() != null,
                    SysApplication::getAppCode,
                    query.getAppCode())
                .eq(
                    query.getAppType() != null,
                    SysApplication::getAppType,
                    query.getAppType())
                .eq(
                    query.getIsInternal() != null,
                    SysApplication::getIsInternal,
                    query.getIsInternal())
                .eq(query.getStatus() != null, SysApplication::getStatus, query.getStatus())
                .orderByAsc(SysApplication::getAppId)
                .page(PageUtils.page(SysApplication.class));
        return PageUtils.table(page);
    }

    /**
     * 新增
     *
     * @param app
     * @eo.name 新增
     * @eo.url /add
     * @eo.method post
     * @eo.request-type json
     */
    @Log(title = "新增应用", businessType = BusinessType.INSERT)
    @RequiresPermissions("system:app:add")
    @PostMapping("/add")
    public ApiResponse<Boolean> add(@RequestBody SysApplication app) {
        try {
            if (app.getAppCode() == null
                || !app.getAppCode().matches("[a-zA-Z0-9_-]+")
                || "system".equalsIgnoreCase(app.getAppCode())) return ApiResponse.fail("应用编码不合法或已保留");
            app.setCreatedAt(java.time.LocalDateTime.now());
            app.setCreatedBy(SecurityUtils.getUsername());
            app.setUpdatedAt(java.time.LocalDateTime.now());
            app.setUpdatedBy(SecurityUtils.getUsername());
            return ApiResponse.ok(applicationService.save(app), "新增应用成功");
        } catch (DuplicateKeyException de) {
            log.error("新增应用失败: {}", de.getMessage(), de);
            return ApiResponse.fail("应用编码已存在");
        } catch (Exception e) {
            log.error("新增应用失败", e);
            return ApiResponse.fail("新增应用失败");
        }
    }

    /**
     * 修改
     *
     * @param app
     * @eo.name 修改
     * @eo.url /edit
     * @eo.method post
     * @eo.request-type json
     */
    @Log(title = "编辑应用", businessType = BusinessType.UPDATE)
    @RequiresPermissions("system:app:edit")
    @PostMapping("/edit")
    public ApiResponse<Boolean> edit(@Validated @RequestBody SysApplication app) {
        try {
            app.setUpdatedAt(java.time.LocalDateTime.now());
            app.setUpdatedBy(SecurityUtils.getUsername());
            if (app.getAppCode() != null) {
                return ApiResponse.fail("应用编码不允许修改");
            }
            return ApiResponse.ok(applicationService.updateById(app), "修改应用成功");
        } catch (Exception e) {
            log.error("修改应用失败", e);
            return ApiResponse.fail("修改应用失败");
        }
    }

    /**
     * 删除
     *
     * @param ids
     * @eo.name 删除
     * @eo.url /delete/{ids}
     * @eo.method delete
     * @eo.request-type json
     */
    @Log(title = "删除应用", businessType = BusinessType.DELETE)
    @RequiresPermissions("system:app:remove")
    @DeleteMapping("/delete/{ids}")
    public ApiResponse<Boolean> remove(@PathVariable List<Long> ids) {
        try {
            return ApiResponse.ok(applicationService.removeBatchByIds(ids), "删除应用成功");
        } catch (Exception e) {
            log.error("删除应用失败", e);
            return ApiResponse.fail("删除应用失败");
        }
    }

    /**
     * 详情
     *
     * @param id
     * @eo.name 详情
     * @eo.url /detail/{id}
     * @eo.method get
     * @eo.request-type json
     */
    @GetMapping("/detail/{id}")
    @RequiresPermissions("system:app:query")
    @Log(title = "查询应用详情", businessType = BusinessType.QUERY)
    public ApiResponse<SysApplication> detail(@PathVariable Long id) {
        try {
            return ApiResponse.ok(applicationService.getById(id));
        } catch (Exception e) {
            log.error("查询应用详情失败", e);
            return ApiResponse.fail("查询失败");
        }
    }
}
