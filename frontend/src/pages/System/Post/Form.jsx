import React, { useEffect } from 'react';
import {
  ProForm,
  ProFormDigit,
  ProFormText,
  ProFormRadio,
  ProFormTextArea,
} from '@ant-design/pro-components';
import { Form, Modal } from 'antd';

const PostForm = (props) => {
  const [form] = Form.useForm();

  const { statusOptions } = props;

  useEffect(() => {
    form.resetFields();
    if (props.values.postId !== undefined) {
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
      title={'编辑岗位信息'}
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
          name="postId"
          label={'岗位编号'}
          placeholder="请输入岗位编号"
          disabled
          hidden={true}
          rules={[{ required: false }]}
        />
        <ProFormText
          name="postName"
          label={'岗位名称'}
          placeholder="请输入岗位名称"
          rules={[
            {
              required: true,
              whitespace: true,
            },
          ]}
        />
        <ProFormText
          name="postCode"
          label={'岗位编码'}
          placeholder="请输入岗位编码"
          rules={[
            {
              whitespace: true,
              required: true,
            },
          ]}
        />
        <ProFormDigit
          name="postSort"
          label={'显示顺序'}
          placeholder="请输入显示顺序"
          initialValue={1}
          rules={[{ required: true }]}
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
          rules={[{ required: false }]}
        />
      </ProForm>
    </Modal>
  );
};

export default PostForm;
