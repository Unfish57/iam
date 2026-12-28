import React from 'react';
import { Form, message, Row } from 'antd';
import { ProForm, ProFormRadio, ProFormText } from '@ant-design/pro-components';
import { updateUserProfile } from '@/services/system/user';

const BaseInfo = (props) => {
  const [form] = Form.useForm();

  const handleFinish = async (values) => {
    const data = { ...props.values, ...values };
    await updateUserProfile(data);
    message.success('修改成功');
  };

  return (
    <>
      <ProForm form={form} onFinish={handleFinish} initialValues={props.values}>
        <Row>
          <ProFormText
            name="nickName"
            label={'用户昵称'}
            width="xl"
            placeholder="请输入用户昵称"
            rules={[
              {
                required: true,
                whitespace: true,
              },
            ]}
          />
        </Row>
        <Row>
          <ProFormText
            name="phonenumber"
            label={'手机号码'}
            width="xl"
            placeholder="请输入手机号码"
            rules={[
              {
                required: true,
                whitespace: true,
              },
            ]}
          />
        </Row>
        <Row>
          <ProFormText
            name="email"
            label={'邮箱'}
            width="xl"
            placeholder="请输入邮箱"
            rules={[
              {
                type: 'email',
                message: '无效的邮箱地址!',
              },
              {
                required: false,
              },
            ]}
          />
        </Row>
        <Row>
          <ProFormRadio.Group
            options={[
              {
                label: '男',
                value: '0',
              },
              {
                label: '女',
                value: '1',
              },
            ]}
            name="sex"
            label={'性别'}
            width="xl"
            rules={[
              {
                required: false,
              },
            ]}
          />
        </Row>
      </ProForm>
    </>
  );
};

export default BaseInfo;
