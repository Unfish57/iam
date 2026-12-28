import React, { useEffect } from 'react';
import {
  ProForm,
  ProFormDigit,
  ProFormText,
  ProFormTextArea,
  ProFormRadio,
} from '@ant-design/pro-components';
import { Form, Modal } from 'antd';

const ConfigForm = (props) => {
  const [form] = Form.useForm();

  const { configTypeOptions } = props;

  useEffect(() => {
    form.resetFields();
    if (props.values.configId !== undefined) {
      form.setFieldsValue(props.values);
    }
  }, [form, props]);

  const handleOk = () => {
    form.submit();
  };
  const handleCancel = () => {
    props.onCancel();
  };
  const handleFinish = async (values) => {
    props.onSubmit(values);
  };

  return (
    <Modal
      width={640}
      title={'编辑参数配置'}
      open={props.open}
      forceRender
      destroyOnHidden
      onOk={handleOk}
      onCancel={handleCancel}
    >
      <ProForm
        form={form}
        grid={true}
        submitter={false}
        labelCol={{ span: 6 }}
        wrapperCol={{ span: 16 }}
        layout="horizontal"
        onFinish={handleFinish}
      >
        <ProFormDigit
          name="configId"
          label={'参数主键'}
          colProps={{ md: 24 }}
          placeholder="请输入参数主键"
          disabled
          hidden={true}
          rules={[{ required: false }]}
        />
        <ProFormText
          name="configName"
          label={'参数名称'}
          colProps={{ md: 24 }}
          placeholder="请输入参数名称"
          rules={[
            {
              required: true,
              whitespace: true,
            },
          ]}
        />
        <ProFormText
          name="configKey"
          label={'参数键名'}
          colProps={{ md: 24 }}
          placeholder="请输入参数键名"
          rules={[
            {
              required: true,
              whitespace: true,
            },
          ]}
        />
        <ProFormTextArea
          name="configValue"
          label={'参数键值'}
          colProps={{ md: 24 }}
          placeholder="请输入参数键值"
          initialValue={''}
          rules={[
            {
              required: true,
              whitespace: true,
            },
          ]}
        />
        <ProFormRadio.Group
          valueEnum={configTypeOptions}
          name="configType"
          label={'系统内置'}
          initialValue={'N'}
          colProps={{ md: 24 }}
          placeholder="请输入系统内置"
          rules={[{ required: true }]}
        />
        <ProFormTextArea
          name="remark"
          label={'备注'}
          colProps={{ md: 24 }}
          placeholder="请输入备注"
          rules={[{ required: false }]}
        />
      </ProForm>
    </Modal>
  );
};

export default ConfigForm;
