import { useRef } from 'react';
import { useAccess } from '@umijs/max';
import { ProTable } from '@ant-design/pro-components';
import { Button, message, Modal, Space, Tag, Typography } from 'antd';
import { getSessions, revokeSession } from '@/services/system/management';
import dayjs from 'dayjs';

const time = (value) => (value ? dayjs(value).format('YYYY-MM-DD HH:mm:ss') : '—');

export default function Online() {
  const ref = useRef();
  const { hasPerms } = useAccess();
  const [modal, context] = Modal.useModal();
  const canRevoke = hasPerms('system:online:forceLogout');

  function confirmLogout(item) {
    modal.confirm({
      title: '确认强制下线？',
      content: `账号 ${item.userName} 在 ${time(
        item.loginTime,
      )} 登录的会话将立即失效。该账号的其他会话不受影响。`,
      okText: '确认下线',
      okButtonProps: { danger: true },
      cancelText: '取消',
      async onOk() {
        await revokeSession(item.tokenId);
        message.success('该会话已下线');
        ref.current?.reload();
      },
    });
  }

  const columns = [
    {
      title: '账号',
      dataIndex: 'userName',
      fieldProps: { placeholder: '输入完整账号' },
      render: (_, item) => (
        <Space>
          <Typography.Text strong>{item.userName}</Typography.Text>
          {item.current && <Tag color="processing">当前会话</Tag>}
          {item.protectedAccount && <Tag>受保护</Tag>}
        </Space>
      ),
    },
    { title: '登录 IP', dataIndex: 'ipaddr', fieldProps: { placeholder: '输入完整 IP' } },
    { title: '登录时间', dataIndex: 'loginTime', search: false, renderText: time },
    {
      title: '预计到期时间',
      dataIndex: 'expireTime',
      search: false,
      renderText: time,
      tooltip: '会话活跃时，到期时间会随续期更新。',
    },
    ...(canRevoke
      ? [
          {
            title: '操作',
            valueType: 'option',
            width: 116,
            render: (_, item) =>
              item.current || item.protectedAccount ? (
                '—'
              ) : (
                <Button type="link" danger size="small" onClick={() => confirmLogout(item)}>
                  强制下线
                </Button>
              ),
          },
        ]
      : []),
  ];

  return (
    <>
      {context}
      <ProTable
        headerTitle="在线会话"
        tooltip="按登录会话统计，同一账号可同时登录多个终端。"
        rowKey="tokenId"
        actionRef={ref}
        request={getSessions}
        columns={columns}
        search={{ labelWidth: 'auto', defaultCollapsed: false }}
        pagination={{
          defaultPageSize: 10,
          pageSizeOptions: [10, 20, 50, 100],
          showSizeChanger: true,
        }}
        options={{ density: true, reload: true, setting: false }}
        scroll={{ x: 800 }}
      />
    </>
  );
}
