import React, { useEffect } from 'react';
import { Form, Modal } from 'antd';
import { ProForm, ProFormSelect } from '@ant-design/pro-components';

const AuthRoleForm = (props) => {
  const [form] = Form.useForm();

  useEffect(() => {
    form.resetFields();
    form.setFieldValue('roleIds', props.roleIds);
  });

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
      title={'分配角色'}
      open={props.open}
      destroyOnHidden
      forceRender
      onOk={handleOk}
      onCancel={handleCancel}
    >
      <ProForm
        form={form}
        grid={true}
        labelCol={{ span: 6 }}
        wrapperCol={{ span: 16 }}
        layout="horizontal"
        onFinish={handleFinish}
        submitter={false}
        initialValues={{
          login_password: '',
          confirm_password: '',
        }}
      >
        <ProFormSelect
          name="roleIds"
          mode="multiple"
          label={'角色'}
          options={props.roles}
          placeholder="请选择角色"
          rules={[{ required: true, message: '请选择角色!' }]}
        />
      </ProForm>
    </Modal>
  );
};

export default AuthRoleForm;
