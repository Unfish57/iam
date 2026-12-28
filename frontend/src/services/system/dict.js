import { request } from '@umijs/max';
import { HttpResult } from '@/enums/httpEnum';

/** 字典类型请求。
 * @author unfish
 */
export async function getDictTypeList(params) {
  return request(`/api/v1/system/dict/type/list`, {
    params: {
      ...params,
    },
    method: 'GET',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
  });
}

// 查询字典类型详细
export function getDictType(dictId) {
  return request(`/api/v1/system/dict/type/${dictId}`, {
    method: 'GET',
  });
}

// 查询字典数据详细
export async function getDictValueEnum(dictType, isDigital) {
  const resp = await request(`/api/v1/system/dict/data/type/${dictType}`, {
    method: 'GET',
  });
  if (resp.code === HttpResult.SUCCESS) {
    const opts = {};
    (resp.data ?? []).forEach((item) => {
      opts[item.dictValue] = {
        text: item.dictLabel,
        label: item.dictLabel,
        value: isDigital ? Number(item.dictValue) : item.dictValue,
        key: item.dictCode,
        listClass: item.listClass,
        status: item.listClass,
      };
    });
    return opts;
  } else {
    return {};
  }
}

// 新增字典类型
export async function addDictType(params) {
  return request('/api/v1/system/dict/type', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    data: params,
  });
}

// 修改字典类型
export async function updateDictType(params) {
  return request('/api/v1/system/dict/type', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
    data: params,
  });
}

// 删除字典类型
export async function removeDictType(ids) {
  return request(`/api/v1/system/dict/type/${ids}`, {
    method: 'DELETE',
  });
}

// 获取字典选择框列表
export async function getDictTypeOptionSelect(params) {
  return request('/api/v1/system/dict/type/optionselect', {
    params: {
      ...params,
    },
    method: 'GET',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
    },
  });
}
