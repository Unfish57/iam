import React from 'react';
import { Descriptions, Modal } from 'antd';

import { getValueEnumLabel } from '@/utils/options';

const OperlogDetailForm = (props) => {
  const { values, businessTypeOptions, operatorTypeOptions, statusOptions } = props;

  const handleCancel = () => {
    props.onCancel();
  };

  return (
    <Modal
      width={640}
      title={'操作日志记录'}
      open={props.open}
      destroyOnHidden
      onCancel={handleCancel}
      footer={null}
    >
      <Descriptions column={24}>
        <Descriptions.Item span={12} label={'操作模块'}>
          {`${values.title}/${getValueEnumLabel(businessTypeOptions, values.businessType)}`}
        </Descriptions.Item>
        <Descriptions.Item span={12} label={'请求方式'}>
          {values.requestMethod}
        </Descriptions.Item>
        <Descriptions.Item span={12} label={'操作人员'}>
          {`${values.operName}/${values.operIp}`}
        </Descriptions.Item>
        <Descriptions.Item span={12} label={'操作类别'}>
          {getValueEnumLabel(operatorTypeOptions, values.operatorType)}
        </Descriptions.Item>
        <Descriptions.Item span={24} label={'方法名称'}>
          {values.method}
        </Descriptions.Item>
        <Descriptions.Item span={24} label={'请求URL'}>
          {values.operUrl}
        </Descriptions.Item>
        <Descriptions.Item span={24} label={'请求参数'}>
          {values.operParam}
        </Descriptions.Item>
        <Descriptions.Item span={24} label={'返回参数'}>
          {values.jsonResult}
        </Descriptions.Item>
        <Descriptions.Item span={24} label={'错误消息'}>
          {values.errorMsg}
        </Descriptions.Item>
        <Descriptions.Item span={12} label={'操作状态'}>
          {getValueEnumLabel(statusOptions, values.status)}
        </Descriptions.Item>
        <Descriptions.Item span={12} label={'操作时间'}>
          {values.operTime?.toString()}
        </Descriptions.Item>
      </Descriptions>
    </Modal>
  );
};

export default OperlogDetailForm;
