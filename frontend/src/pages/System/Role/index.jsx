import React, { useState, useRef, useEffect } from 'react';
import { useAccess, history } from '@umijs/max';
import { Button, message, Modal, Dropdown, Space, Switch } from 'antd';
import { ProTable } from '@ant-design/pro-components';

import { PlusOutlined, EditOutlined, DeleteOutlined, DownOutlined } from '@ant-design/icons';
import {
  getRoleList,
  getRoleDepartments,
  removeRole,
  addRole,
  updateRole,
  getRoleMenuList,
  changeRoleStatus,
} from '@/services/system/role';
import UpdateForm from './Form';
import DataScope, { scopeLabel } from './DataScope';
import { getDictValueEnum } from '@/services/system/dict';
import { formatTreeData } from '@/utils/tree';
import { getMenuTree } from '@/services/system/menu';

const { confirm } = Modal;

const handleAdd = async (fields) => {
  const hide = message.loading('正在添加');
  try {
    await addRole({ ...fields });
    hide();
    message.success('添加成功');
  } finally {
    hide();
  }
};

const handleUpdate = async (fields) => {
  const hide = message.loading('正在更新');
  try {
    await updateRole(fields);
    hide();
    message.success('更新成功');
  } finally {
    hide();
  }
};

const handleRemoveOne = async (selectedRow) => {
  const hide = message.loading('正在删除');
  if (!selectedRow) return true;
  try {
    const params = [selectedRow.roleId];
    await removeRole(params.join(','));
    hide();
    message.success('删除成功');
  } finally {
    hide();
  }
};

