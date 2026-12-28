import React, { useState, useRef, useEffect } from 'react';

import { Button, Tag } from 'antd';
import { ProTable } from '@ant-design/pro-components';

import { getOperlogList } from '@/services/monitor/operlog';
import { getDictValueEnum } from '@/services/system/dict';
import DictTag from '@/components/DictTag';
import OperlogDetailForm from './detail';

const OperlogTableList = () => {
  const formTableRef = useRef();

  const actionRef = useRef();

  const [businessTypeOptions, setBusinessTypeOptions] = useState([]);
  const [operatorTypeOptions, setOperatorTypeOptions] = useState([]);
  const [statusOptions, setStatusOptions] = useState([]);
  const [operlogDetailVisible, setOperlogDetailVisible] = useState(false);
  const [currentRow, setCurrentRow] = useState(undefined);

  useEffect(() => {
    getDictValueEnum('sys_oper_type', true).then((data) => {
      setBusinessTypeOptions(data);
      setOperatorTypeOptions({
        0: { text: '其他' },
        1: { text: '后台用户' },
        2: { text: '手机端用户' },
      });
    });
    getDictValueEnum('sys_common_status', true).then((data) => {
      setStatusOptions(data);
    });
  }, []);

  const columns = [
    {
      title: '日志主键',
      dataIndex: 'operId',
      width: 120,

      hideInSearch: true,
    },
    {
      title: '所属应用',
      dataIndex: 'appCode',
      width: 120,
      render: (_, record) => {
        return <Tag>{record.appName}</Tag>;
      },
    },
    {
      title: '操作模块',
      dataIndex: 'title',
      width: 120,
    },
    {
      title: '请求方式',
      dataIndex: 'requestMethod',
      width: 120,
    },
    {
      title: '操作类别',
      dataIndex: 'operatorType',
      width: 120,
      valueType: 'select',
      valueEnum: operatorTypeOptions,
      render: (_, record) => {
        return <DictTag enums={operatorTypeOptions} value={record.operatorType} />;
      },
    },
    {
      title: '操作人员',
      dataIndex: 'operName',
      width: 120,
    },
    {
      title: '主机地址',
      dataIndex: 'operIp',
      width: 120,
    },
    {
      title: '操作状态',
      dataIndex: 'status',
      width: 120,
      valueType: 'select',
      valueEnum: statusOptions,
      render: (_, record) => {
        return <DictTag key="status" enums={statusOptions} value={record.status} />;
      },
    },
    {
      title: '操作时间',
      dataIndex: 'operTime',
      width: 120,
      valueType: 'dateTime',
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
          onClick={() => {
            setCurrentRow(record);
            setOperlogDetailVisible(true);
          }}
        >
          查看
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
        rowKey="operId"
        key="operlogList"
        search={{
          labelWidth: 'auto',
          defaultCollapsed: false,
        }}
        request={(params) =>
          getOperlogList({ ...params }).then((res) => {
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
      <OperlogDetailForm
        onCancel={() => {
          setOperlogDetailVisible(false);
        }}
        open={operlogDetailVisible}
        values={currentRow || {}}
        businessTypeOptions={businessTypeOptions}
        operatorTypeOptions={operatorTypeOptions}
        statusOptions={statusOptions}
      />
    </>
  );
};

export default OperlogTableList;
