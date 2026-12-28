import React, { useEffect } from 'react';
import {
  ProForm,
  ProFormDigit,
  ProFormText,
  ProFormSelect,
  ProFormRadio,
  ProFormTextArea,
} from '@ant-design/pro-components';
import { Form, Modal } from 'antd';

const DictDataForm = (props) => {
  const [form] = Form.useForm();

  const { statusOptions } = props;

  useEffect(() => {
    form.resetFields();
    if (props.values.dictType) {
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
    props.onSubmit({ ...values, dictType: props.values.dictType });
  };

  return (
    <Modal
      width={640}
      title={'编辑字典数据'}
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
          name="dictCode"
          label={'字典编码'}
          colProps={{ md: 24, xl: 24 }}
          placeholder="请输入字典编码"
          disabled
          hidden={true}
          rules={[{ required: false }]}
        />
        <ProFormText
          name="dictType"
          label={'字典类型'}
          colProps={{ md: 12, xl: 24 }}
          placeholder="请输入字典类型"
          disabled
          rules={[{ required: false }]}
        />
        <ProFormText
          name="dictLabel"
          label={'字典标签'}
          colProps={{ md: 12, xl: 24 }}
          placeholder="请输入字典标签"
          rules={[{ required: true }]}
        />
        <ProFormText
          name="dictValue"
          label={'字典键值'}
          colProps={{ md: 12, xl: 24 }}
          placeholder="请输入字典键值"
          rules={[{ required: true }]}
        />
        <ProFormText
          name="cssClass"
          label={'样式属性'}
          colProps={{ md: 12, xl: 24 }}
          placeholder="请输入样式属性"
          rules={[{ required: false }]}
        />
        <ProFormSelect
          name="listClass"
          label={'回显样式'}
          colProps={{ md: 12, xl: 24 }}
          placeholder="请输入回显样式"
          valueEnum={{
            default: '默认',
            primary: '主要',
            success: '成功',
            info: '信息',
            warning: '警告',
            danger: '危险',
          }}
          rules={[{ required: false }]}
        />
        <ProFormDigit
          name="dictSort"
          label={'字典排序'}
          colProps={{ md: 12, xl: 12 }}
          placeholder="请输入字典排序"
          rules={[{ required: false }]}
        />
        <ProFormRadio.Group
          name="isDefault"
          label={'是否默认'}
          valueEnum={{
            Y: '是',
            N: '否',
          }}
          initialValue={'N'}
          colProps={{ md: 12, xl: 24 }}
          placeholder="请输入是否默认"
          rules={[{ required: false }]}
        />
        <ProFormRadio.Group
          valueEnum={statusOptions}
          name="status"
          label={'状态'}
          initialValue={'0'}
          colProps={{ md: 12, xl: 24 }}
          placeholder="请输入状态"
          rules={[{ required: false }]}
        />
        <ProFormTextArea
          name="remark"
          label={'备注'}
          colProps={{ md: 24, xl: 24 }}
          placeholder="请输入备注"
          rules={[{ required: false }]}
        />
      </ProForm>
    </Modal>
  );
};

export default DictDataForm;
