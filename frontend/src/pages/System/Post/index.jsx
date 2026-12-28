import React, { useState, useRef, useEffect } from 'react';
import { useAccess } from '@umijs/max';
import { Button, message, Modal } from 'antd';
import { ProTable } from '@ant-design/pro-components';

import { PlusOutlined, DeleteOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { getPostList, removePost, addPost, updatePost } from '@/services/system/post';
import UpdateForm from './Form';
import { getDictValueEnum } from '@/services/system/dict';
import DictTag from '@/components/DictTag';

const handleAdd = async (fields) => {
  const hide = message.loading('正在添加');
  try {
    await addPost({ ...fields });
    hide();
    message.success('添加成功');
  } finally {
    hide();
  }
};

const handleUpdate = async (fields) => {
  const hide = message.loading('正在更新');
  try {
    await updatePost(fields);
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
    await removePost(selectedRows.map((row) => row.postId).join(','));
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
    const params = [selectedRow.postId];
    await removePost(params.join(','));
    hide();
    message.success('删除成功');
  } finally {
    hide();
  }
};

const PostTableList = () => {
  const formTableRef = useRef();

  const [modalVisible, setModalVisible] = useState(false);

  const actionRef = useRef();
  const [currentRow, setCurrentRow] = useState();
  const [selectedRows, setSelectedRows] = useState([]);

  const [statusOptions, setStatusOptions] = useState([]);

  const access = useAccess();

  useEffect(() => {
    getDictValueEnum('sys_normal_disable').then((data) => {
      setStatusOptions(data);
    });
  }, []);

  const columns = [
    {
      title: '岗位编号',
      dataIndex: 'postId',
      width: 120,

      search: false,
    },
    {
      title: '岗位编码',
      dataIndex: 'postCode',
      width: 120,
    },
    {
      title: '岗位名称',
      dataIndex: 'postName',
      width: 120,
    },
    {
      title: '显示顺序',
      dataIndex: 'postSort',
      width: 120,

      hideInSearch: true,
    },
    {
      title: '状态',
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
          hidden={!access.hasPerms('system:post:edit')}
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
          hidden={!access.hasPerms('system:post:remove')}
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
        rowKey="postId"
        search={{
          labelWidth: 'auto',
          defaultCollapsed: false,
        }}
        toolBarRender={() => [
          <Button
            type="primary"
            key="add"
            hidden={!access.hasPerms('system:post:add')}
            onClick={async () => {
              setCurrentRow(undefined);
              setModalVisible(true);
            }}
          >
            <PlusOutlined /> 新建
          </Button>,
          <Button
            type="primary"
            key="remove"
            hidden={selectedRows?.length === 0 || !access.hasPerms('system:post:remove')}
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
          getPostList({ ...params }).then((res) => {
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
          if (values.postId !== undefined) {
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
        statusOptions={statusOptions}
      />
    </>
  );
};

export default PostTableList;
