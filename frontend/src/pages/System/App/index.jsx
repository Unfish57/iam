import React, { useState, useRef } from 'react';
import { useAccess } from '@umijs/max';
import { Button, message, Modal } from 'antd';
import { ProTable } from '@ant-design/pro-components';

import { PlusOutlined } from '@ant-design/icons';
import UpdateForm from './Form';
import { createApp, deleteApp, getAppList, updateApp } from '@/services/system/app';
import { APP_TYPE_MAP, DIGIT_BOOL_MAP, OPEN_STATUS_MAP } from '@/constants';

const ApplicationList = () => {
  const formTableRef = useRef();

  const [modalVisible, setModalVisible] = useState(false);

  const actionRef = useRef();
  const [currentRow, setCurrentRow] = useState();

  const access = useAccess();

  const columns = [
    {
      title: '应用名称',
      dataIndex: 'appName',
      width: 120,
    },
    {
      title: '应用编码',
      dataIndex: 'appCode',
      width: 120,
    },
    {
      title: '应用类型',
      dataIndex: 'appType',
      width: 120,
      valueEnum: APP_TYPE_MAP,
    },
    {
      title: '是否内部应用',
      dataIndex: 'isInternal',
      width: 120,
      valueEnum: DIGIT_BOOL_MAP,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 120,
      valueEnum: OPEN_STATUS_MAP,
    },
    {
      title: '描述',
      dataIndex: 'description',
      width: 120,
      search: false,
    },
    {
      title: '应用ICON',
      dataIndex: 'icon',
      width: 120,
      search: false,
      valueType: 'image',
    },
    {
      title: '跳转地址',
      dataIndex: 'redirectUrl',
      search: false,
      width: 120,
    },
    {
      title: '创建人',
      dataIndex: 'createdBy',
      width: 80,
      search: false,
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 80,
      valueType: 'dateTime',
      search: false,
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      width: 80,
      valueType: 'dateTime',
      search: false,
    },
    {
      title: '操作',
      dataIndex: 'option',
      width: 120,

      valueType: 'option',
      fixed: 'right',
      render: (_, record) => [
        <Button
          type="link"
          size="small"
          key="add"
          hidden={!access.hasPerms('system:app:edit')}
          onClick={() => {
            setModalVisible(true);
            setCurrentRow(record);
          }}
        >
          编辑
        </Button>,
        <Button
          type="link"
          size="small"
          danger
          key="batchRemove"
          hidden={!access.hasPerms('system:app:remove')}
          onClick={async () => {
            Modal.confirm({
              title: '删除',
              content: '确定删除该项吗？',

              onOk: async () => {
                await deleteApp(record.appId);
                actionRef.current?.reload();
              },
            });
          }}
        >
          删除
        </Button>,
      ],
    },
  ];

  return (
    <>
      <ProTable
        actionRef={actionRef}
        formRef={formTableRef}
        rowKey="appId"
        scroll={{ x: '100%' }}
        search={{
          labelWidth: 'auto',
          defaultCollapsed: false,
        }}
        toolBarRender={() => [
          <Button
            type="primary"
            key="add"
            hidden={!access.hasPerms('system:app:add')}
            onClick={async () => {
              setCurrentRow(undefined);
              setModalVisible(true);
            }}
          >
            <PlusOutlined /> 新建
          </Button>,
        ]}
        request={(params) => {
          return getAppList({ ...params }).then((res) => {
            const result = {
              data: res.rows.filter((app) => app.appCode !== 'iam'),
              total: res.total - res.rows.filter((app) => app.appCode === 'iam').length,
              success: true,
            };
            return result;
          });
        }}
        columns={columns}
      />
      <UpdateForm
        onSubmit={async (values) => {
          const hide = message.loading('正在提交');
          try {
            if (values.appId !== undefined) {
              delete values.appCode;
              await updateApp({ ...values });
            } else {
              await createApp({ ...values });
            }
            setModalVisible(false);
            setCurrentRow(undefined);
            actionRef.current?.reload();
          } finally {
            hide();
          }
        }}
        onCancel={() => {
          setModalVisible(false);
          setCurrentRow(undefined);
        }}
        open={modalVisible}
        values={currentRow || {}}
      />
    </>
  );
};

export default ApplicationList;
