import React, { useEffect } from 'react';
import {
  ProForm,
  ProFormDigit,
  ProFormText,
  ProFormRadio,
  ProFormTreeSelect,
  ProFormSelect,
} from '@ant-design/pro-components';
import { Form, Modal } from 'antd';

const MenuForm = (props) => {
  const [form] = Form.useForm();
  const { menuTree, visibleOptions, statusOptions } = props;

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
      title={'编辑菜单权限'}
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
        wrapperCol={{ span: 12, offset: 1 }}
        layout="horizontal"
        onFinish={handleFinish}
      >
        <ProFormDigit
          name="menuId"
          label={'菜单编号'}
          placeholder="请输入菜单编号"
          disabled
          hidden={true}
          rules={[{ required: false }]}
        />
        <ProFormTreeSelect
          name="parentId"
          label={'上级菜单'}
          params={{ menuTree }}
          initialValue={0}
          request={async () => {
            return menuTree;
          }}
          placeholder="请输入父菜单编号"
          rules={[{ required: true }]}
        />
        <ProFormRadio.Group
          name="menuType"
          valueEnum={{
            M: '目录',
            C: '菜单',
            F: '按钮',
          }}
          label={'菜单类型'}
          placeholder="请输入菜单类型"
          initialValue={'F'}
          rules={[{ required: true }]}
        />
        <ProFormSelect name="icon" label={'菜单图标'} valueEnum={{}} hidden />
        <ProFormText
          name="menuName"
          label={'权限名称'}
          placeholder="请输入菜单名称"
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
          initialValue={1}
          width="lg"
          placeholder="请输入显示顺序"
          rules={[{ required: false }]}
        />
        <ProFormRadio.Group
          name="isFrame"
          valueEnum={{
            0: '是',
            1: '否',
          }}
          initialValue={'1'}
          label={'是否为外链'}
          placeholder="请输入是否为外链"
          rules={[{ required: false }]}
        />
        <ProFormText
          name="path"
          label={'路由地址'}
          width="lg"
          initialValue={''}
          placeholder="请输入路由地址"
        />
        <ProFormText
          name="component"
          label={'组件路径'}
          initialValue={''}
          placeholder="请输入组件路径"
          hidden
        />
        <ProFormText
          name="query"
          label={'路由参数'}
          colProps={{ md: 12, xl: 12 }}
          initialValue={''}
          placeholder="请输入路由参数"
          hidden
        />
        <ProFormText name="perms" label={'权限编码'} rules={[{ required: true }]} />
        <ProFormRadio.Group
          name="isCache"
          valueEnum={{
            0: '缓存',
            1: '不缓存',
          }}
          label={'是否缓存'}
          colProps={{ md: 12, xl: 12 }}
          initialValue={'0'}
          placeholder="请输入是否缓存"
          hidden
        />
        <ProFormRadio.Group
          name="visible"
          valueEnum={visibleOptions}
          label={'显示状态'}
          colProps={{ md: 12, xl: 12 }}
          placeholder="请输入显示状态"
          initialValue={'0'}
          hidden
        />
        <ProFormRadio.Group
          valueEnum={statusOptions}
          name="status"
          label={'菜单状态'}
          colProps={{ md: 12, xl: 12 }}
          placeholder="请输入菜单状态"
          initialValue={'0'}
          hidden
        />
        <ProFormText name="remark" label={'备注'} initialValue={''} />
      </ProForm>
    </Modal>
  );
};

export default MenuForm;
