import { request } from '@umijs/max';

// 查询参数配置列表
export async function getConfigList(params) {
  return request('/api/v1/system/config/list', {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    params,
  });
}

// 新增参数配置
export async function addConfig(params) {
  return request('/api/v1/system/config', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    data: params,
  });
}

// 修改参数配置
export async function updateConfig(params) {
  return request('/api/v1/system/config', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    data: params,
  });
}

// 删除参数配置
export async function removeConfig(ids) {
  return request(`/api/v1/system/config/${ids}`, {
    method: 'DELETE',
  });
}

// 刷新参数缓存
export function refreshConfigCache() {
  return request('/api/v1/system/config/refreshCache', {
    method: 'delete',
  });
}
