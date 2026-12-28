import React, { useEffect, useRef, useState } from 'react';
import { Modal } from 'antd';

import { ProTable } from '@ant-design/pro-components';

import { getDictValueEnum } from '@/services/system/dict';
import DictTag from '@/components/DictTag';

const UserSelectorModal = (props) => {
  const actionRef = useRef();
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [statusOptions, setStatusOptions] = useState([]);

  useEffect(() => {
    getDictValueEnum('sys_normal_disable').then((data) => {
      setStatusOptions(data);
    });
  }, [props]);

  const handleOk = () => {
    props.onSubmit(selectedRowKeys);
  };
  const handleCancel = () => {
    props.onCancel();
  };

  const columns = [
    {
      title: '用户编号',
      dataIndex: 'userId',
      width: 120,

      hideInSearch: true,
    },
    {
      title: '用户账号',
      dataIndex: 'userName',
      width: 120,
    },
    {
      title: '用户昵称',
      dataIndex: 'nickName',
      width: 120,

      hideInSearch: true,
    },
    {
      title: '手机号码',
      dataIndex: 'phonenumber',
      width: 120,
    },
    {
      title: '帐号状态',
      dataIndex: 'status',
      width: 120,
      valueType: 'select',
      hideInSearch: true,
      valueEnum: statusOptions,
      render: (_, record) => {
        return <DictTag enums={statusOptions} value={record.status} />;
      },
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      width: 120,
      valueType: 'dateRange',
      hideInSearch: true,
      render: (_, record) => {
        return <span>{record.createTime ?? '—'} </span>;
      },
    },
  ];

  return (
    <Modal
      width={800}
      title={'选择用户'}
      open={props.open}
      destroyOnHidden
      onOk={handleOk}
      onCancel={handleCancel}
    >
      <ProTable
        actionRef={actionRef}
        rowKey="userId"
        key="userList"
        search={{
          labelWidth: 'auto',
          defaultCollapsed: false,
        }}
        toolbar={false}
        options={false}
        params={props.params}
        request={props.request}
        columns={columns}
        rowSelection={{
          onChange: (selectedRowKeys) => {
            setSelectedRowKeys(selectedRowKeys);
          },
        }}
      />
    </Modal>
  );
};

export default UserSelectorModal;
