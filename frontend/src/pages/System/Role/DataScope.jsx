import { useState } from 'react';
import { Alert, Form, Modal, Select, Tree, message, Typography } from 'antd';
import { formatTreeData } from '@/utils/tree';
import { saveDataScope } from '@/services/system/role';

const scopes = {
  1: ['全部数据', '可查看所有部门的数据。'],
  2: ['指定部门', '仅包含勾选的部门。若要包含子部门，请逐一勾选。'],
  3: ['本部门', '可查看与当前账号同一部门的数据。'],
  4: ['本部门及下级', '可查看当前部门以及所有下级部门的数据。'],
  5: ['仅本人', '只能查看本人的账号记录，不授予部门可见范围。'],
};

export function scopeLabel(record) {
  if (record.appCode !== 'iam') return '—';
  return scopes[record.dataScope]?.[0] || '未配置';
}

export default function DataScope({ record, depts, checkedKeys, onClose, onSaved }) {
  const [scope, setScope] = useState(record.dataScope || '5');
  const [selected, setSelected] = useState(checkedKeys ?? []);
  const [saving, setSaving] = useState(false);
  const needsDepts = scope === '2';

  async function submit() {
    if (needsDepts && !selected.length) {
      message.warning('请至少选择一个部门');
      return;
    }
    setSaving(true);
    try {
      await saveDataScope({
        roleId: record.roleId,
        dataScope: scope,
        deptIds: needsDepts ? selected : [],
      });
      message.success('数据范围已更新');
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title="数据范围"
      open
      okText="保存范围"
      cancelText="取消"
      onCancel={onClose}
      onOk={submit}
      confirmLoading={saving}
      maskClosable={false}
    >
      <Form layout="vertical">
        <Form.Item label="管理端角色">
          <Typography.Text strong>{record.roleName}</Typography.Text>
          <Typography.Text type="secondary"> · {record.roleKey}</Typography.Text>
        </Form.Item>
        <Form.Item label="可见范围" extra={scopes[scope]?.[1]}>
          <Select
            aria-label="可见范围"
            value={scope}
            onChange={setScope}
            options={Object.entries(scopes).map(([value, [label]]) => ({ value, label }))}
          />
        </Form.Item>
        {needsDepts && (
          <Form.Item label="可见部门" required>
            {depts.length ? (
              <Tree
                checkable
                checkStrictly
                defaultExpandAll
                selectable={false}
                height={230}
                treeData={formatTreeData(depts)}
                checkedKeys={selected}
                onCheck={({ checked }) => setSelected(checked)}
              />
            ) : (
              <Typography.Text type="secondary">暂无可选择的部门</Typography.Text>
            )}
          </Form.Item>
        )}
        <Alert
          type="info"
          showIcon
          message="数据范围只影响该角色已有权限对应的数据。多个角色允许访问的范围会合并。"
        />
      </Form>
    </Modal>
  );
}
