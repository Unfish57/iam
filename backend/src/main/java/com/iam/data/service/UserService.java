package com.iam.data.service;

import com.iam.api.domain.SysDept;
import com.iam.api.domain.SysUser;
import com.iam.api.model.LoginUser;
import com.iam.common.core.domain.ApiResponse;
import com.iam.common.core.web.domain.AjaxResult;

import jakarta.servlet.http.HttpServletResponse;

import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

public interface UserService {
    void export(HttpServletResponse response, SysUser user);

    AjaxResult importData(MultipartFile file, boolean updateSupport) throws Exception;

    void importTemplate(HttpServletResponse response) throws IOException;

    ApiResponse<LoginUser> info(String username);

    ApiResponse<Boolean> register(SysUser sysUser);

    ApiResponse<Boolean> recordlogin(SysUser sysUser);

    AjaxResult getInfo();

    AjaxResult getInfo(Long userId);

    AjaxResult add(SysUser user);

    AjaxResult edit(SysUser user);

    AjaxResult remove(Long[] userIds);

    AjaxResult resetPwd(SysUser user);

    AjaxResult changeStatus(SysUser user);

    AjaxResult authRole(Long userId);

    AjaxResult insertAuthRole(Long userId, Long[] roleIds);

    AjaxResult deptTree(SysDept dept);
}
