package com.iam.data.service.impl;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.iam.api.domain.SysDept;
import com.iam.api.domain.SysRole;
import com.iam.api.domain.SysUser;
import com.iam.common.core.constant.UserConstants;
import com.iam.common.core.exception.ServiceException;
import com.iam.common.core.utils.StringUtils;
import com.iam.common.datascope.DataScope;
import com.iam.data.entity.SysMenu;
import com.iam.data.entity.SysRoleDept;
import com.iam.data.entity.SysRoleMenu;
import com.iam.data.entity.SysUserRole;
import com.iam.data.mapper.QueryDates;
import com.iam.data.mapper.SysApplicationMapper;
import com.iam.data.mapper.SysMenuMapper;
import com.iam.data.mapper.SysRoleDeptMapper;
import com.iam.data.mapper.SysRoleMapper;
import com.iam.data.mapper.SysRoleMenuMapper;
import com.iam.data.mapper.SysUserRoleMapper;
import com.iam.data.service.ISysDeptService;
import com.iam.data.service.ISysRoleService;
import com.iam.security.utils.SecurityUtils;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * 角色 业务层处理
 *
 * @author unfish
 */
@Service
public class SysRoleServiceImpl implements ISysRoleService {
    @Autowired
    private SysApplicationMapper applicationMapper;

    @Autowired
    private ISysDeptService deptService;

    @Autowired
    private SysMenuMapper menuMapper;

    @Autowired
    private SysRoleMapper roleMapper;

    @Autowired
    private SysRoleMenuMapper roleMenuMapper;

    @Autowired
    private SysUserRoleMapper userRoleMapper;

    @Autowired
    private SysRoleDeptMapper roleDeptMapper;

    /**
     * 根据条件分页查询角色数据
     *
     * @param role 角色信息
     * @return 角色数据集合信息
     */
    @Override
    public List<SysRole> selectRoleList(SysRole role) {
        return roleMapper.selectRoleList(role, DataScope.current(), QueryDates.from(role), null);
    }

    @Override
    public IPage<SysRole> selectRolePage(SysRole role, IPage<SysRole> page) {
        page.setRecords(roleMapper.selectRoleList(role, DataScope.current(), QueryDates.from(role), page));
        return page;
    }

    /**
     * 根据用户ID查询角色
     *
     * @param userId 用户ID
     * @return 角色列表
     */
    @Override
    public List<SysRole> selectRolesByUserId(Long userId) {
        List<SysRole> userRoles = roleMapper.selectRolePermissionByUserId(userId);
        List<SysRole> roles = selectRoleAll();
        for (SysRole role : roles) {
            for (SysRole userRole : userRoles) {
                if (role.getRoleId().longValue() == userRole.getRoleId().longValue()) {
                    role.setFlag(true);
                    break;
                }
            }
        }
        return roles;
    }

    /**
     * 根据用户ID查询权限
     *
     * @param userId 用户ID
     * @return 权限列表
     */
    @Override
    public Set<String> selectRolePermissionByUserId(Long userId) {
        List<SysRole> perms = roleMapper.selectRolePermissionByUserId(userId);
        Set<String> permsSet = new HashSet<>();
        for (SysRole perm : perms) {
            if (StringUtils.isNotNull(perm)) {
                permsSet.addAll(Arrays.asList(perm.getRoleKey().trim().split(",")));
            }
        }
        return permsSet;
    }

    /**
     * 查询所有角色
     *
     * @return 角色列表
     */
    @Override
    public List<SysRole> selectRoleAll() {
        return selectRoleList(new SysRole());
    }

    /**
     * 根据用户ID获取角色选择框列表
     *
     * @param userId 用户ID
     * @return 选中角色ID列表
     */
    @Override
    public List<Long> selectRoleListByUserId(Long userId) {
        return roleMapper.selectRoleListByUserId(userId);
    }

    /**
     * 通过角色ID查询角色
     *
     * @param roleId 角色ID
     * @return 角色对象信息
     */
    @Override
    public SysRole selectRoleById(Long roleId) {
        return roleMapper.selectById(roleId);
    }

