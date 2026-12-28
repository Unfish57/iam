import { redirectExpiredSession } from '@/requestConfig';
import { getApiBaseUrl } from '@/utils/getApiBaseUrl';
import { UserOutlined } from '@ant-design/icons';
import { Avatar, Button, Space, Upload, message } from 'antd';
import React, { useEffect, useState } from 'react';

const path = getApiBaseUrl().replace(/\/+$/, '') + '/api/v1/system/user/profile/avatar';

class SessionExpired extends Error {}

// 头像是受保护的二进制响应，令牌只通过请求头传递。
async function avatarRequest(method, body, signal) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(path, {
    method,
    body,
    signal,
    cache: 'no-store',
    redirect: 'error',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (response.status === 401) {
    // 旧请求晚到的 401 不应注销已经重新登录的会话。
    if (token === localStorage.getItem('access_token')) redirectExpiredSession();
    throw new SessionExpired();
  }
  if (!response.ok) throw Error('头像请求失败');
  if (method !== 'GET') {
    if ((await response.json()).code !== 200) throw Error('更新头像失败');
    return null;
  }
  if (response.status === 204) return null;
  if (response.status !== 200 || response.headers.get('content-type') !== 'image/png') {
    throw Error('头像格式错误');
  }
  return response.blob();
}

export default function ProfileAvatar() {
  const [src, setSrc] = useState();
  const [busy, setBusy] = useState(true);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let url;
    avatarRequest('GET', undefined, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        if (blob) url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch((error) => {
        if (!controller.signal.aborted && !(error instanceof SessionExpired)) {
          message.warning('暂时无法读取头像');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [revision]);

  async function update(file) {
    let form;
    if (file) {
      if (file.size > 1024 * 1024 || !['image/jpeg', 'image/png'].includes(file.type)) {
        message.warning('请选择不超过 1 MiB 的 PNG 或 JPEG 图片');
        return;
      }
      form = new FormData();
      form.append('file', file);
    }
    setBusy(true);
    try {
      await avatarRequest(file ? 'POST' : 'DELETE', form);
      refresh((n) => n + 1);
      message.success(file ? '头像已更新' : '头像已移除');
    } catch (error) {
      setBusy(false);
      if (!(error instanceof SessionExpired)) message.error('更新失败，请检查图片规格或稍后再试');
    }
  }

  return (
    <Space direction="vertical" align="center">
      <Avatar size={80} src={src} icon={<UserOutlined />} />
      <Space>
        <Upload
          accept="image/png,image/jpeg"
          disabled={busy}
          showUploadList={false}
          beforeUpload={(file) => {
            update(file);
            return Upload.LIST_IGNORE;
          }}
        >
          <Button loading={busy}>更换头像</Button>
        </Upload>
        {src && (
          <Button disabled={busy} onClick={() => update()}>
            移除头像
          </Button>
        )}
      </Space>
      <small>PNG 或 JPEG，最大 1 MiB，宽高各不超过 1024 像素</small>
    </Space>
  );
}
