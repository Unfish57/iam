import { request } from '@umijs/max';

// 查询菜单权限列表
export async function getMenuList(params, options) {
  return request('/api/v1/system/menu/list', {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    params,
    ...(options || {}),
  });
}

// 新增菜单权限
export async function addMenu(params, options) {
  return request('/api/v1/system/menu', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    data: params,
    ...(options || {}),
  });
}

// 修改菜单权限
export async function updateMenu(params, options) {
  return request('/api/v1/system/menu', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    data: params,
    ...(options || {}),
  });
}

// 删除菜单权限
export async function removeMenu(ids, options) {
  return request(`/api/v1/system/menu/${ids}`, {
    method: 'DELETE',
    ...(options || {}),
  });
}

// 查询菜单权限详细
export function getMenuTree() {
  return request('/api/v1/system/menu/treeselect', {
    method: 'GET',
  });
}
