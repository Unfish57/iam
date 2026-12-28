import React, { useState, useRef, useEffect } from 'react';
import { useAccess } from '@umijs/max';
import { Dropdown, Space, Switch, TreeSelect } from 'antd';
import { Button, message, Modal } from 'antd';
import { ProTable } from '@ant-design/pro-components';

import { PlusOutlined, DownOutlined, EditOutlined } from '@ant-design/icons';
import {
  getUserList,
  addUser,
  updateUser,
  getUser,
  changeUserStatus,
  updateAuthRole,
  resetUserPwd,
} from '@/services/system/user';
import UpdateForm from './Form';
import { getDictValueEnum } from '@/services/system/dict';
import { getDeptTree } from '@/services/system/user';
import ResetPwd from './components/ResetPwd';
import { getPostList } from '@/services/system/post';
import { getRoleList } from '@/services/system/role';
import AuthRoleForm from './components/AuthRole';

const { confirm } = Modal;

const handleAdd = async (fields) => {
  const hide = message.loading('正在添加');
  try {
    await addUser({ ...fields });
    hide();
    message.success('添加成功');
    return true;
  } finally {
    hide();
  }
};

const handleUpdate = async (fields) => {
  const hide = message.loading('正在配置');
  try {
    await updateUser(fields);
    hide();
    message.success('配置成功');
    return true;
  } finally {
    hide();
  }
};

