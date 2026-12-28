// https://umijs.org/config/
import { defineConfig } from '@umijs/max';

import defaultSettings from './defaultSettings';
import proxy from './proxy';
import routes from '../routes';

export default defineConfig({
  hash: true,
  // 保留 React Router 7 的子路径导出，避免目录别名覆盖 react-router/dom。
  chainWebpack(config) {
    config.resolve.alias.delete('react-router');
  },
  favicons: ['/favicon.ico?v=iam-shield'],
  routes,
  theme: {
    'root-entry-name': 'variable',
  },
  ignoreMomentLocale: true,
  proxy: proxy['dev'],
  fastRefresh: true,
  //============== 以下都是max的插件配置 ===============
  /**
   * @name 数据流插件
   * @@doc https://umijs.org/docs/max/data-flow
   */
  model: {},
  initialState: {},
  title: 'IAM 应用管理平台',
  layout: {
    locale: false,
    ...defaultSettings,
  },
  locale: {
    // default zh-CN
    default: 'zh-CN',
    antd: true,
    // 与控制台内置中文文案保持一致，避免组件根据浏览器语言单独切换。
    baseNavigator: false,
  },
  moment2dayjs: {
    preset: 'antd',
    plugins: ['duration'],
  },
  antd: {},
  request: {
    configProvider: {},
  },
  /**
   * @name 权限插件
   * @description 基于 initialState 的权限插件，必须先打开 initialState
   * @doc https://umijs.org/docs/max/access
   */
  access: {},
  headScripts: [{ src: '/scripts/loading.js', async: true }],
  mfsu: {
    strategy: 'normal',
  },
  esbuildMinifyIIFE: true,
  define: {
    IAM_AES_KEY: process.env.IAM_AES_KEY || 'IamLocalDemoKey1',
    IAM_AES_IV: process.env.IAM_AES_IV || 'IamLocalDemoIv01',
    RUNTIME_ENV: 'local',
    API_PATH: '',
    API_PATH_BY_HOST: {},
  },
});
