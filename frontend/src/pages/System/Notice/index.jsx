import { useRef, useState } from 'react';
import { useAccess } from '@umijs/max';
import { PlusOutlined } from '@ant-design/icons';
import { ProTable } from '@ant-design/pro-components';
import { Button, Form, Input, message, Modal, Radio, Typography } from 'antd';
import { getNotice, getNotices, removeNotice, saveNotice } from '@/services/system/management';
import NoticeView, { types, noticeTime } from '@/components/NoticeView';

const statuses = {
  0: { text: '已发布', status: 'Success' },
  1: { text: '草稿', status: 'Default' },
};

function Editor({ record, onClose, onSaved }) {
  const [saving, setSaving] = useState(false);
  const [modal, context] = Modal.useModal();
  const [form] = Form.useForm();
  const status = Form.useWatch('status', form);
  const submit = async (fields) => {
    if (
      fields.status === '0' &&
      !(await modal.confirm({
        title: '确认发布到应用首页？',
        content: '所有已登录账号都能看到本条信息。请确认内容可向全部用户公开。',
        okText: '确认发布',
        cancelText: '返回编辑',
      }))
    )
      return;
    setSaving(true);
    try {
      await saveNotice({ noticeId: record.noticeId, ...fields });
      message.success(fields.status === '0' ? '已发布到应用首页' : '已保存为草稿');
      onSaved();
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal
      title={record.noticeId ? '编辑通知公告' : '新建通知公告'}
      open
      width={640}
      maskClosable={false}
      okText={status === '0' ? '发布' : '保存草稿'}
      cancelText="取消"
      confirmLoading={saving}
      onOk={() => form.submit()}
      onCancel={onClose}
    >
      {context}
      <Form
        form={form}
        initialValues={{ noticeType: '1', status: '1', ...record }}
        layout="vertical"
        onFinish={submit}
      >
        <Form.Item
          label="标题"
          name="noticeTitle"
          rules={[{ required: true, whitespace: true, message: '请输入标题' }]}
        >
          <Input placeholder="请输入标题" maxLength={50} showCount />
        </Form.Item>
        <Form.Item label="类型" name="noticeType" rules={[{ required: true }]}>
          <Radio.Group
            options={[
              { label: '通知', value: '1' },
              { label: '公告', value: '2' },
            ]}
          />
        </Form.Item>
        <Form.Item
          label="正文"
          name="noticeContent"
          rules={[{ required: true, whitespace: true, message: '请输入正文' }]}
        >
          <Input.TextArea
            placeholder="请输入正文，支持换行"
            autoSize={{ minRows: 6, maxRows: 12 }}
            maxLength={4000}
            showCount
          />
        </Form.Item>
        <Form.Item
          label="发布状态"
          name="status"
          extra="草稿仅在后台可见。已发布的内容改为草稿后，将从应用首页撤下。"
        >
          <Radio.Group
            options={[
              { label: '草稿', value: '1' },
              { label: '已发布', value: '0' },
            ]}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function Notice() {
  const action = useRef();
  const [editing, setEditing] = useState();
  const [preview, setPreview] = useState();
  const [modal, context] = Modal.useModal();
  const { hasPerms } = useAccess();
  const canRead = hasPerms('system:notice:query');
  const canEdit = hasPerms('system:notice:edit');
  const canRemove = hasPerms('system:notice:remove');

  async function open(record, show) {
    const { data } = await getNotice(record.noticeId);
    if (data) show(data);
    else {
      message.info('该内容已删除，请刷新列表');
      action.current?.reload();
    }
  }
  function remove(record) {
    modal.confirm({
      title: '确认删除？',
      content: `将永久删除《${record.noticeTitle}》。`,
      okText: '确认删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      async onOk() {
        await removeNotice(record.noticeId);
        message.success('已删除');
        action.current?.reloadAndRest();
      },
    });
  }

  const columns = [
    {
      title: '标题',
      dataIndex: 'noticeTitle',
      ellipsis: true,
      width: 240,
      render: (_, record) =>
        canRead ? (
          <Typography.Link onClick={() => open(record, setPreview)}>
            {record.noticeTitle}
          </Typography.Link>
        ) : (
          record.noticeTitle
        ),
    },
    { title: '类型', dataIndex: 'noticeType', valueType: 'select', valueEnum: types, width: 100 },
    {
      title: '发布状态',
      dataIndex: 'status',
      valueType: 'select',
      valueEnum: statuses,
      width: 110,
    },
    { title: '创建人', dataIndex: 'createBy', width: 130 },
    {
      title: '最近更新',
      dataIndex: 'updateTime',
      search: false,
      width: 170,
      render: (_, item) => noticeTime(item),
    },
    {
      title: '操作',
      valueType: 'option',
      hideInTable: !canRemove && !(canEdit && canRead),
      width: 136,
      render: (_, record) => [
        canRead && canEdit && (
          <Button key="edit" size="small" type="link" onClick={() => open(record, setEditing)}>
            编辑
          </Button>
        ),
        canRemove && (
          <Button key="remove" size="small" danger type="link" onClick={() => remove(record)}>
            删除
          </Button>
        ),
      ],
    },
  ];

  return (
    <>
      {context}
      <ProTable
        actionRef={action}
        headerTitle="通知公告"
        columns={columns}
        rowKey="noticeId"
        request={getNotices}
        scroll={{ x: 890 }}
        search={{ labelWidth: 'auto' }}
        toolBarRender={() =>
          hasPerms('system:notice:add')
            ? [
                <Button
                  key="add"
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => setEditing({})}
                >
                  新建公告
                </Button>,
              ]
            : []
        }
      />
      {editing && (
        <Editor
          record={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            action.current?.reloadAndRest();
          }}
        />
      )}
      <NoticeView notice={preview} onClose={() => setPreview(undefined)} />
    </>
  );
}