    /**
     * 校验角色名称是否唯一
     *
     * @param role 角色信息
     * @return 结果
     */
    @Override
    public boolean checkRoleNameUnique(SysRole role) {
        Long roleId = StringUtils.isNull(role.getRoleId()) ? -1L : role.getRoleId();
        SysRole info = roleMapper.selectOne(Wrappers.<SysRole>lambdaQuery()
            .select(SysRole::getRoleId).eq(SysRole::getRoleName, role.getRoleName()));
        if (StringUtils.isNotNull(info) && info.getRoleId().longValue() != roleId.longValue()) {
            return UserConstants.NOT_UNIQUE;
        }
        return UserConstants.UNIQUE;
    }

    /**
     * 校验角色权限是否唯一
     *
     * @param role 角色信息
     * @return 结果
     */
    @Override
    public boolean checkRoleKeyUnique(SysRole role) {
        Long roleId = StringUtils.isNull(role.getRoleId()) ? -1L : role.getRoleId();
        SysRole info = roleMapper.selectOne(Wrappers.<SysRole>lambdaQuery()
            .select(SysRole::getRoleId).eq(SysRole::getRoleKey, role.getRoleKey()));
        if (StringUtils.isNotNull(info) && info.getRoleId().longValue() != roleId.longValue()) {
            return UserConstants.NOT_UNIQUE;
        }
        return UserConstants.UNIQUE;
    }

    /**
     * 校验角色是否允许操作
     *
     * @param role 角色信息
     */
    @Override
    public void checkRoleAllowed(SysRole role) {
        if (StringUtils.isNotNull(role.getRoleId()) && role.isAdmin()) {
            throw new ServiceException("不允许操作超级管理员角色");
        }
    }

    /**
     * 校验角色是否有数据权限
     *
     * @param roleIds 角色id
     */
    @Override
    public void checkRoleDataScope(Long... roleIds) {
        if (!SysUser.isAdmin(SecurityUtils.getUserId())) {
            for (Long roleId : roleIds) {
                SysRole role = new SysRole();
                role.setRoleId(roleId);
                List<SysRole> roles = selectRoleList(role);
                if (StringUtils.isEmpty(roles)) {
                    throw new ServiceException("没有权限访问角色数据！");
                }
            }
        }
    }

    /**
     * 通过角色ID查询角色使用数量
     *
     * @param roleId 角色ID
     * @return 结果
     */
    @Override
    public int countUserRoleByRoleId(Long roleId) {
        return userRoleMapper.countUserRoleByRoleId(roleId);
    }

    /**
     * 新增保存角色信息
     *
     * @param role 角色信息
     * @return 结果
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public int insertRole(SysRole role) {
        if (StringUtils.isBlank(role.getAppCode())) {
            role.setAppCode("iam");
        }
        role.setRoleId(null);
        role.setDelFlag("0");
        role.setDeptCheckStrictly(false);
        if (StringUtils.isBlank(role.getDataScope())) {
            role.setDataScope(DataScope.SELF);
        }
        Set<Long> departments = validateScope(role);
        EntityAudit.creating(role);
        roleMapper.insert(role);
        insertRoleDepartments(role.getRoleId(), departments);
        return insertRoleMenu(role);
    }

    /**
     * 修改保存角色信息
     *
     * @param role 角色信息
     * @return 结果
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public int updateRole(SysRole role) {
        // 应用归属和数据范围有独立边界，普通编辑不回写这些字段。
        int rows = roleMapper.update(null, Wrappers.<SysRole>lambdaUpdate()
            .eq(SysRole::getRoleId, role.getRoleId())
            .set(SysRole::getRoleName, role.getRoleName())
            .set(SysRole::getRoleKey, role.getRoleKey())
            .set(SysRole::getRoleSort, role.getRoleSort())
            .set(SysRole::isMenuCheckStrictly, role.isMenuCheckStrictly())
            .set(role.getStatus() != null, SysRole::getStatus, role.getStatus())
            .set(role.getRemark() != null, SysRole::getRemark, role.getRemark())
            .set(SysRole::getUpdateBy, SecurityUtils.getUsername())
            .set(SysRole::getUpdateTime, new Date()));
        if (rows != 1) {
            throw new ServiceException("角色不存在");
        }
        // 删除角色与菜单关联
        roleMenuMapper.deleteRoleMenuByRoleId(role.getRoleId());
        return insertRoleMenu(role);
    }

    /**
     * 修改角色状态
     *
     * @param role 角色信息
     * @return 结果
     */
    @Override
    public int updateRoleStatus(SysRole role) {
        if (!"0".equals(role.getStatus()) && !"1".equals(role.getStatus())) {
            throw new ServiceException("角色状态无效", 400);
        }
        return roleMapper.update(null, Wrappers.<SysRole>lambdaUpdate()
            .eq(SysRole::getRoleId, role.getRoleId())
            .set(SysRole::getStatus, role.getStatus())
            .set(SysRole::getUpdateBy, SecurityUtils.getUsername())
            .set(SysRole::getUpdateTime, new Date()));
    }

