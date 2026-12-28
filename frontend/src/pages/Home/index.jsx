import { APP_TYPE_MAP } from '@/constants';
import { getUserAppList } from '@/services/system/app';
import { ProList } from '@ant-design/pro-components';
import { Button, Card, Tag } from 'antd';
import Bulletins from './Bulletins';

export default () => {
  const request = async (params) => {
    const res = await getUserAppList(params);
    return {
      // 兼容仍返回管理端登记记录的旧版 IAM。
      data: res.data.filter((app) => app.appCode !== 'iam'),
    };
  };
  return (
    <>
      <Card title="应用列表">
        <ProList
          ghost={true}
          pagination={false}
          itemCardProps={{
            ghost: true,
          }}
          grid={{ gutter: 16, column: 2 }}
          metas={{
            title: {
              dataIndex: 'appName',
            },
            subTitle: {
              dataIndex: 'appType',
              valueEnum: APP_TYPE_MAP,
              render: (text) => {
                return <Tag color="success">{text}</Tag>;
              },
            },
            content: {
              dataIndex: 'description',
            },
            type: {
              dataIndex: 'appType',
            },
            avatar: {
              dataIndex: 'icon',
            },
            actions: {
              render: (text, record) => {
                return (
                  record.appType === 'WEB' &&
                  record.redirectUrl && (
                    <Button
                      type="link"
                      onClick={() => {
                        const url = new URL(record.redirectUrl, location.origin);
                        if (['https:', 'http:'].includes(url.protocol)) {
                          window.open(url.href, '_blank', 'noopener,noreferrer');
                        }
                      }}
                    >
                      打开
                    </Button>
                  )
                );
              },
              cardActionProps: 'extra',
            },
          }}
          request={request}
        />
      </Card>
      <Bulletins />
    </>
  );
};
