import React, { useContext } from 'react';
import { RouteContext } from '@ant-design/pro-components';
import { Breadcrumb, Space } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { history } from '@umijs/max';

export default function HeaderTitle() {
  const value = useContext(RouteContext);
  const matchRoute = value.matchMenus.slice(-1)[0];
  const back = () => {
    history.back();
  };
  if (!matchRoute) {
    return null;
  } else if (matchRoute.hideInMenu && value.breadcrumb.items) {
    const items = value.breadcrumb.items.map((item) => ({
      ...item,
      linkPath: '',
    }));
    return (
      <Space>
        <ArrowLeftOutlined onClick={back} style={{ fontSize: 18, paddingRight: 5 }} />
        <Breadcrumb {...value.breadcrumb} items={items} />
      </Space>
    );
  } else {
    return <div style={{ fontSize: '16px', fontWeight: 'bold' }}>{matchRoute.name}</div>;
  }
}
