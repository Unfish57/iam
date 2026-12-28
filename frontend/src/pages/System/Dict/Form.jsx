import React, { useEffect } from 'react';
import {
  ProForm,
  ProFormDigit,
  ProFormText,
  ProFormRadio,
  ProFormTextArea,
} from '@ant-design/pro-components';
import { Form, Modal } from 'antd';

const DictTypeForm = (props) => {
  const [form] = Form.useForm();

  const { statusOptions } = props;

  useEffect(() => {
    form.resetFields();
    if (props.values.dictId !== undefined) {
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
      title={'编辑字典类型'}
      open={props.open}
      forceRender
      destroyOnHidden
      onOk={handleOk}
      onCancel={handleCancel}
    >
      <ProForm
        form={form}
        grid={true}
        labelCol={{ span: 6 }}
        wrapperCol={{ span: 16 }}
        submitter={false}
        layout="horizontal"
        onFinish={handleFinish}
      >
        <ProFormDigit
          name="dictId"
          label={'字典主键'}
          placeholder="请输入字典主键"
          disabled
          hidden={true}
          rules={[{ required: false }]}
        />
        <ProFormText
          name="dictName"
          label={'字典名称'}
          placeholder="请输入字典名称"
          rules={[
            {
              required: true,
              whitespace: true,
            },
          ]}
        />
        <ProFormText
          name="dictType"
          label={'字典类型'}
          placeholder="请输入字典类型"
          rules={[
            {
              required: true,
              whitespace: true,
            },
          ]}
        />
        <ProFormRadio.Group
          valueEnum={statusOptions}
          name="status"
          label={'状态'}
          initialValue={'0'}
          placeholder="请输入状态"
          rules={[{ required: true }]}
        />
        <ProFormTextArea
          name="remark"
          label={'备注'}
          placeholder="请输入备注"
          rules={[{ required: true }]}
        />
      </ProForm>
    </Modal>
  );
};

export default DictTypeForm;
