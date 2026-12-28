import { request } from '@umijs/max';

// 查询系统访问记录列表
export async function getLogininforList(params) {
  return request('/api/v1/system/logininfor/list', {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    params,
  });
}

// 删除系统访问记录
export async function removeLogininfor(ids) {
  return request(`/api/v1/system/logininfor/${ids}`, {
    method: 'DELETE',
  });
}

// 解锁用户登录状态
export function unlockLogininfor(userName) {
  return request('/api/v1/system/logininfor/unlock/' + userName, {
    method: 'get',
  });
}

// 清空登录日志
export function cleanLogininfor() {
  return request('/api/v1/system/logininfor/clean', {
    method: 'delete',
  });
}
