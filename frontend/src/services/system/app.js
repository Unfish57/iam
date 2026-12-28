import { request } from '@umijs/max';

export function getAppList({ current: pageNum, ...filters } = {}) {
  return request(`/api/v1/system/app/list`, {
    method: 'get',
    params: { ...filters, pageNum },
  });
}

export function createApp(data) {
  return request(`/api/v1/system/app/add`, {
    method: 'post',
    data,
  });
}

export function updateApp(data) {
  return request(`/api/v1/system/app/edit`, {
    method: 'post',
    data,
  });
}
export function deleteApp(id) {
  return request(`/api/v1/system/app/delete/${id}`, {
    method: 'delete',
  });
}

export function getUserAppList() {
  return request(`/api/v1/system/app/accessible`, {
    method: 'get',
  });
}
