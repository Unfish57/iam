import { request } from '@umijs/max';

const endpoint = '/api/v1/system/console';

export const getConsole = () => request(endpoint);

export const explainPermission = (params) => request(endpoint + '/explain', { params });

export function belongsToApp(permission, code) {
  const prefix = code === 'iam' ? 'system' : code;
  return permission === prefix || permission.startsWith(prefix + ':');
}
