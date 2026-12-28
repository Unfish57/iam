import { request } from '@umijs/max';

// 查询岗位信息列表
export async function getPostList(params) {
  return request('/api/v1/system/post/list', {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    params,
  });
}

// 新增岗位信息
export async function addPost(params) {
  return request('/api/v1/system/post', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    data: params,
  });
}

// 修改岗位信息
export async function updatePost(params) {
  return request('/api/v1/system/post', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    data: params,
  });
}

// 删除岗位信息
export async function removePost(ids) {
  return request(`/api/v1/system/post/${ids}`, {
    method: 'DELETE',
  });
}
