package com.iam.facade.system.controller;

import com.iam.common.core.utils.PageUtils;
import com.iam.common.core.web.controller.BaseController;
import com.iam.common.core.web.domain.AjaxResult;
import com.iam.common.core.web.page.TableDataInfo;
import com.iam.common.log.annotation.Log;
import com.iam.common.log.enums.BusinessType;
import com.iam.data.entity.SysNotice;
import com.iam.data.service.ISysNoticeService;
import com.iam.facade.system.vo.PublishedNotice;
import com.iam.security.annotation.RequiresLogin;
import com.iam.security.annotation.RequiresPermissions;
import com.iam.security.utils.SecurityUtils;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

/**
 * 公告 信息操作处理
 *
 * @author unfish
 * @eo.api-type http
 * @eo.groupName 系统管理.公告
 * @eo.path /api/v1/system/notice
 */
@RestController
@RequestMapping("/api/v1/system/notice")
public class SysNoticeController extends BaseController {
    @Autowired
    private ISysNoticeService noticeService;

    @RequiresLogin
    @GetMapping("/published")
    public AjaxResult published() {
        return success(noticeService.selectPublished().stream().map(PublishedNotice::from).toList());
    }

    /**
     * 获取通知公告列表
     *
     * @param notice
     * @eo.name 获取通知公告列表
     * @eo.url /list
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "分页查询通知公告", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:notice:list")
    @GetMapping("/list")
    public TableDataInfo list(SysNotice notice) {
        return PageUtils.table(noticeService.selectNoticePage(notice, PageUtils.page(SysNotice.class)));
    }

    /**
     * 根据通知公告编号获取详细信息
     *
     * @param noticeId
     * @eo.name 根据通知公告编号获取详细信息
     * @eo.url /{noticeId}
     * @eo.method get
     * @eo.request-type formdata
     */
    @Log(title = "根据通知公告编号获取详细信息", businessType = BusinessType.QUERY)
    @RequiresPermissions("system:notice:query")
    @GetMapping(value = "/{noticeId}")
    public AjaxResult getInfo(@PathVariable Long noticeId) {
        return success(noticeService.selectNoticeById(noticeId));
    }

    /**
     * 新增通知公告
     *
     * @param notice
     * @eo.name 新增通知公告
     * @eo.url /
     * @eo.method post
     * @eo.request-type json
     */
    @RequiresPermissions("system:notice:add")
    @Log(title = "通知公告", businessType = BusinessType.INSERT)
    @PostMapping
    public AjaxResult add(@Validated @RequestBody SysNotice notice) {
        // 未明确发布时先保存为草稿，避免误发给全部登录用户。
        if (notice.getStatus() == null) notice.setStatus("1");
        notice.setCreateBy(SecurityUtils.getUsername());
        return toAjax(noticeService.insertNotice(notice));
    }

    /**
     * 修改通知公告
     *
     * @param notice
     * @eo.name 修改通知公告
     * @eo.url /
     * @eo.method put
     * @eo.request-type json
     */
    @RequiresPermissions("system:notice:edit")
    @Log(title = "通知公告", businessType = BusinessType.UPDATE)
    @PutMapping
    public AjaxResult edit(@Validated @RequestBody SysNotice notice) {
        if (notice.getNoticeId() == null) return AjaxResult.error(400, "请选择要编辑的通知");
        notice.setUpdateBy(SecurityUtils.getUsername());
        return toAjax(noticeService.updateNotice(notice));
    }

    /**
     * 删除通知公告
     *
     * @param noticeIds
     * @eo.name 删除通知公告
     * @eo.url /{noticeIds}
     * @eo.method delete
     * @eo.request-type formdata
     */
    @RequiresPermissions("system:notice:remove")
    @Log(title = "通知公告", businessType = BusinessType.DELETE)
    @DeleteMapping("/{noticeIds}")
    public AjaxResult remove(@PathVariable Long[] noticeIds) {
        return toAjax(noticeService.deleteNoticeByIds(noticeIds));
    }
}
