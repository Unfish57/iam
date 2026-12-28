import React, { useState, useRef, useEffect } from 'react';
import { useAccess } from '@umijs/max';
import { Button, message, Modal } from 'antd';
import { ProTable } from '@ant-design/pro-components';

import { PlusOutlined, DeleteOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import {
  getDeptList,
  removeDept,
  addDept,
  updateDept,
  getDeptListExcludeChild,
} from '@/services/system/dept';
import UpdateForm from './Form';
import { getDictValueEnum } from '@/services/system/dict';
import { buildTreeData } from '@/utils/tree';
import DictTag from '@/components/DictTag';

const handleAdd = async (fields) => {
  const hide = message.loading('正在添加');
  try {
    await addDept({ ...fields });
    hide();
    message.success('添加成功');
  } finally {
    hide();
  }
};

const handleUpdate = async (fields) => {
  const hide = message.loading('正在更新');
  try {
    await updateDept(fields);
    hide();
    message.success('更新成功');
  } finally {
    hide();
  }
};

const handleRemove = async (selectedRows) => {
  const hide = message.loading('正在删除');
  if (!selectedRows) return true;
  try {
    await removeDept(selectedRows.map((row) => row.deptId).join(','));
    hide();
    message.success('删除成功');
  } finally {
    hide();
  }
};

const handleRemoveOne = async (selectedRow) => {
  const hide = message.loading('正在删除');
  if (!selectedRow) return true;
  try {
    const params = [selectedRow.deptId];
    await removeDept(params.join(','));
    hide();
    message.success('删除成功');
  } finally {
    hide();
  }
};

const DeptTableList = () => {
  const formTableRef = useRef();

  const [modalVisible, setModalVisible] = useState(false);

  const actionRef = useRef();
  const [currentRow, setCurrentRow] = useState();
  const [selectedRows, setSelectedRows] = useState([]);

  const [deptTree, setDeptTree] = useState([]);
  const [statusOptions, setStatusOptions] = useState([]);

  const access = useAccess();

  useEffect(() => {
    getDictValueEnum('sys_normal_disable').then((data) => {
      setStatusOptions(data);
    });
  }, []);

  const columns = [
    {
      title: '部门名称',
      dataIndex: 'deptName',
      width: 120,
    },
    {
      title: '显示顺序',
      dataIndex: 'orderNum',
      width: 120,

      search: false,
    },
    {
      title: '部门状态',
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
      width: 120,

      valueType: 'option',
      fixed: 'right',
      render: (_, record) => [
        <Button
          type="link"
          size="small"
          key="edit"
          hidden={!access.hasPerms('system:dept:edit')}
          onClick={() => {
            getDeptListExcludeChild(record.deptId).then((res) => {
              if (res.code === 200) {
                let depts = buildTreeData(res.data, 'deptId', 'deptName', '', '', '');
                if (depts.length === 0) {
                  depts = [{ id: 0, title: '无上级', children: undefined, key: 0, value: 0 }];
                }
                setDeptTree(depts);
                setModalVisible(true);
                setCurrentRow(record);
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
          hidden={!access.hasPerms('system:dept:remove')}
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
      ],
    },
  ];

  return (
    <>
      <ProTable
        actionRef={actionRef}
        formRef={formTableRef}
        scroll={{ x: '100%' }}
        rowKey="deptId"
        key="deptList"
        search={{
          labelWidth: 'auto',
          defaultCollapsed: false,
        }}
        toolBarRender={() => [
          <Button
            type="primary"
            key="add"
            hidden={!access.hasPerms('system:dept:add')}
            onClick={async () => {
              getDeptList().then((res) => {
                if (res.code === 200) {
                  setDeptTree(buildTreeData(res.data, 'deptId', 'deptName', '', '', ''));
                  setCurrentRow(undefined);
                  setModalVisible(true);
                } else {
                  message.warning(res.msg);
                }
              });
            }}
          >
            <PlusOutlined /> 新建
          </Button>,
          <Button
            type="primary"
            key="remove"
            hidden={selectedRows?.length === 0 || !access.hasPerms('system:dept:remove')}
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
        ]}
        request={(params) =>
          getDeptList({ ...params }).then((res) => {
            const result = {
              data: buildTreeData(res.data, 'deptId', '', '', '', ''),
              total: res.data.length,
              success: true,
            };
            return result;
          })
        }
        columns={columns}
      />
      <UpdateForm
        onSubmit={async (values) => {
          if (values.deptId !== undefined) {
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
        deptTree={deptTree}
        statusOptions={statusOptions}
      />
    </>
  );
};

export default DeptTableList;
