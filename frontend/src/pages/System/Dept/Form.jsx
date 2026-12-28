import React, { useEffect } from 'react';
import {
  ProForm,
  ProFormDigit,
  ProFormText,
  ProFormRadio,
  ProFormTreeSelect,
} from '@ant-design/pro-components';
import { Form, Modal } from 'antd';

const DeptForm = (props) => {
  const [form] = Form.useForm();

  const { statusOptions, deptTree } = props;

  useEffect(() => {
    form.resetFields();
    if (props.values.deptId !== undefined) {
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
      width={700}
      title={'编辑部门'}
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
          name="deptId"
          label={'部门id'}
          placeholder="请输入部门id"
          disabled
          hidden={true}
          rules={[{ required: false }]}
        />
        <ProFormTreeSelect
          name="parentId"
          label={'上级部门:'}
          colProps={{ md: 12, xl: 12 }}
          fieldProps={{ treeData: deptTree ?? [], treeDefaultExpandAll: true }}
          placeholder="请选择上级部门"
          rules={[{ required: true }]}
        />
        <ProFormText
          name="deptName"
          label={'部门名称'}
          colProps={{ md: 12, xl: 12 }}
          placeholder="请输入部门名称"
          rules={[
            {
              required: true,
              whitespace: true,
            },
          ]}
        />
        <ProFormDigit
          name="orderNum"
          label={'显示顺序'}
          colProps={{ md: 12, xl: 12 }}
          initialValue={1}
          placeholder="请输入显示顺序"
          rules={[{ required: true }]}
        />
        <ProFormText
          name="leader"
          label={'负责人'}
          colProps={{ md: 12, xl: 12 }}
          placeholder="请输入负责人"
          rules={[{ required: false }]}
        />
        <ProFormText
          name="phone"
          label={'联系电话'}
          colProps={{ md: 12, xl: 12 }}
          placeholder="请输入联系电话"
          rules={[{ required: false }]}
        />
        <ProFormText
          name="email"
          label={'邮箱'}
          colProps={{ md: 12, xl: 12 }}
          placeholder="请输入邮箱"
          rules={[
            {
              required: false,
              type: 'email',
              message: '请输入正确的邮箱',
            },
          ]}
        />
        <ProFormRadio.Group
          valueEnum={statusOptions}
          name="status"
          label={'部门状态'}
          initialValue={'0'}
          colProps={{ md: 12, xl: 12 }}
          placeholder="请输入部门状态"
          rules={[{ required: true }]}
        />
      </ProForm>
    </Modal>
  );
};

export default DeptForm;
