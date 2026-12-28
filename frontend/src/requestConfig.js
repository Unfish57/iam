/**
 * @name request 配置，可以配置错误处理
 * 它基于 axios 和 ahooks 的 useRequest 提供了一套统一的网络请求和错误处理方案。
 * @doc https://umijs.org/docs/max/request#配置
 */
import { showMessage } from '@/utils';
import { HttpResult } from './enums/httpEnum';
import { history } from '@umijs/max';
import { message } from 'antd';
import { clearSessionToken } from './access';
import { getApiBaseUrl } from '@/utils/getApiBaseUrl';

const requestBaseConfig = {
  timeout: 30000,
  baseURL: getApiBaseUrl(),
  header: {},
};

// JSON 接口和受保护的二进制资源使用同一套会话失效处理。
export function redirectExpiredSession() {
  clearSessionToken();
  if (window.location.pathname !== '/user/login') {
    const destination = window.location.pathname + window.location.search;
    history.push('/user/login?redirect_uri=' + encodeURIComponent(destination));
  }
}

const requestConfig = {
  ...requestBaseConfig,
  errorConfig: {
    errorHandler(error, opts) {
      if (opts?.skipErrorHandler) throw error;
      if (error.name === 'BizError') {
        const errorInfo = error.info;
        if (errorInfo) {
          const { errorMessage, errorCode } = errorInfo;
          message.open({
            content: errorMessage,
            type: 'error',
          });
          if (errorCode === HttpResult.TIMEOUT) {
            redirectExpiredSession();
          }
        }
      } else if (error.response) {
        // Axios 的错误
        // 请求成功发出且服务器也响应了状态码，但状态代码超出了 2xx 的范围
        const msg = error.response.data?.msg || error.response.data?.error;
        if (msg) {
          message.error(msg);
        } else {
          message.error(`Response status:${error.response.status}`);
        }
        if (error.response.status === HttpResult.TIMEOUT) {
          redirectExpiredSession();
        }
      } else if (error.request) {
        // 请求已经成功发起，但没有收到响应
        // \`error.request\` 在浏览器中是 XMLHttpRequest 的实例，
        // 而在node.js中是 http.ClientRequest 的实例
        message.error('None response! Please retry.');
      } else {
        // 发送请求时出了点问题
        message.error('Request error, please retry.');
      }
    },
  },

  // 请求拦截
  requestInterceptors: [
    (config) => {
      try {
        if (!config.headers.authorization && localStorage.getItem('access_token')) {
          config.headers.Authorization = `Bearer ${localStorage.getItem('access_token')}`;
        }

        // 处理GET请求参数，支持重复参数名
        if (config.params && config.method?.toUpperCase() === 'GET') {
          if (
            config.params.current !== undefined &&
            config.params.current !== null &&
            (config.params.pageNum === undefined || config.params.pageNum === null)
          ) {
            config.params.pageNum = config.params.current;
            delete config.params.current;
          }
          const processedParams = {};
          const queryParams = [];

          for (let k in config.params) {
            if (Object.prototype.hasOwnProperty.call(config.params, k)) {
              const value = config.params[k];

              if (typeof value === 'string') {
                // 字符串参数去除空格
                const trimmedValue = value.trim();
                if (trimmedValue !== '') {
                  processedParams[k] = trimmedValue;
                }
              } else if (Array.isArray(value)) {
                // 数组参数，转换为重复参数名
                const filteredArray = value.filter((item) => {
                  if (typeof item === 'string') {
                    const trimmed = item.trim();
                    return trimmed !== '';
                  }
                  return item !== null && item !== undefined;
                });
                if (filteredArray.length > 0) {
                  // 将数组转换为重复参数名
                  filteredArray.forEach((item) => {
                    queryParams.push(`${encodeURIComponent(k)}=${encodeURIComponent(item)}`);
                  });
                }
              } else if (value !== null && value !== undefined) {
                // 其他类型参数直接保留
                processedParams[k] = value;
              }
            }
          }

          // 日期参数名含方括号，使用 URLSearchParams 编码，避免网关或 Tomcat 拒绝原始括号。
          if (
            queryParams.length > 0 ||
            Object.keys(processedParams).some((key) => key.includes('['))
          ) {
            // 将普通参数转换为查询字符串
            const normalParams = new URLSearchParams(processedParams).toString();
            const duplicateParams = queryParams.join('&');

            // 构建完整的查询字符串
            const fullQueryString = normalParams
              ? `${normalParams}&${duplicateParams}`
              : duplicateParams;

            // 将查询字符串附加到URL
            const separator = config.url.includes('?') ? '&' : '?';
            config.url = `${config.url}${separator}${fullQueryString}`;

            // 清空params，因为已经手动添加到URL中
            config.params = {};
          } else {
            // 没有重复参数名，使用正常的params处理
            config.params = processedParams;
          }
        } else if (config.params) {
          // 非GET请求的参数处理
          for (let k in config.params) {
            if (Object.prototype.hasOwnProperty.call(config.params, k)) {
              if (typeof config.params[k] === 'string') {
                config.params[k] = config.params[k].trim();
                if (config.params[k] === '') {
                  delete config.params[k];
                }
              }
            }
          }
        }

        if (config.data) {
          for (let k in config.data) {
            if (Object.prototype.hasOwnProperty.call(config.data, k)) {
              if (typeof config.data[k] === 'string') {
                config.data[k] = config.data[k].trim();
              }
            }
          }
        }
        return config;
      } catch (error) {
        showMessage(error.message);
      }
    },
  ],

  // 响应拦截
  responseInterceptors: [
    (response) => {
      response.data.success =
        response.data?.code === HttpResult.SUCCESS || response.data?.code === '10000';
      if (!response.data.success) {
        const error = {};
        const { code, msg, data } = response.data;
        error.name = 'BizError';
        error.info = { errorCode: code, errorMessage: msg, data };
        return Promise.reject(error);
      }
      return response;
    },
  ],
};

export { requestConfig };