    /**
     * 修改数据权限信息
     *
     * @param role 角色信息
     * @return 结果
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public int authDataScope(SysRole role) {
        var stored = roleMapper.selectById(role.getRoleId());
        if (stored == null || !"iam".equals(stored.getAppCode())) {
            throw new ServiceException("仅 IAM 角色可以设置管理数据范围", 400);
        }
        Set<Long> departments = validateScope(role);
        int rows = roleMapper.update(null, Wrappers.<SysRole>lambdaUpdate()
            .eq(SysRole::getRoleId, role.getRoleId())
            .set(SysRole::getDataScope, role.getDataScope())
            .set(SysRole::isDeptCheckStrictly, false)
            .set(SysRole::getUpdateBy, SecurityUtils.getUsername())
            .set(SysRole::getUpdateTime, new Date()));
        if (rows != 1) {
            throw new ServiceException("角色不存在");
        }
        roleDeptMapper.deleteRoleDeptByRoleId(role.getRoleId());
        insertRoleDepartments(role.getRoleId(), departments);
        return rows;
    }

    private Set<Long> validateScope(SysRole role) {
        String scope = role.getDataScope();
        if (scope == null || !Set.of(DataScope.ALL, DataScope.CUSTOM, DataScope.DEPARTMENT,
            DataScope.SUBTREE, DataScope.SELF).contains(scope)) {
            throw new ServiceException("数据范围无效", 400);
        }
        if (!DataScope.CUSTOM.equals(scope)) {
            if (!DataScope.SELF.equals(scope) && !DataScope.current().unrestricted()) {
                throw new ServiceException("只能授予本人或可管理的指定部门范围", 403);
            }
            return Set.of();
        }
        if (role.getDeptIds() == null || role.getDeptIds().length == 0) {
            throw new ServiceException("请至少选择一个部门", 400);
        }
        Set<Long> ids = new LinkedHashSet<>(Arrays.asList(role.getDeptIds()));
        SysDept active = new SysDept();
        active.setStatus("0");
        var visible = deptService.selectDeptList(active).stream().map(SysDept::getDeptId).toList();
        if (ids.stream().anyMatch(id -> id == null || id <= 0) || !visible.containsAll(ids)) {
            throw new ServiceException("所选部门不存在、已停用或超出可管理范围", 400);
        }
        return ids;
    }

    /**
     * 新增角色菜单信息
     *
     * @param role 角色对象
     */
    public int insertRoleMenu(SysRole role) {
        // 以持久化的归属为准，禁止通过编辑角色把已有成员迁移到另一应用。
        SysRole stored = roleMapper.selectById(role.getRoleId());
        if (stored == null || !"0".equals(stored.getDelFlag())) {
            throw new ServiceException("角色不存在");
        }
        String app = stored.getAppCode();
        if (role.getAppCode() != null && !role.getAppCode().equals(app)) {
            throw new ServiceException("不能更改角色所属应用");
        }
        if ("system".equalsIgnoreCase(app) || applicationMapper.findExact(app) == null) {
            throw new ServiceException("应用未登记");
        }
        if (role.getMenuIds() == null || role.getMenuIds().length == 0) {
            return 1;
        }
        Set<Long> ids = new LinkedHashSet<>(Arrays.asList(role.getMenuIds()));
        String scope = "iam".equals(app) ? "system" : app;
        // 同一次查询校验全部资源，避免按菜单逐个访问数据库。
        var menus = menuMapper.selectList(Wrappers.<SysMenu>lambdaQuery()
            .select(SysMenu::getMenuId, SysMenu::getPerms).in(SysMenu::getMenuId, ids));
        if (menus.size() != ids.size()) {
            throw new ServiceException("所选菜单不存在");
        }
        for (var menu : menus) {
            String key = menu.getPerms();
            if (!scope.equals(key) && (key == null || !key.startsWith(scope + ":"))) {
                throw new ServiceException("所选菜单不属于当前应用");
            }
        }
        var links = new ArrayList<SysRoleMenu>(ids.size());
        for (Long id : ids) {
            var link = new SysRoleMenu();
            link.setRoleId(role.getRoleId());
            link.setMenuId(id);
            links.add(link);
        }
        return roleMenuMapper.batchRoleMenu(links);
    }

