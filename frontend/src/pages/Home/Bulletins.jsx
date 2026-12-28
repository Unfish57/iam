import { useEffect, useState } from 'react';
import { Card, List, Typography } from 'antd';
import { getPublished } from '@/services/system/management';
import NoticeView, { NoticeTag, noticeTime } from '@/components/NoticeView';

export default function Bulletins() {
  const [items, setItems] = useState([]);
  const [notice, setNotice] = useState();
  useEffect(() => {
    let active = true;
    getPublished()
      .then(({ data }) => {
        if (active) setItems(data ?? []);
      })
      .catch(() => {
        // 请求层负责提示错误，保留用户可用的应用入口。
        if (active) setItems([]);
      });
    return () => {
      active = false;
    };
  }, []);
  if (!items.length) return null;
  return (
    <Card title="通知公告" style={{ marginTop: 20 }}>
      <List
        dataSource={items}
        rowKey="noticeId"
        renderItem={(item) => (
          <List.Item extra={<Typography.Text type="secondary">{noticeTime(item)}</Typography.Text>}>
            <NoticeTag type={item.noticeType} />
            <Typography.Link
              style={{ flex: 1, marginRight: 16, minWidth: 0, overflowWrap: 'anywhere' }}
              onClick={() => setNotice(item)}
            >
              {item.noticeTitle}
            </Typography.Link>
          </List.Item>
        )}
      />
      <NoticeView notice={notice} onClose={() => setNotice(undefined)} />
    </Card>
  );
}
