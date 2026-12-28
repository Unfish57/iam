import { Modal, Space, Tag, Typography } from 'antd';
import dayjs from 'dayjs';

export const types = {
  1: { text: '通知', status: 'Processing' },
  2: { text: '公告', status: 'Warning' },
};

export function NoticeTag({ type }) {
  return <Tag color={type === '1' ? 'blue' : 'gold'}>{types[type]?.text}</Tag>;
}

export function noticeTime(notice) {
  const value = notice.publishedAt || notice.updateTime || notice.createTime;
  return value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '—';
}

export default function NoticeView({ notice, onClose }) {
  return (
    <Modal open={!!notice} footer={null} width={640} title={notice?.noticeTitle} onCancel={onClose}>
      {notice && (
        <>
          <Space style={{ margin: '6px 0 18px' }}>
            <NoticeTag type={notice.noticeType} />
            <Typography.Text type="secondary">{noticeTime(notice)}</Typography.Text>
          </Space>
          <Typography.Paragraph
            style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.9 }}
          >
            {notice.noticeContent}
          </Typography.Paragraph>
        </>
      )}
    </Modal>
  );
}