    private void insertRoleDepartments(Long roleId, Set<Long> ids) {
        if (ids.isEmpty()) {
            return;
        }
        var links = new ArrayList<SysRoleDept>(ids.size());
        for (Long deptId : ids) {
            var link = new SysRoleDept();
            link.setRoleId(roleId);
            link.setDeptId(deptId);
            links.add(link);
        }
        roleDeptMapper.batchRoleDept(links);
    }

    /**
     * 通过角色ID删除角色
     *
     * @param roleId 角色ID
     * @return 结果
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public int deleteRoleById(Long roleId) {
        // 删除角色与菜单关联
        roleMenuMapper.deleteRoleMenuByRoleId(roleId);
        // 删除角色与部门关联
        roleDeptMapper.deleteRoleDeptByRoleId(roleId);
        return roleMapper.deleteById(roleId);
    }

    /**
     * 批量删除角色信息
     *
     * @param roleIds 需要删除的角色ID
     * @return 结果
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public int deleteRoleByIds(Long[] roleIds) {
        for (Long roleId : roleIds) {
            checkRoleAllowed(new SysRole(roleId));
            checkRoleDataScope(roleId);
            SysRole role = selectRoleById(roleId);
            if (countUserRoleByRoleId(roleId) > 0) {
                throw new ServiceException(String.format("%1$s已分配,不能删除", role.getRoleName()));
            }
        }
        // 删除角色与菜单关联
        roleMenuMapper.deleteRoleMenu(roleIds);
        // 删除角色与部门关联
        roleDeptMapper.deleteRoleDept(roleIds);
        return roleMapper.deleteByIds(Arrays.asList(roleIds));
    }

    /**
     * 取消授权用户角色
     *
     * @param userRole 用户和角色关联信息
     * @return 结果
     */
    @Override
    public int deleteAuthUser(SysUserRole userRole) {
        return userRoleMapper.deleteUserRoleInfo(userRole);
    }

    /**
     * 批量取消授权用户角色
     *
     * @param roleId  角色ID
     * @param userIds 需要取消授权的用户数据ID
     * @return 结果
     */
    @Override
    public int deleteAuthUsers(Long roleId, Long[] userIds) {
        return userRoleMapper.deleteUserRoleInfos(roleId, userIds);
    }

    /**
     * 批量选择授权用户角色
     *
     * @param roleId  角色ID
     * @param userIds 需要授权的用户数据ID
     * @return 结果
     */
    @Override
    public int insertAuthUsers(Long roleId, Long[] userIds) {
        // 新增用户与角色管理
        List<SysUserRole> list = new ArrayList<SysUserRole>();
        for (Long userId : userIds) {
            SysUserRole ur = new SysUserRole();
            ur.setUserId(userId);
            ur.setRoleId(roleId);
            list.add(ur);
        }
        return userRoleMapper.batchUserRole(list);
    }
}
