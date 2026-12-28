import { Dropdown, Space, theme } from 'antd';
import { UserOutlined } from '@ant-design/icons';
import { history, useModel } from '@umijs/max';
import { Link } from '@umijs/max';
import { logout } from '@/services/system/auth';

const Actions = () => {
  const { setInitialState, initialState } = useModel('@@initialState');
  const { useToken } = theme;
  const { token } = useToken();

  const handleLoginOut = async () => {
    // 即使会话已经过期，也返回登录页。
    await logout().catch(() => {});
    history.replace(
      '/user/login?redirect_uri=' +
        encodeURIComponent(window.location.pathname + window.location.search),
    );
    setInitialState((pre) => ({ ...pre, currentUser: undefined }));
  };

  const menu = [
    {
      key: 'center',
      label: <Link to="/user/center">个人中心</Link>,
    },
    {
      type: 'divider',
    },
    {
      key: 'loginOut',
      label: <div onClick={handleLoginOut}>退出登录</div>,
    },
  ];

  return (
    <Dropdown menu={{ items: menu }} placement="bottom">
      <Space style={{ padding: '0 10px', fontSize: 14, color: token.colorText }}>
        <UserOutlined style={{ color: token.colorPrimary }} />
        <span>{initialState?.currentUser?.nickName}</span>
      </Space>
    </Dropdown>
  );
};

export default Actions;
