import CryptoJS from 'crypto-js';

import { message } from 'antd';

const AES_KEY = CryptoJS.enc.Utf8.parse(IAM_AES_KEY);
const AES_IV = CryptoJS.enc.Utf8.parse(IAM_AES_IV);

// 账号密码加密
export const getEncrypted = (str) => {
  const srcs = CryptoJS.enc.Utf8.parse(str);
  const encrypted = CryptoJS.AES.encrypt(srcs, AES_KEY, {
    iv: AES_IV,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });
  const result = encrypted.toString();
  return result;
};

// 错误消息池
const errorMessageTask = [];

// 过滤重复报错
export const showMessage = (msg) => {
  if (errorMessageTask.includes(msg)) return;
  errorMessageTask.push(msg);
  message.error(msg).then(() => {
    const index = errorMessageTask.indexOf(msg);
    errorMessageTask.splice(index, 1);
  });
};
