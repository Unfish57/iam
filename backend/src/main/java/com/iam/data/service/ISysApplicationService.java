package com.iam.data.service;

import com.baomidou.mybatisplus.spring.service.IService;
import com.iam.data.entity.SysApplication;

import java.util.List;
import java.util.Set;

/**
 * @author unfish
 */
public interface ISysApplicationService extends IService<SysApplication> {
    /**
     * 根据权限标识集合返回可访问的应用列表
     *
     * @param permissionCodes 权限标识集合（如：payment、ins, 等）
     * @return 应用列表
     */
    List<SysApplication> listAccessibleByPermissions(Set<String> permissionCodes);
}
