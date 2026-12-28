import { request } from '@umijs/max';

// 查询操作日志记录列表
export async function getOperlogList(params) {
  return request('/api/v1/system/operlog/list', {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    params,
  });
}
