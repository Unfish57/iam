import React, { useState, useRef, useEffect } from 'react';
import { useAccess } from '@umijs/max';
import { Button, message, Modal } from 'antd';
import { ProTable } from '@ant-design/pro-components';

import {
  PlusOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import {
  getConfigList,
  removeConfig,
  addConfig,
  updateConfig,
  refreshConfigCache,
} from '@/services/system/config';
import UpdateForm from './Form';
import { getDictValueEnum } from '@/services/system/dict';
import DictTag from '@/components/DictTag';

const handleAdd = async (fields) => {
  const hide = message.loading('正在添加');
  try {
    await addConfig({ ...fields });
    hide();
    message.success('添加成功');
  } finally {
    hide();
  }
};

const handleUpdate = async (fields) => {
  const hide = message.loading('正在更新');
  try {
    await updateConfig(fields);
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
    await removeConfig(selectedRows.map((row) => row.configId).join(','));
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
    const params = [selectedRow.configId];
    await removeConfig(params.join(','));
    hide();
    message.success('删除成功');
  } finally {
    hide();
  }
};

const handleRefreshCache = async () => {
  const hide = message.loading('正在刷新');
  try {
    await refreshConfigCache();
    hide();
    message.success('刷新成功');
    return true;
  } finally {
    hide();
  }
};

const ConfigTableList = () => {
  const formTableRef = useRef();

  const [modalVisible, setModalVisible] = useState(false);

  const actionRef = useRef();
  const [currentRow, setCurrentRow] = useState();
  const [selectedRows, setSelectedRows] = useState([]);

  const [configTypeOptions, setConfigTypeOptions] = useState([]);

  const access = useAccess();

  useEffect(() => {
    getDictValueEnum('sys_yes_no').then((data) => {
      setConfigTypeOptions(data);
    });
  }, []);

  const columns = [
    {
      title: '参数主键',
      dataIndex: 'configId',
      width: 120,

      hideInSearch: true,
    },
    {
      title: '参数名称',
      dataIndex: 'configName',
      width: 120,
    },
    {
      title: '参数键名',
      dataIndex: 'configKey',
      width: 120,
    },
    {
      title: '参数键值',
      dataIndex: 'configValue',
      width: 120,
      valueType: 'textarea',
    },
    {
      title: '系统内置',
      dataIndex: 'configType',
      width: 120,
      valueType: 'select',
      valueEnum: configTypeOptions,
      render: (_, record) => {
        return <DictTag enums={configTypeOptions} value={record.configType} />;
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
          hidden={!access.hasPerms('system:config:edit')}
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
          hidden={!access.hasPerms('system:config:remove')}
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
        rowKey="configId"
        key="configList"
        search={{
          labelWidth: 'auto',
          defaultCollapsed: false,
        }}
        toolBarRender={() => [
          <Button
            type="primary"
            key="add"
            hidden={!access.hasPerms('system:config:add')}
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
            danger
            hidden={selectedRows?.length === 0 || !access.hasPerms('system:config:remove')}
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
            key="refresh"
            danger
            hidden={!access.hasPerms('system:config:remove')}
            onClick={async () => {
              handleRefreshCache();
            }}
          >
            <ReloadOutlined />
            刷新缓存
          </Button>,
        ]}
        request={(params) =>
          getConfigList({ ...params }).then((res) => {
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
          if (values.configId !== undefined) {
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
        configTypeOptions={configTypeOptions}
      />
    </>
  );
};

export default ConfigTableList;
