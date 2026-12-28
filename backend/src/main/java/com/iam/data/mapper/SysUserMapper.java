package com.iam.data.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.iam.api.domain.SysUser;
import com.iam.common.datascope.DataScope;

import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;

import java.util.List;

/**
 * 用户表 数据层
 *
 * @author unfish
 */
public interface SysUserMapper extends BaseMapper<SysUser> {
    /**
     * 根据条件分页查询用户列表
     *
     * @param user 用户信息
     * @return 用户信息集合信息
     */
    List<SysUser> selectUserList(@Param("q") SysUser user, @Param("scope") DataScope scope, @Param("dates") QueryDates dates, IPage<SysUser> page);

    /**
     * 根据条件分页查询已配用户角色列表
     *
     * @param user 用户信息
     * @return 用户信息集合信息
     */
    List<SysUser> selectAllocatedList(@Param("q") SysUser user, @Param("scope") DataScope scope, IPage<SysUser> page);

    /**
     * 根据条件分页查询未分配用户角色列表
     *
     * @param user 用户信息
     * @return 用户信息集合信息
     */
    List<SysUser> selectUnallocatedList(@Param("q") SysUser user, @Param("scope") DataScope scope, IPage<SysUser> page);

    /**
     * 通过用户名查询用户
     *
     * @param userName 用户名
     * @return 用户对象信息
     */
    public SysUser selectUserByUserName(String userName);

    /**
     * 通过用户ID查询用户
     *
     * @param userId 用户ID
     * @return 用户对象信息
     */
    SysUser selectUserById(Long userId);

    /**
     * 只变更登录元数据，授权版本拦截器据此跳过无关的全局缓存失效。
     */
    @Update("""
        UPDATE sys_user SET login_ip = #{loginIp}, login_date = #{loginDate}
        WHERE user_id = #{userId} AND del_flag = '0'
        """)
    int recordLogin(SysUser user);
}
