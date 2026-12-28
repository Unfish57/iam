import React, { useState, useRef, useEffect } from 'react';
import { useAccess, history } from '@umijs/max';
import { Button, message, Modal } from 'antd';
import { ProTable } from '@ant-design/pro-components';

import { PlusOutlined, DeleteOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import {
  getDictTypeList,
  removeDictType,
  addDictType,
  updateDictType,
} from '@/services/system/dict';
import UpdateForm from './Form';
import { getDictValueEnum } from '@/services/system/dict';
import DictTag from '@/components/DictTag';

const handleAdd = async (fields) => {
  const hide = message.loading('正在添加');
  try {
    await addDictType({ ...fields });
    hide();
    message.success('添加成功');
  } finally {
    hide();
  }
};

const handleUpdate = async (fields) => {
  const hide = message.loading('正在更新');
  try {
    await updateDictType(fields);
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
    await removeDictType(selectedRows.map((row) => row.dictId).join(','));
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
    const params = [selectedRow.dictId];
    await removeDictType(params.join(','));
    hide();
    message.success('删除成功');
  } finally {
    hide();
  }
};

const DictTableList = () => {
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
      title: '字典编号',
      dataIndex: 'dictId',
      width: 120,

      hideInSearch: true,
    },
    {
      title: '字典名称',
      dataIndex: 'dictName',
      width: 120,
    },
    {
      title: '字典类型',
      dataIndex: 'dictType',
      width: 120,

      render: (dom, record) => {
        return (
          <a
            onClick={() => {
              history.push(`/system/dict-data/index/${record.dictId}`);
            }}
          >
            {dom}
          </a>
        );
      },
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
      title: '备注',
      dataIndex: 'remark',
      width: 120,
      valueType: 'textarea',
      hideInSearch: true,
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      width: 120,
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
      width: 120,

      valueType: 'option',
      fixed: 'right',
      render: (_, record) => [
        <Button
          type="link"
          size="small"
          key="edit"
          hidden={!access.hasPerms('system:dictType:edit')}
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
          hidden={!access.hasPerms('system:dictType:remove')}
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
        rowKey="dictId"
        key="dictTypeList"
        search={{
          labelWidth: 'auto',
          defaultCollapsed: false,
        }}
        toolBarRender={() => [
          <Button
            type="primary"
            key="add"
            hidden={!access.hasPerms('system:dictType:add')}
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
            hidden={selectedRows?.length === 0 || !access.hasPerms('system:dictType:remove')}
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
          getDictTypeList({ ...params }).then((res) => {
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
          if (values.dictId !== undefined) {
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

export default DictTableList;