const RoleTableList = () => {
  const [messageApi, contextHolder] = message.useMessage();
  const formTableRef = useRef();

  const [modalVisible, setModalVisible] = useState(false);

  const actionRef = useRef();
  const [currentRow, setCurrentRow] = useState();
  const [scope, setScope] = useState();

  const [menuTree, setMenuTree] = useState([]);
  const [menuIds, setMenuIds] = useState([]);
  const [statusOptions, setStatusOptions] = useState([]);

  const access = useAccess();

  useEffect(() => {
    getDictValueEnum('sys_normal_disable').then((data) => {
      setStatusOptions(data);
    });
  }, []);

  const showChangeStatusConfirm = (record) => {
    let text = record.status === '1' ? '启用' : '停用';
    const newStatus = record.status === '0' ? '1' : '0';
    confirm({
      title: `确认要${text}${record.roleName}角色吗？`,
      onOk() {
        changeRoleStatus(record.roleId, newStatus).then((resp) => {
          if (resp.code === 200) {
            messageApi.open({
              type: 'success',
              content: '更新成功！',
            });
            actionRef.current?.reload();
          } else {
            messageApi.open({
              type: 'error',
              content: '更新失败！',
            });
          }
        });
      },
    });
  };

  const columns = [
    {
      title: '角色编号',
      dataIndex: 'roleId',
      width: 90,
    },
    {
      title: '角色名称',
      dataIndex: 'roleName',
      width: 118,
    },
    {
      title: '所属应用',
      dataIndex: 'appCode',
      width: 95,
      renderText: (code) => (code === 'iam' ? '管理端' : code),
    },
    {
      title: '角色标识',
      dataIndex: 'roleKey',
      width: 175,

      hideInSearch: true,
    },
    {
      title: '数据范围',
      dataIndex: 'dataScope',
      hideInSearch: true,
      width: 116,
      render: (_, record) => scopeLabel(record),
    },
    {
      title: '显示顺序',
      dataIndex: 'roleSort',
      width: 86,

      hideInSearch: true,
    },
    {
      title: '角色状态',
      dataIndex: 'status',
      width: 100,
      valueType: 'select',
      valueEnum: statusOptions,
      render: (_, record) => {
        return (
          <Switch
            checked={record.status === '0'}
            checkedChildren="正常"
            unCheckedChildren="停用"
            disabled={record.roleId === 1 || !access.hasPerms('system:role:edit')}
            onClick={() => showChangeStatusConfirm(record)}
          />
        );
      },
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      width: 186,
      valueType: 'dateRange',
      render: (_, record) => {
        return <span>{record.createTime ?? '—'} </span>;
      },
      search: {
        transform: (value) => {
          return {
            'params[beginTime]': value[0],
            'params[endTime]': value[1],
          };
        },
      },
    },
    {
      title: '操作',
      dataIndex: 'option',
      width: 224,

      valueType: 'option',
      fixed: 'right',
      render: (_, record) =>
        record.roleId === 1
          ? '内置角色'
          : [
              <Button
                type="link"
                size="small"
                key="edit"
                icon=<EditOutlined />
                hidden={!access.hasPerms('system:role:edit')}
                onClick={() => {
                  getRoleMenuList(record.roleId).then((res) => {
                    if (res.code === 200) {
                      const treeData = formatTreeData(res.menus);
                      setMenuTree(treeData);
                      setModalVisible(true);
                      setCurrentRow({ ...record, menuIds: res.checkedKeys });
                    } else {
                      message.warning(res.msg);
                    }
                  });
                }}
              >
                编辑
              </Button>,
              <Button
                type="link"
                size="small"
                danger
                key="batchRemove"
                icon=<DeleteOutlined />
                hidden={!access.hasPerms('system:role:remove')}
                onClick={async () => {
                  Modal.confirm({
                    title: '删除',
                    content: '确定删除该项吗？',

                    onOk: async () => {
                      await handleRemoveOne(record);
                      actionRef.current?.reload();
                    },
                  });
                }}
              >
                删除
              </Button>,
              <Dropdown
                key="more"
                menu={{
                  items: [
                    ...(record.appCode === 'iam' &&
                    access.hasPerms('system:role:edit') &&
                    access.hasPerms('system:role:query')
                      ? [{ label: '数据范围', key: 'dataScope' }]
                      : []),
                    {
                      label: '分配用户',
                      key: 'authUser',
                      disabled: !access.hasPerms('system:role:edit'),
                    },
                  ],
                  onClick: async ({ key }) => {
                    if (key === 'dataScope') {
                      const { depts, checkedKeys } = await getRoleDepartments(record.roleId);
                      setScope({ record, depts, checkedKeys });
                    }
                    if (key === 'authUser') {
                      history.push(`/system/role-auth/user/${record.roleId}`);
                    }
                  },
                }}
              >
                <a onClick={(e) => e.preventDefault()}>
                  <Space>
                    <DownOutlined />
                    更多
                  </Space>
                </a>
              </Dropdown>,
            ],
    },
  ];

  return (
    <>
      {contextHolder}

      <ProTable
        actionRef={actionRef}
        formRef={formTableRef}
        scroll={{ x: 1190 }}
        rowKey="roleId"
        key="roleList"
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
              getMenuTree().then((res) => {
                if (res.code === 200) {
                  const treeData = formatTreeData(res.data);
                  setMenuTree(treeData);
                  setMenuIds([]);
                  setModalVisible(true);
                  setCurrentRow(undefined);
                } else {
                  message.warning(res.msg);
                }
              });
            }}
          >
            <PlusOutlined /> 新建
          </Button>,
        ]}
        request={(params) =>
          getRoleList({ ...params }).then((res) => {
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
      {scope && (
        <DataScope
          {...scope}
          onClose={() => setScope(undefined)}
          onSaved={() => {
            setScope(undefined);
            actionRef.current?.reload();
          }}
        />
      )}
      <UpdateForm
        onSubmit={async (values) => {
          if (values.roleId !== undefined) {
            await handleUpdate({ ...values });
          } else {
            await handleAdd({ ...values });
          }
          setModalVisible(false);
          setCurrentRow(undefined);
          if (actionRef.current) {
            actionRef.current.reload();
          }
        }}
        onCancel={() => {
          setModalVisible(false);
          setCurrentRow(undefined);
        }}
        open={modalVisible}
        values={currentRow || {}}
        menuTree={[...menuTree]}
        menuCheckedKeys={menuIds || []}
        statusOptions={statusOptions}
      />
    </>
  );
};

export default RoleTableList;
