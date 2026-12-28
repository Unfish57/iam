import React, { useEffect, useState } from 'react';
import {
  ProForm,
  ProFormSelect,
  ProFormDigit,
  ProFormText,
  ProFormRadio,
  ProFormTextArea,
} from '@ant-design/pro-components';
import { useAccess } from '@umijs/max';
import { getConsole, belongsToApp } from '@/services/system/console';
import { getAppList } from '@/services/system/app';
import { Form, Modal } from 'antd';
import IamTransferTree from '@/components/IamTransferTree';

const RoleForm = (props) => {
  const [form] = Form.useForm();
  const { menuTree } = props;
  const { statusOptions, open, values } = props;
  const access = useAccess();
  const [catalog, setCatalog] = useState({ apps: [], resources: [] });
  const appCode = Form.useWatch('appCode', form) || 'iam';
  const appOptions = [
    { label: '管理端 · iam', value: 'iam' },
    ...catalog.apps.map((app) => ({ label: app.name + ' · ' + app.code, value: app.code })),
  ];

  useEffect(() => {
    if (!open) return;
    let active = true;
    async function load() {
      if (access['*:*:*']) {
        const { data } = await getConsole();
        if (active) setCatalog(data);
      } else if (access.hasPerms('system:app:query')) {
        const { rows } = await getAppList({ current: 1, pageSize: 1000 });
        if (active)
          setCatalog({
            apps: rows.map((app) => ({ code: app.appCode, name: app.appName })),
            resources: [],
          });
      }
    }
    load().catch(() => {
      if (active) setCatalog({ apps: [], resources: [] });
    });
    return () => {
      active = false;
    };
  }, [open]);

  // 管理员按资源 ID 关联菜单树。服务端仍独立校验每个菜单的归属。
  const ids = new Set(
    catalog.resources.filter((r) => belongsToApp(r.permission, appCode)).map((r) => String(r.id)),
  );
  const scopeTree = (nodes) =>
    nodes
      .filter((node) => ids.has(String(node.id)))
      .map((node) => (node.children ? { ...node, children: scopeTree(node.children) } : node));
  const scopedMenus = catalog.resources.some((r) => r.id !== undefined)
    ? scopeTree(menuTree)
    : menuTree;

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (values.roleId !== undefined) {
      form.setFieldsValue(values);
    }
  }, [form, open, values]);

  const handleOk = () => {
    form.submit();
  };
  const handleCancel = () => {
    props.onCancel();
  };
  const handleFinish = async (values) => {
    props.onSubmit({ ...values, menuIds: values.menuIds ?? [] });
  };

  return (
    <Modal
      width={640}
      title={values.roleId ? '编辑角色信息' : '新建角色'}
      forceRender
      open={props.open}
      destroyOnHidden
      onOk={handleOk}
      onCancel={handleCancel}
    >
      <ProForm
        form={form}
        layout="horizontal"
        labelCol={{ span: 4 }}
        wrapperCol={{ span: 20 }}
        submitter={false}
        onFinish={handleFinish}
      >
        <ProFormDigit
          name="roleId"
          label={'角色编号'}
          placeholder="请输入角色编号"
          disabled
          colProps={{ md: 12, xl: 12 }}
          hidden={true}
          rules={[{ required: false }]}
        />
        <ProFormText
          name="roleName"
          label={'角色名称'}
          placeholder="请输入角色名称"
          rules={[
            {
              required: true,
              whitespace: true,
            },
          ]}
        />
        <ProFormSelect
          name="appCode"
          label="所属应用"
          initialValue="iam"
          options={appOptions}
          disabled={values.roleId !== undefined}
          fieldProps={{ allowClear: false, onChange: () => form.setFieldValue('menuIds', []) }}
          rules={[{ required: true }]}
          extra="角色创建后不可更换应用。切换应用会清空已选菜单。"
        />
        <ProFormText
          name="roleKey"
          label={'权限字符串'}
          placeholder="请输入角色权限字符串"
          rules={[
            {
              required: true,
              whitespace: true,
            },
          ]}
        />
        <ProFormDigit
          name="roleSort"
          label={'显示顺序'}
          placeholder="请输入显示顺序"
          initialValue={1}
          rules={[{ required: true }]}
        />
        <ProFormRadio.Group
          valueEnum={statusOptions}
          name="status"
          label={'角色状态'}
          placeholder="请输入角色状态"
          initialValue={'0'}
          rules={[{ required: true }]}
        />
        <ProForm.Item name="menuIds" label={'菜单权限'}>
          <IamTransferTree
            key={appCode}
            listStyle={{
              height: 300,
              overflow: 'auto',
            }}
            dataSource={scopedMenus}
          />
        </ProForm.Item>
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

export default RoleForm;
