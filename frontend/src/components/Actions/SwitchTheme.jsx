import { SkinOutlined } from '@ant-design/icons';
import { Dropdown, Menu, theme } from 'antd';
import React, { useState, useEffect } from 'react';
import { useContext } from 'react';
import { ThemeContext } from '../../context';
import { themes } from './ThemeConfig';

const themeList = [];
Object.values(themes).forEach((item) => {
  themeList.push({
    themeName: item.name,
    theme: item.light,
  });
  themeList.push({
    themeName: item.name + '-深色',
    theme: item.dark,
  });
});

const SwitchTheme = () => {
  const { useToken } = theme;
  const { token } = useToken();

  const { toggleTheme } = useContext(ThemeContext);
  const [themeName, setThemeName] = useState('科技蓝');
  useEffect(() => {
    const localTheme = localStorage.getItem('theme-name') || '科技蓝';
    changeTheme(localTheme);
  }, []);

  const changeTheme = (themeName) => {
    const themeConfig = themeList.find((item) => item.themeName === themeName);
    if (themeConfig) {
      toggleTheme(themeConfig.theme);
      localStorage.setItem('theme-name', themeConfig.themeName);
      setThemeName(themeConfig.themeName);
    }
  };

  const onMenuClick = (e) => {
    changeTheme(e.key);
  };
  const menuHeaderDropdown = (
    <Menu selectedKeys={[themeName]} onClick={onMenuClick}>
      {themeList.map((item) => (
        <Menu.Item key={item.themeName}>
          <span
            style={{
              width: 6,
              height: 6,
              display: 'inline-block',
              borderRadius: '50%',
              verticalAlign: 'middle',
              marginRight: 10,
              backgroundColor: item.theme.token.colorPrimary,
            }}
          />
          {item.themeName}
        </Menu.Item>
      ))}
    </Menu>
  );
  return (
    <Dropdown overlay={menuHeaderDropdown} placement="bottom">
      <div style={{ padding: '0 10px', fontSize: 14, color: token.colorText }}>
        <SkinOutlined style={{ color: token.colorPrimary }} />
        <span style={{ marginLeft: 10 }}>主题</span>
      </div>
    </Dropdown>
  );
};

export default SwitchTheme;
