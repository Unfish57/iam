import React, { useState, useRef, useEffect } from 'react';
import { useAccess, history, useParams } from '@umijs/max';
import { Button, message, Modal } from 'antd';
import { ProTable } from '@ant-design/pro-components';

import { PlusOutlined, DeleteOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import {
  getDictDataList,
  removeDictData,
  addDictData,
  updateDictData,
} from '@/services/system/dictdata';
import UpdateForm from './Form';
import { getDictValueEnum, getDictType, getDictTypeOptionSelect } from '@/services/system/dict';
import DictTag from '@/components/DictTag';

const handleAdd = async (fields) => {
  const hide = message.loading('正在添加');
  try {
    await addDictData({ ...fields });
    hide();
    message.success('添加成功');
  } finally {
    hide();
  }
};

const handleUpdate = async (fields) => {
  const hide = message.loading('正在更新');
  try {
    await updateDictData(fields);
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
    await removeDictData(selectedRows.map((row) => row.dictCode).join(','));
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
    const params = [selectedRow.dictCode];
    await removeDictData(params.join(','));
    hide();
    message.success('删除成功');
  } finally {
    hide();
  }
};

const DictDataTableList = () => {
  const formTableRef = useRef();

  const [dictId, setDictId] = useState('');
  const [dictType, setDictType] = useState('');

  const [modalVisible, setModalVisible] = useState(false);

  const actionRef = useRef();
  const [currentRow, setCurrentRow] = useState();
  const [selectedRows, setSelectedRows] = useState([]);

  const [dictTypeOptions, setDictTypeOptions] = useState([]);
  const [statusOptions, setStatusOptions] = useState([]);

  const access = useAccess();

  const params = useParams();
  if (params.id === undefined) {
    history.push('/system/dict');
  }
  const id = params.id || '0';

  useEffect(() => {
    if (dictId !== id) {
      setDictId(id);
      getDictTypeOptionSelect().then((res) => {
        if (res.code === 200) {
          const opts = {};
          res.data.forEach((item) => {
            opts[item.dictType] = item.dictName;
          });
          setDictTypeOptions(opts);
        }
      });
      getDictValueEnum('sys_normal_disable').then((data) => {
        setStatusOptions(data);
      });
      getDictType(id).then((res) => {
        if (res.code === 200) {
          setDictType(res.data.dictType);
          formTableRef.current?.setFieldsValue({
            dictType: res.data.dictType,
          });
          actionRef.current?.reloadAndRest?.();
        } else {
          message.error(res.msg);
        }
      });
    }
  }, [dictId, dictType, params]);

  const columns = [
    {
      title: '字典编码',
      dataIndex: 'dictCode',
      width: 120,

      hideInSearch: true,
    },
    {
      title: '字典标签',
      dataIndex: 'dictLabel',
      width: 120,
    },
    {
      title: '字典类型',
      dataIndex: 'dictType',
      width: 120,
      valueType: 'select',
      hideInTable: true,
      valueEnum: dictTypeOptions,
      search: {
        transform: (value) => {
          setDictType(value);
          return value;
        },
      },
    },
    {
      title: '字典键值',
      dataIndex: 'dictValue',
      width: 120,
    },
    {
      title: '字典排序',
      dataIndex: 'dictSort',
      width: 120,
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
      width: '120px',
      valueType: 'option',
      fixed: 'right',
      render: (_, record) => [
        <Button
          type="link"
          size="small"
          key="edit"
          hidden={!access.hasPerms('system:data:edit')}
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
          hidden={!access.hasPerms('system:data:remove')}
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
        rowKey="dictCode"
        key="dataList"
        search={{
          labelWidth: 'auto',
          defaultCollapsed: false,
        }}
        toolBarRender={() => [
          <Button
            type="primary"
            key="add"
            hidden={!access.hasPerms('system:data:add')}
            onClick={async () => {
              setCurrentRow({ dictType: dictType, isDefault: 'N', status: '0' });
              setModalVisible(true);
            }}
          >
            <PlusOutlined /> 新建
          </Button>,
          <Button
            type="primary"
            key="remove"
            hidden={selectedRows?.length === 0 || !access.hasPerms('system:data:remove')}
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
          getDictDataList({ ...params, dictType }).then((res) => {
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
          if (values.dictCode !== undefined) {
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

export default DictDataTableList;
