package com.iam.data.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.iam.api.domain.SysRole;
import com.iam.common.datascope.DataScope;
import com.iam.data.entity.ConsoleSummary;

import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 角色表 数据层
 *
 * @author unfish
 */
public interface SysRoleMapper extends BaseMapper<SysRole> {
    /**
     * 根据条件分页查询角色数据
     *
     * @param role 角色信息
     * @return 角色数据集合信息
     */
    List<SysRole> selectRoleList(@Param("q") SysRole role, @Param("scope") DataScope scope, @Param("dates") QueryDates dates, IPage<SysRole> page);

    /**
     * 根据用户ID查询角色
     *
     * @param userId 用户ID
     * @return 角色列表
     */
    public List<SysRole> selectRolePermissionByUserId(Long userId);

    /**
     * 根据用户ID获取角色选择框列表
     *
     * @param userId 用户ID
     * @return 选中角色ID列表
     */
    public List<Long> selectRoleListByUserId(Long userId);

    /**
     * 根据用户ID查询角色
     *
     * @param userName 用户名
     * @return 角色列表
     */
    public List<SysRole> selectRolesByUserName(String userName);

    @Select("""
        SELECT r.app_code AS code, r.role_name AS name, r.role_key AS roleKey,
               r.status, COUNT(DISTINCT ur.user_id) AS members
        FROM sys_role r LEFT JOIN sys_user_role ur ON ur.role_id = r.role_id
        WHERE r.del_flag = '0' GROUP BY r.role_id ORDER BY r.role_id
        """)
    List<ConsoleSummary.Role> summary();
}
