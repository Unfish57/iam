import React from 'react';
import { Form, Modal } from 'antd';
import { ProForm, ProFormText } from '@ant-design/pro-components';
import { passwordRule } from '@/utils/validate';

const UpdateForm = (props) => {
  const [form] = Form.useForm();
  const loginPassword = Form.useWatch('password', form);
  const userId = props.values.userId;

  const handleOk = () => {
    form.submit();
  };
  const handleCancel = () => {
    props.onCancel();
  };
  const handleFinish = async (values) => {
    props.onSubmit({ ...values, userId });
  };

  const checkPassword = (rule, value) => {
    if (value === loginPassword) {
      // 校验条件自定义
      return Promise.resolve();
    }
    return Promise.reject(new Error('两次密码输入不一致'));
  };

  return (
    <Modal
      width={640}
      title={'密码重置'}
      open={props.open}
      destroyOnHidden
      onOk={handleOk}
      onCancel={handleCancel}
    >
      <p>{`请输入用户${props.values.userName}的新密码！`}</p>
      <ProForm
        form={form}
        layout="horizontal"
        labelCol={{ span: 6 }}
        wrapperCol={{ span: 16 }}
        onFinish={handleFinish}
        submitter={false}
        initialValues={{
          password: '',
          confirm_password: '',
        }}
      >
        <ProFormText.Password name="password" label="登录密码" rules={[passwordRule]} />
        <ProFormText.Password
          name="confirm_password"
          label="确认密码"
          rules={[
            {
              required: true,
              whitespace: true,
            },
            { validator: checkPassword },
          ]}
        />
      </ProForm>
    </Modal>
  );
};

export default UpdateForm;
