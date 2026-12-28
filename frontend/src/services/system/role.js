import { ContentType } from '@/enums/httpEnum';
import { request } from '@umijs/max';

// 查询角色信息列表
export async function getRoleList(params) {
  return request('/api/v1/system/role/list', {
    method: 'GET',
    headers: { 'Content-Type': ContentType.FORM_URLENCODED },
    params,
  });
}

// 新增角色信息
export async function addRole(params) {
  return request('/api/v1/system/role', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    data: params,
  });
}

// 修改角色信息
export async function updateRole(params) {
  return request('/api/v1/system/role', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    data: params,
  });
}

// 删除角色信息
export async function removeRole(ids) {
  return request(`/api/v1/system/role/${ids}`, {
    method: 'DELETE',
  });
}

// 获取角色菜单列表
export function getRoleMenuList(id) {
  return request(`/api/v1/system/menu/roleMenuTreeselect/${id}`, {
    method: 'get',
  });
}

// 角色状态修改
export function changeRoleStatus(roleId, status) {
  const data = {
    roleId,
    status,
  };
  return request('/api/v1/system/role/changeStatus', {
    method: 'put',
    data: data,
  });
}

// 查询角色已授权用户列表
export function allocatedUserList(params) {
  return request('/api/v1/system/role/authUser/allocatedList', {
    method: 'get',
    params,
  });
}

// 查询角色未授权用户列表
export function unallocatedUserList(params) {
  return request('/api/v1/system/role/authUser/unallocatedList', {
    method: 'get',
    params,
  });
}

// 取消用户授权角色
export function authUserCancel(data) {
  return request('/api/v1/system/role/authUser/cancel', {
    method: 'put',
    data: data,
  });
}

// 批量取消用户授权角色
export function authUserCancelAll(data) {
  return request('/api/v1/system/role/authUser/cancelAll', {
    method: 'put',
    params: data,
  });
}

// 授权用户选择
export function authUserSelectAll(data) {
  return request('/api/v1/system/role/authUser/selectAll', {
    method: 'put',
    params: data,
    headers: { 'Content-Type': ContentType.FORM_URLENCODED },
  });
}

export const getRoleDepartments = (id) => request(`/api/v1/system/role/deptTree/${id}`);
export const saveDataScope = (data) =>
  request('/api/v1/system/role/dataScope', { method: 'PUT', data });
