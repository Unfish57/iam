import React, { useState, useRef, useEffect } from 'react';
import { useAccess, history, useParams } from '@umijs/max';
import { Button, Modal, message } from 'antd';
import { ProTable } from '@ant-design/pro-components';

import {
  PlusOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  RollbackOutlined,
} from '@ant-design/icons';
import {
  authUserSelectAll,
  authUserCancel,
  authUserCancelAll,
  allocatedUserList,
  unallocatedUserList,
} from '@/services/system/role';
import { getDictValueEnum } from '@/services/system/dict';
import DictTag from '@/components/DictTag';
import UserSelectorModal from './components/UserSelectorModal';
import { HttpResult } from '@/enums/httpEnum';

const cancelAuthUserAll = async (roleId, selectedRows) => {
  const hide = message.loading('正在取消授权');
  if (!selectedRows) return true;
  try {
    const userIds = selectedRows.map((row) => row.userId).join(',');
    await authUserCancelAll({ roleId, userIds });
    hide();
    message.success('取消授权成功，即将刷新');
  } catch (error) {
    hide();
    message.error('取消授权失败，请重试');
  }
};

const cancelAuthUser = async (roleId, userId) => {
  const hide = message.loading('正在取消授权');
  try {
    await authUserCancel({ userId, roleId });
    hide();
    message.success('取消授权成功，即将刷新');
  } finally {
    hide();
  }
};

const AuthUserTableList = () => {
  const [modalVisible, setModalVisible] = useState(false);

  const actionRef = useRef();
  const [selectedRows, setSelectedRows] = useState([]);
  const [statusOptions, setStatusOptions] = useState([]);

  const access = useAccess();

  const params = useParams();
  if (params.id === undefined) {
    history.back();
  }
  const roleId = params.id || '0';

  useEffect(() => {
    getDictValueEnum('sys_normal_disable').then((data) => {
      setStatusOptions(data);
    });
  }, []);

  const columns = [
    {
      title: '用户编号',
      dataIndex: 'deptId',
      width: 120,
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
    },
    {
      title: '手机号码',
      dataIndex: 'phonenumber',
      width: 120,
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      width: 120,
      valueType: 'dateRange',
      render: (_, record) => {
        return <span>{record.createTime ?? '—'} </span>;
      },
      hideInSearch: true,
    },
    {
      title: '帐号状态',
      dataIndex: 'status',
      width: 120,
      valueType: 'select',
      valueEnum: statusOptions,
      render: (_, record) => {
        return <DictTag enums={statusOptions} value={record.status} />;
      },
    },
    {
      title: '操作',
      dataIndex: 'option',
      width: '60px',
      valueType: 'option',
      fixed: 'right',
      render: (_, record) => [
        <Button
          type="link"
          size="small"
          danger
          icon={<DeleteOutlined />}
          key="remove"
          hidden={!access.hasPerms('system:role:remove')}
          onClick={async () => {
            Modal.confirm({
              title: '删除',
              content: '确认要取消该用户' + record.userName + '"角色授权吗？',

              onOk: async () => {
                await cancelAuthUser(roleId, record.userId);
                actionRef.current?.reload();
              },
            });
          }}
        >
          取消授权
        </Button>,
      ],
    },
  ];

  return (
    <>
      <ProTable
        actionRef={actionRef}
        rowKey="userId"
        key="userList"
        search={{
          labelWidth: 'auto',
          defaultCollapsed: false,
        }}
        toolBarRender={() => [
          <Button
            type="primary"
            key="add"
            hidden={!access.hasPerms('system:role:add')}
            onClick={async () => {
              setModalVisible(true);
            }}
          >
            <PlusOutlined />
            添加用户
          </Button>,
          <Button
            type="primary"
            key="remove"
            hidden={selectedRows?.length === 0 || !access.hasPerms('system:role:remove')}
            onClick={async () => {
              Modal.confirm({
                title: '是否确认删除所选数据项?',
                icon: <ExclamationCircleOutlined />,
                content: '请谨慎操作',
                async onOk() {
                  await cancelAuthUserAll(roleId, selectedRows);
                  setSelectedRows([]);
                  actionRef.current?.reloadAndRest?.();
                },
                onCancel() {},
              });
            }}
          >
            <DeleteOutlined />
            批量取消授权
          </Button>,
          <Button
            type="primary"
            key="back"
            onClick={async () => {
              history.back();
            }}
          >
            <RollbackOutlined />
            返回
          </Button>,
        ]}
        request={(params) =>
          allocatedUserList({ ...params, roleId }).then((res) => {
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
      <UserSelectorModal
        open={modalVisible}
        onSubmit={(values) => {
          const userIds = values.join(',');
          if (userIds === '') {
            message.warning('请选择要分配的用户');
            return;
          }
          authUserSelectAll({ roleId: roleId, userIds: userIds }).then((resp) => {
            if (resp.code === HttpResult.SUCCESS) {
              message.success('更新成功！');
              if (actionRef.current) {
                actionRef.current.reload();
              }
            } else {
              message.warning(resp.msg);
            }
          });
          setModalVisible(false);
        }}
        onCancel={() => {
          setModalVisible(false);
        }}
        params={{ roleId }}
        request={(params) =>
          unallocatedUserList({ ...params }).then((res) => {
            const result = {
              data: res.rows,
              total: res.rows.length,
              success: true,
            };
            return result;
          })
        }
      />
    </>
  );
};

export default AuthUserTableList;
