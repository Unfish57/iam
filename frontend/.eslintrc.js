module.exports = {
  extends: [
    //内置规则 https://github.com/umijs/umi/blob/master/packages/lint/src/config/eslint/index.ts
    require.resolve('@umijs/lint/dist/config/eslint'),
    'eslint:recommended',
  ],
  globals: {
    IAM_AES_KEY: 'readonly',
    IAM_AES_IV: 'readonly',
    page: true,
    REACT_APP_ENV: true,
    API_PATH: true,
    API_PATH_BY_HOST: true,
    RUNTIME_ENV: true,
    feishuAppid: true,
    tt: true,
    h5sdk: true,
  },
  rules: {
    'react-hooks/exhaustive-deps': 'off', // use-hook依赖检查
  },
};
