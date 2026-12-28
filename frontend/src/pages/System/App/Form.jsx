import React, { useEffect } from 'react';
import { ProForm, ProFormDigit, ProFormRadio, ProFormText } from '@ant-design/pro-components';
import { Form, Modal } from 'antd';
import { APP_TYPE_MAP, DIGIT_BOOL_MAP, OPEN_STATUS_MAP } from '@/constants';

const PostForm = (props) => {
  const [form] = Form.useForm();
  useEffect(() => {
    form.resetFields();
    if (props.values !== undefined) {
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
      title={'编辑应用信息'}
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
        <ProFormDigit name="appId" hidden />
        <ProFormText
          name="appCode"
          label="应用编码"
          disabled={props.values.appId !== undefined}
          rules={[{ required: true }]}
        />
        <ProFormText name="appName" label="应用名称" rules={[{ required: true }]} />
        <ProFormRadio.Group
          name="appType"
          label="应用类型"
          rules={[{ required: true }]}
          initialValue="WEB"
          valueEnum={APP_TYPE_MAP}
        />
        <ProFormRadio.Group
          name="status"
          label="状态"
          rules={[{ required: true }]}
          initialValue={1}
          valueEnum={OPEN_STATUS_MAP}
        />
        <ProFormRadio.Group
          name="isInternal"
          label="是否内部应用"
          rules={[{ required: true }]}
          initialValue={1}
          valueEnum={DIGIT_BOOL_MAP}
        />
        <ProFormText name="description" label="描述" rules={[{ required: true }]} />
        <ProFormText name="icon" label="应用ICON" rules={[{ required: true }]} />
        <ProFormText name="redirectUrl" label="跳转地址" />
      </ProForm>
    </Modal>
  );
};

export default PostForm;