const UserTableList = () => {
  const formTableRef = useRef();

  const [modalVisible, setModalVisible] = useState(false);
  const [resetPwdModalVisible, setResetPwdModalVisible] = useState(false);
  const [authRoleModalVisible, setAuthRoleModalVisible] = useState(false);

  const actionRef = useRef();
  const [currentRow, setCurrentRow] = useState();
  const [sexOptions, setSexOptions] = useState([]);
  const [statusOptions, setStatusOptions] = useState([]);

  const [postIds, setPostIds] = useState();
  const [postList, setPostList] = useState();
  const [roleIds, setRoleIds] = useState();
  const [roleList, setRoleList] = useState();
  const [deptTree, setDeptTree] = useState();

  const access = useAccess();

  useEffect(() => {
    getDictValueEnum('sys_user_sex').then((data) => {
      setSexOptions(data);
    });
    getDictValueEnum('sys_normal_disable').then((data) => {
      setStatusOptions(data);
    });
    getDeptTree({}).then((res) => {
      setDeptTree(res);
    });
  }, []);
  const showChangeStatusConfirm = (record) => {
    let text = record.status === '1' ? '启用' : '停用';
    const newStatus = record.status === '0' ? '1' : '0';
    confirm({
      title: `确认要${text}${record.userName}用户吗？`,
      onOk() {
        changeUserStatus(record.userId, newStatus).then((resp) => {
          if (resp.code === 200) {
            message.open({
              type: 'success',
              content: '更新成功！',
            });
            actionRef.current?.reload();
          } else {
            message.open({
              type: 'error',
              content: '更新失败！',
            });
          }
        });
      },
    });
  };

  const fetchUserInfo = async (userId) => {
    const res = await getUser(userId);
    setPostIds(res.postIds);
    setPostList(
      res.posts.map((item) => {
        return {
          value: item.postId,
          label: item.postName,
        };
      }),
    );
    setRoleIds(res.roleIds);
    setRoleList(
      res.roles.map((item) => {
        return {
          value: item.roleId,
          label: item.roleName,
        };
      }),
    );
    return res;
  };

  const columns = [
    {
      title: '用户编号',
      dataIndex: 'userId',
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
      title: '公司',
      dataIndex: 'deptId',
      width: 120,
      hideInTable: true,
      renderFormItem: () => {
        return (
          <TreeSelect
            showSearch
            placeholder="请选择"
            fieldNames={{ label: 'title', value: 'value', children: 'children' }}
            allowClear
            treeDefaultExpandAll
            treeData={deptTree}
          />
        );
      },
    },
    {
      title: '部门',
      width: 120,
      dataIndex: ['dept', 'deptName'],
      search: false,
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
      valueEnum: statusOptions,
      render: (_, record) => {
        return (
          <Switch
            checked={record.status === '0'}
            checkedChildren="正常"
            unCheckedChildren="停用"
            defaultChecked
            onClick={() => showChangeStatusConfirm(record)}
          />
        );
      },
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
          key="edit"
          icon=<EditOutlined />
          hidden={!access.hasPerms('system:user:edit')}
          onClick={async () => {
            const res = await fetchUserInfo(record.userId);
            const treeData = await getDeptTree({});
            setDeptTree(treeData);
            setModalVisible(true);
            setCurrentRow({ ...res.data, postIds: res.postIds, roleIds: res.roleIds });
          }}
        >
          编辑
        </Button>,
        <Dropdown
          key="more"
          menu={{
            items: [
              {
                label: '密码重置',
                key: 'reset',
                disabled: !access.hasPerms('system:user:edit'),
              },
              {
                label: '分配角色',
                key: 'authRole',
                disabled: !access.hasPerms('system:user:edit'),
              },
            ],
            onClick: ({ key }) => {
              if (key === 'reset') {
                setResetPwdModalVisible(true);
                setCurrentRow(record);
              } else if (key === 'authRole') {
                fetchUserInfo(record.userId);
                setAuthRoleModalVisible(true);
                setCurrentRow(record);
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
      <ProTable
        actionRef={actionRef}
        formRef={formTableRef}
        scroll={{ x: '100%' }}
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
            hidden={!access.hasPerms('system:user:add')}
            onClick={async () => {
              const treeData = await getDeptTree({});
              setDeptTree(treeData);
              const postResp = await getPostList();
              if (postResp.code === 200) {
                setPostList(
                  postResp.rows.map((item) => {
                    return {
                      value: item.postId,
                      label: item.postName,
                    };
                  }),
                );
              }

              const roleResp = await getRoleList();
              if (roleResp.code === 200) {
                setRoleList(
                  roleResp.rows.map((item) => {
                    return {
                      value: item.roleId,
                      label: item.roleName,
                    };
                  }),
                );
              }
              setCurrentRow(undefined);
              setModalVisible(true);
            }}
          >
            <PlusOutlined /> 新建
          </Button>,
        ]}
        request={(params) =>
          getUserList({
            pageNum: params.current,
            ...params,
            current: undefined,
          }).then((res) => {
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
      <UpdateForm
        onSubmit={async (values) => {
          if (values.userId !== undefined) {
            await handleUpdate({ ...values });
          } else {
            await handleAdd({ ...values });
          }
          setModalVisible(false);
          setCurrentRow(undefined);
          actionRef.current?.reload();
        }}
        onCancel={() => {
          setModalVisible(false);
          setCurrentRow(undefined);
        }}
        open={modalVisible}
        values={currentRow || {}}
        sexOptions={sexOptions}
        statusOptions={statusOptions}
        posts={postList || []}
        postIds={postIds || []}
        roles={roleList || []}
        roleIds={roleIds || []}
        depts={deptTree || []}
      />
      <ResetPwd
        onSubmit={async (values) => {
          await resetUserPwd(values.userId, values.password);
          setResetPwdModalVisible(false);
          setCurrentRow(undefined);
          message.success('密码重置成功。');
        }}
        onCancel={() => {
          setResetPwdModalVisible(false);
          setCurrentRow(undefined);
        }}
        open={resetPwdModalVisible}
        values={currentRow || {}}
      />
      <AuthRoleForm
        onSubmit={async (values) => {
          await updateAuthRole({ ...values, userId: currentRow.userId });
          setAuthRoleModalVisible(false);
          setCurrentRow(undefined);
          message.success('配置成功。');
        }}
        onCancel={() => {
          setAuthRoleModalVisible(false);
          setCurrentRow(undefined);
        }}
        open={authRoleModalVisible}
        roles={roleList || []}
        roleIds={roleIds || []}
      />
    </>
  );
};

export default UserTableList;
