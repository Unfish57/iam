import { clearSessionToken } from '@/access';
import { request } from '@umijs/max';

/** 登录接口 POST /api/v1/auth/login */
export async function login(body, options) {
  return request('/api/v1/auth/login', {
    method: 'POST',
    headers: {
      isToken: false,
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  });
}

/** 退出登录接口 DELETE /api/v1/auth/logout */
export async function logout() {
  try {
    await request('/api/v1/auth/logout', { method: 'delete' });
  } finally {
    clearSessionToken();
  }
}

// 获取手机验证码
export async function getMobileCaptcha(data) {
  return request(`/api/v1/auth/sendOtpSms`, {
    method: 'POST',
    data,
  });
}
