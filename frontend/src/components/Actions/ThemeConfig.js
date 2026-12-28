// 主题配置文件 (themeConfig.js)
import { theme } from 'antd';

// 基础主题生成函数
const generateTheme = (name, primaryColor, darkPrimaryColor, lightTheme = {}, darkTheme = {}) => ({
  name,
  light: {
    token: {
      colorPrimary: primaryColor,
      borderRadius: 4,
      wireframe: false,
    },
    sider: {
      colorMenuBackground: '#fff',
    },
    ...lightTheme,
  },
  dark: {
    algorithm: theme.darkAlgorithm,
    token: {
      colorPrimary: darkPrimaryColor,
      borderRadius: 6,
    },
    sider: {
      colorMenuBackground: 'rgba(0,0,0,0.2)',
    },
    ...darkTheme,
  },
});

// 10种主题色配置
export const themes = {
  // 1. 科技蓝 (默认)
  default: generateTheme(
    '科技蓝',
    '#4F46E6',
    '#4F46E6',
    {
      sider: {
        colorMenuBackground: '#fff',
        colorTextMenuSelected: '#4F46E6',
        colorBgMenuItemSelected: '#EDEDFC',
      },
    },
    {
      sider: {
        colorMenuBackground: 'rgba(0,0,0,0.2)',
        colorTextMenuSelected: '#4F46E6',
        colorBgMenuItemSelected: 'rgba(0,0,0,0.1)',
      },
    },
  ),

  // 2. 活力橙
  orange: generateTheme('活力橙', '#fa8c16', '#ffa940'),

  // 3. 森林绿
  forest: generateTheme('森林绿', '#52c41a', '#73d13d'),

  // 4. 浪漫粉
  pink: generateTheme('浪漫粉', '#eb2f96', '#f759ab'),

  // 5. 深邃紫
  purple: generateTheme('深邃紫', '#722ed1', '#9254de'),

  // 6. 海洋青
  cyan: generateTheme('海洋青', '#13c2c2', '#36cfc9'),

  // 7. 火山红
  volcano: generateTheme('火山红', '#fa541c', '#ff7a45'),

  // 8. 日落金
  gold: generateTheme('日落金', '#faad14', '#ffc53d'),

  // 9. 极光绿
  aurora: generateTheme('极光绿', '#7cb305', '#a0d911'),
};
