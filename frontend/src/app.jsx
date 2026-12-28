import { history } from '@umijs/max';
import { useState, useContext } from 'react';

import Actions from '@/components/Actions';
import SwitchTheme from '@/components/Actions/SwitchTheme';
import { getUserInfo } from './services/session';
import Footer from '@/components/Footer';
import { requestConfig } from './requestConfig';
import defaultSettings from '../config/defaultSettings';
import { PageEnum } from './enums/pagesEnums';

import { App, ConfigProvider, Space, Tag, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import HeaderTitle from './components/HeaderTitle';
import { ThemeProvider, useTheme } from '@/components/Layout/ThemeContext';
import './global.less';
import { ProField, ProFormSelect, ProProvider } from '@ant-design/pro-components';

import { logout } from './services/system/auth';

dayjs.locale('zh-cn');
// 如果currentUser为空对象则会重定向到登录页
export async function getInitialState() {
  const fetchUserInfo = async () => {
    try {
      const response = await getUserInfo({
        skipErrorHandler: true,
        params: {
          appCode: 'iam',
        },
      });
      return {
        ...response.user,
        permissions: response.permissions,
        roles: response.roles,
      };
    } catch (error) {
      history.push(PageEnum.LOGIN);
    }
    return undefined;
  };
  // 如果不是登录页面，执行
  const { location } = history;
  if (!PageEnum.WHITE_LIST.includes(location.pathname)) {
    const currentUser = await fetchUserInfo();
    return {
      fetchUserInfo,
      currentUser,
      settings: defaultSettings,
    };
  }
  return {
    fetchUserInfo,
    settings: defaultSettings,
  };
}

// ProLayout 支持的api https://procomponents.ant.design/components/layout
export const layout = function useLayout({ initialState }) {
  const [collapsed, setCollapsed] = useState(true);
  const { themeConfig } = useTheme();

  document.body.classList.toggle('dark', themeConfig.algorithm === theme.darkAlgorithm);

  return {
    actionsRender: () =>
      [
        RUNTIME_ENV !== 'production' && <Tag color="error">测试环境</Tag>,
        <SwitchTheme key="switchTheme" />,
        <Actions key="actions" />,
      ].filter(Boolean),
    contentStyle: {
      padding: 24,
      flex: 1,
    },
    onPageChange: () => {
      const { location } = history;
      // 如果没有登录，重定向到 login
      if (!initialState?.currentUser && !PageEnum.WHITE_LIST.includes(location.pathname)) {
        history.push(PageEnum.LOGIN);
      }
    },
    bgLayoutImgList: [],
    links: [],
    collapsed,
    onCollapse: setCollapsed,
    footerRender: () => <Footer />,
    headerTitleRender: (logo, title) => {
      return (
        <Space
          style={{
            width: collapsed ? 49 : 241,
            overflow: 'hidden',
            height: '56px',
            borderRight: '1px solid rgba(5,5,5,0.06)',
          }}
        >
          <img
            src={require('@/assets/images/logo.png')}
            alt=""
            style={{ marginRight: collapsed ? 10 : 0 }}
          />
          {title}
        </Space>
      );
    },
    headerContentRender: () => {
      return (
        <Space>
          <HeaderTitle />
        </Space>
      );
    },
    pageTitleRender: (props, defaultPageTitle, { pageName }) => {
      if (pageName) {
        return `${pageName} - IAM 应用管理平台`;
      }

      return 'IAM 应用管理平台';
    },
    token: themeConfig,
    ...initialState?.settings,
  };
};

export async function onRouteChange({ location }) {
  if (location.pathname === '/user/logout') {
    // 即使会话已经过期，也返回登录页。
    await logout().catch(() => {});
    history.replace(`/user/login` + location.search);
  }
}

export const request = {
  ...requestConfig,
};

export function rootContainer(container) {
  const ThemeWrapper = () => {
    const { themeConfig } = useTheme();
    const values = useContext(ProProvider);

    return (
      <ConfigProvider locale={zhCN} theme={themeConfig}>
        <App>
          <ProProvider.Provider
            value={{
              ...values,
              valueTypeMap: {
                boolTag: {
                  render: (text, record) => {
                    return (
                      <Tag color={text ? 'success' : 'error'}>
                        <ProField text={text} mode="read" {...record} />
                      </Tag>
                    );
                  },
                  renderFormItem: (text, props) => <ProFormSelect noStyle {...props} />,
                },
              },
            }}
          >
            {container}
          </ProProvider.Provider>
        </App>
      </ConfigProvider>
    );
  };

  return (
    <ThemeProvider>
      <ThemeWrapper />
    </ThemeProvider>
  );
}
