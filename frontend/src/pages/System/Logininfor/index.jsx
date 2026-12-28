import React, { useState, useRef, useEffect } from 'react';
import { useAccess } from '@umijs/max';
import { Button, message, Modal } from 'antd';
import { ProTable } from '@ant-design/pro-components';

import { DeleteOutlined, ExclamationCircleOutlined, UnlockOutlined } from '@ant-design/icons';
import {
  getLogininforList,
  removeLogininfor,
  unlockLogininfor,
  cleanLogininfor,
} from '@/services/monitor/logininfor';
import DictTag from '@/components/DictTag';
import { getDictValueEnum } from '@/services/system/dict';

const handleRemove = async (selectedRows) => {
  const hide = message.loading('正在删除');
  if (!selectedRows) return true;
  try {
    await removeLogininfor(selectedRows.map((row) => row.infoId).join(','));
    hide();
    message.success('删除成功');
  } finally {
    hide();
  }
};

const handleClean = async () => {
  const hide = message.loading('请稍候');
  try {
    await cleanLogininfor();
    hide();
    message.success('清空成功，即将刷新');
  } finally {
    hide();
  }
};

const handleUnlock = async (userName) => {
  const hide = message.loading('正在解锁');
  try {
    await unlockLogininfor(userName);
    hide();
    message.success('解锁成功，即将刷新');
  } finally {
    hide();
  }
};

const LogininforTableList = () => {
  const formTableRef = useRef();

  const actionRef = useRef();
  const [selectedRows, setSelectedRows] = useState([]);
  const [statusOptions, setStatusOptions] = useState([]);

  const access = useAccess();

  useEffect(() => {
    getDictValueEnum('sys_common_status', true).then((data) => {
      setStatusOptions(data);
    });
  }, []);

  const columns = [
    {
      title: '用户账号',
      dataIndex: 'userName',
      width: 120,
    },
    {
      title: '登录IP地址',
      dataIndex: 'ipaddr',
      width: 120,
    },
    {
      title: '登录状态',
      dataIndex: 'status',
      width: 120,
      valueType: 'select',
      valueEnum: statusOptions,
      render: (_, record) => {
        return <DictTag enums={statusOptions} value={record.status} />;
      },
    },
    {
      title: '提示消息',
      dataIndex: 'msg',
      width: 120,

      hideInSearch: true,
    },
    {
      title: '访问时间',
      dataIndex: 'accessTime',
      width: 120,
      valueType: 'dateTime',
    },
  ];

  return (
    <>
      <ProTable
        actionRef={actionRef}
        formRef={formTableRef}
        scroll={{ x: '100%' }}
        rowKey="infoId"
        key="logininforList"
        search={{
          labelWidth: 'auto',
          defaultCollapsed: false,
        }}
        toolBarRender={() => [
          <Button
            key="remove"
            danger
            hidden={selectedRows?.length === 0 || !access.hasPerms('monitor:logininfor:remove')}
            onClick={async () => {
              Modal.confirm({
                title: '是否确认删除所选数据项?',
                icon: <ExclamationCircleOutlined />,
                content: '请谨慎操作',
                async onOk() {
                  await handleRemove(selectedRows);
                  setSelectedRows([]);
                  actionRef.current?.reloadAndRest?.();
                },
                onCancel() {},
              });
            }}
          >
            <DeleteOutlined />
            删除
          </Button>,
          <Button
            type="primary"
            key="clean"
            danger
            hidden={selectedRows?.length === 0 || !access.hasPerms('monitor:logininfor:remove')}
            onClick={async () => {
              Modal.confirm({
                title: '是否确认清空所有数据项?',
                icon: <ExclamationCircleOutlined />,
                content: '请谨慎操作',
                async onOk() {
                  await handleClean();
                  setSelectedRows([]);
                  actionRef.current?.reloadAndRest?.();
                },
                onCancel() {},
              });
            }}
          >
            <DeleteOutlined />
            清空
          </Button>,
          <Button
            type="primary"
            key="unlock"
            hidden={selectedRows?.length === 0 || !access.hasPerms('monitor:logininfor:unlock')}
            onClick={async () => {
              Modal.confirm({
                title: '是否确认解锁该用户的数据项?',
                icon: <ExclamationCircleOutlined />,
                content: '请谨慎操作',
                async onOk() {
                  await handleUnlock(selectedRows[0].userName);
                  setSelectedRows([]);
                  actionRef.current?.reloadAndRest?.();
                },
                onCancel() {},
              });
            }}
          >
            <UnlockOutlined />
            解锁
          </Button>,
        ]}
        request={(params) =>
          getLogininforList({ ...params }).then((res) => {
            const result = {
              data: res.rows,
              total: res.total,
              success: true,
            };
            return result;
          })
        }
        columns={columns}
      />
    </>
  );
};

export default LogininforTableList;
