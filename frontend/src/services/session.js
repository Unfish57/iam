import { request } from '@umijs/max';

export async function getUserInfo(options) {
  return request('/api/v1/system/user/getInfo', {
    method: 'GET',
    ...(options || {}),
  });
}
