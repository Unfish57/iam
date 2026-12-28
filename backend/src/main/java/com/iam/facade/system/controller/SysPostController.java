package com.iam.facade.system.controller;

import com.iam.common.core.utils.PageUtils;
import com.iam.common.core.utils.poi.ExcelUtil;
import com.iam.common.core.web.controller.BaseController;
import com.iam.common.core.web.domain.AjaxResult;
import com.iam.common.core.web.page.TableDataInfo;
import com.iam.common.log.annotation.Log;
import com.iam.common.log.enums.BusinessType;
import com.iam.data.entity.SysPost;
import com.iam.data.service.ISysPostService;
import com.iam.security.annotation.RequiresPermissions;
import com.iam.security.utils.SecurityUtils;

import jakarta.servlet.http.HttpServletResponse;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 岗位信息操作处理
 *
 * @author unfish
 * @eo.api-type http
 * @eo.groupName 系统管理.岗位信息操作处理
 * @eo.path /api/v1/system/post
 */
@RestController
@RequestMapping("/api/v1/system/post")
public class SysPostController extends BaseController {
    @Autowired
    private ISysPostService postService;

    /**
     * 获取岗位列表
     *
     * @param post
     * @eo.name 获取岗位列表
     * @eo.url /list
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "分页查询岗位管理", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:post:list")
    @GetMapping("/list")
    public TableDataInfo list(SysPost post) {
        return PageUtils.table(postService.selectPostPage(post, PageUtils.page(SysPost.class)));
    }

    /**
     * @param response
     * @param post
     * @return void
     * @eo.name export
     * @eo.url /export
     * @eo.method post
     * @eo.request-type formdata
     */
    @Log(title = "岗位管理", businessType = BusinessType.EXPORT)
    @RequiresPermissions("system:post:export")
    @PostMapping("/export")
    public void export(HttpServletResponse response, SysPost post) {
        List<SysPost> list = postService.selectPostList(post);
        ExcelUtil<SysPost> util = new ExcelUtil<SysPost>(SysPost.class);
        util.exportExcel(response, list, "岗位数据");
    }

    /**
     * 根据岗位编号获取详细信息
     *
     * @param postId
     * @eo.name 根据岗位编号获取详细信息
     * @eo.url /{postId}
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "根据岗位编号获取详细信息", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:post:query")
    @GetMapping(value = "/{postId}")
    public AjaxResult getInfo(@PathVariable Long postId) {
        return success(postService.selectPostById(postId));
    }

    /**
     * 新增岗位
     *
     * @param post
     * @eo.name 新增岗位
     * @eo.url /
     * @eo.method post
     * @eo.request-type json
     */
    @RequiresPermissions("system:post:add")
    @Log(title = "岗位管理", businessType = BusinessType.INSERT)
    @PostMapping
    public AjaxResult add(@Validated @RequestBody SysPost post) {
        if (!postService.checkPostNameUnique(post)) {
            return error("新增岗位'" + post.getPostName() + "'失败，岗位名称已存在");
        } else if (!postService.checkPostCodeUnique(post)) {
            return error("新增岗位'" + post.getPostName() + "'失败，岗位编码已存在");
        }
        post.setCreateBy(SecurityUtils.getUsername());
        return toAjax(postService.insertPost(post));
    }

    /**
     * 修改岗位
     *
     * @param post
     * @eo.name 修改岗位
     * @eo.url /
     * @eo.method put
     * @eo.request-type json
     */
    @RequiresPermissions("system:post:edit")
    @Log(title = "岗位管理", businessType = BusinessType.UPDATE)
    @PutMapping
    public AjaxResult edit(@Validated @RequestBody SysPost post) {
        if (!postService.checkPostNameUnique(post)) {
            return error("修改岗位'" + post.getPostName() + "'失败，岗位名称已存在");
        } else if (!postService.checkPostCodeUnique(post)) {
            return error("修改岗位'" + post.getPostName() + "'失败，岗位编码已存在");
        }
        post.setUpdateBy(SecurityUtils.getUsername());
        return toAjax(postService.updatePost(post));
    }

    /**
     * 删除岗位
     *
     * @param postIds
     * @eo.name 删除岗位
     * @eo.url /{postIds}
     * @eo.method delete
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:post:remove")
    @Log(title = "岗位管理", businessType = BusinessType.DELETE)
    @DeleteMapping("/{postIds}")
    public AjaxResult remove(@PathVariable Long[] postIds) {
        return toAjax(postService.deletePostByIds(postIds));
    }

    /**
     * 获取岗位选择框列表
     *
     * @eo.name 获取岗位选择框列表
     * @eo.url /optionselect
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "获取岗位选择框列表", businessType = BusinessType.QUERY)
    @GetMapping("/optionselect")
    public AjaxResult optionselect() {
        List<SysPost> posts = postService.selectPostAll();
        return success(posts);
    }
}
