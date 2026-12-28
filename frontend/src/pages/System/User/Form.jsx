import React, { useEffect } from 'react';
import {
  ProForm,
  ProFormText,
  ProFormSelect,
  ProFormRadio,
  ProFormTreeSelect,
} from '@ant-design/pro-components';
import { Form, Modal } from 'antd';
import { phoneNumberReg, passwordRule } from '@/utils/validate';

const UserForm = (props) => {
  const [form] = Form.useForm();
  const userId = Form.useWatch('userId', form);
  const { sexOptions, statusOptions } = props;
  const { roles, posts, depts } = props;

  useEffect(() => {
    form.resetFields();
    if (props.values.userId !== undefined) {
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
      width={800}
      title={'编辑用户信息'}
      open={props.open}
      destroyOnHidden
      onOk={handleOk}
      onCancel={handleCancel}
    >
      <ProForm
        grid
        form={form}
        labelCol={{ span: 8 }}
        wrapperCol={{ span: 16 }}
        layout="horizontal"
        submitter={false}
        onFinish={handleFinish}
      >
        <ProFormText name="userId" label={'userId'} hidden />
        <ProFormText
          name="userName"
          readonly={!!userId}
          label={'用户账号'}
          placeholder="请输入用户账号"
          colProps={{ md: 12, xl: 12 }}
          rules={[
            {
              required: true,
              whitespace: true,
            },
          ]}
        />
        <ProFormText
          name="nickName"
          label={'用户昵称'}
          placeholder="请输入用户昵称"
          colProps={{ xs: 24, md: 12, xl: 12 }}
          rules={[
            {
              required: true,
              whitespace: true,
            },
          ]}
        />
        <ProFormTreeSelect
          name="deptId"
          label={'部门'}
          colProps={{ xs: 24, md: 12, xl: 12 }}
          fieldProps={{
            treeDefaultExpandAll: true,
          }}
          request={async () => {
            return depts;
          }}
          placeholder="请输入用户部门"
          rules={[{ required: true }]}
        />
        <ProFormText
          name="phonenumber"
          label={'手机号码'}
          placeholder="请输入手机号码"
          colProps={{ md: 12, xl: 12 }}
          rules={[
            {
              required: true,
              whitespace: true,
            },
            {
              pattern: phoneNumberReg,
              message: '请输入正确的手机号码',
            },
          ]}
        />
        <ProFormText
          name="email"
          label={'用户邮箱'}
          placeholder="请输入用户邮箱"
          colProps={{ md: 12, xl: 12 }}
          rules={[
            {
              required: true,
            },
            {
              type: 'email',
              message: '请输入正确的邮箱',
            },
          ]}
        />

        {!userId && (
          <ProFormText.Password
            name="password"
            label={'密码'}
            placeholder="请输入密码"
            colProps={{ md: 12, xl: 12 }}
            rules={[passwordRule]}
          />
        )}
        <ProFormSelect
          valueEnum={sexOptions}
          name="sex"
          label={'用户性别'}
          initialValue={'0'}
          placeholder="请输入用户性别"
          colProps={{ md: 12, xl: 12 }}
          rules={[{ required: false }]}
        />
        <ProFormRadio.Group
          valueEnum={statusOptions}
          name="status"
          label={'帐号状态'}
          initialValue={'0'}
          placeholder="请输入帐号状态"
          colProps={{ md: 12, xl: 12 }}
          rules={[{ required: false }]}
        />
        <ProFormSelect
          name="postIds"
          mode="multiple"
          label={'岗位'}
          options={posts}
          placeholder="请选择岗位"
          colProps={{ md: 12, xl: 12 }}
          rules={[{ required: true, message: '请选择岗位!' }]}
        />
        <ProFormSelect
          name="roleIds"
          mode="multiple"
          label={'角色'}
          options={roles}
          placeholder="请选择角色"
          colProps={{ md: 12, xl: 12 }}
          rules={[{ required: true, message: '请选择角色!' }]}
        />
        <ProFormText
          name="remark"
          label={'备注'}
          colProps={{ md: 12, xl: 12 }}
          placeholder="请输入备注"
          rules={[{ required: false }]}
        />
      </ProForm>
    </Modal>
  );
};

export default UserForm;
