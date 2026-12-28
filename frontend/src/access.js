/**
 * @see https://umijs.org/docs/max/access#access
 * */

import { checkRole, matchPermission } from './utils/permission';
export default function access(initialState) {
  const hasPerms = (perm) => {
    return matchPermission(initialState?.currentUser?.permissions || [], perm);
  };
  const roleFiler = (route) => {
    return checkRole(initialState?.currentUser?.roles, route.authority);
  };
  const permissionsObj = (initialState?.currentUser?.permissions || []).reduce((obj, perm) => {
    obj[perm] = true;
    return obj;
  }, {});
  const proxy = new Proxy(
    {},
    {
      get(target, key) {
        // super_admin能够访问所有模块
        if (key === 'hasPerms') {
          return hasPerms;
        }
        if (key === 'roleFiler') {
          return roleFiler;
        }
        if (initialState?.currentUser?.permissions.includes('*:*:*')) {
          return true;
        }
        return !!permissionsObj[key];
      },
    },
  );
  return proxy;
}

export function setSessionToken(access_token) {
  if (access_token) {
    localStorage.setItem('access_token', access_token);
  } else {
    localStorage.removeItem('access_token');
  }
}

export function clearSessionToken() {
  sessionStorage.removeItem('user');
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('expireTime');
}
