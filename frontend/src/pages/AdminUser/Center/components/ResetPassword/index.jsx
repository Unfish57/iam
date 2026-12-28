import React from 'react';
import { Form, message } from 'antd';
import { updateUserPwd } from '@/services/system/user';
import { ProForm, ProFormText } from '@ant-design/pro-components';
import { passwordRule } from '@/utils/validate';

const ResetPassword = () => {
  const [form] = Form.useForm();

  const handleFinish = async (values) => {
    await updateUserPwd(values.oldPassword, values.newPassword);
    message.success('密码重置成功。');
  };

  const checkPassword = (rule, value) => {
    const login_password = form.getFieldValue('newPassword');
    if (value === login_password) {
      return Promise.resolve();
    }
    return Promise.reject(new Error('两次密码输入不一致'));
  };

  return (
    <>
      <ProForm form={form} onFinish={handleFinish}>
        <ProFormText.Password
          name="oldPassword"
          label={'旧密码'}
          width="xl"
          placeholder="请输入旧密码"
          rules={[{ required: true }]}
        />
        <ProFormText.Password
          name="newPassword"
          label={'新密码'}
          width="xl"
          placeholder="请输入新密码"
          rules={[passwordRule]}
        />
        <ProFormText.Password
          name="confirmPassword"
          label={'确认密码'}
          width="xl"
          placeholder="请输入确认密码"
          rules={[
            {
              required: true,
            },
            { validator: checkPassword },
          ]}
        />
      </ProForm>
    </>
  );
};

export default ResetPassword;
