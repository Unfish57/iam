import { request } from '@umijs/max';

const root = '/api/v1/system';

async function list(resource, params) {
  const { rows, total } = await request(`${root}/${resource}/list`, { method: 'GET', params });
  return { data: rows, total, success: true };
}

export const getSessions = (params) => list('online', params);
export const revokeSession = (tokenId) =>
  request(`${root}/online/logout`, { method: 'POST', data: { tokenId } });

export const getNotices = (params) => list('notice', params);
export const getPublished = () => request(`${root}/notice/published`);
export const getNotice = (id) => request(`${root}/notice/${id}`);
export const saveNotice = (data) =>
  request(`${root}/notice`, { method: data.noticeId ? 'PUT' : 'POST', data });
export const removeNotice = (id) => request(`${root}/notice/${id}`, { method: 'DELETE' });
