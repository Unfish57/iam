import { LoginForm, ProFormCaptcha, ProFormText } from '@ant-design/pro-components';
import { UserOutlined, LockOutlined, PhoneOutlined } from '@ant-design/icons';
import { Helmet, useModel, history } from '@umijs/max';
import { Form, message, Space } from 'antd';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { getMobileCaptcha, login } from '@/services/system/auth';
import { clearSessionToken, setSessionToken } from '@/access';

import { createStyles } from 'antd-style';
import { getEncrypted } from '@/utils';

const useStyle = createStyles(({ css }) => {
  return {
    wrap: css`
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(
        236deg,
        rgba(255, 255, 255, 0.5) 0%,
        rgba(255, 205, 255, 0.5) 25%,
        rgba(121, 123, 252, 0.36) 46%,
        rgba(253, 207, 252, 0.5) 69%,
        rgba(255, 255, 255, 0.5) 100%
      );
      backdrop-filter: blur(12px);
      height: 100vh;
      box-sizing: border-box;
    `,
    title: css`
      font-size: 24px;
      font-weight: 600;
      color: #333;
      text-align: center;
      overflow: hidden;
      background-repeat: no-repeat;
      background-size: 100%;
      width: 280px;
      margin: 0 auto 0;
    `,
  };
});

const Login = () => {
  const { initialState, setInitialState } = useModel('@@initialState');
  const { styles } = useStyle();
  const [challenge, setChallenge] = useState(null);
  const local = ['127.0.0.1', 'localhost'].includes(window.location.hostname);
  const [form] = Form.useForm();
  const fetchUserInfo = async () => {
    const userInfo = await initialState?.fetchUserInfo?.();
    if (userInfo) {
      flushSync(() => {
        setInitialState((s) => ({
          ...s,
          currentUser: userInfo,
        }));
      });
    }
  };

  const handleGetCaptcha = async () => {
    const { username, password } = await form.validateFields(['username', 'password']);
    const res = await getMobileCaptcha({
      username: getEncrypted(username),
      password: getEncrypted(password),
    });
    if (username !== form.getFieldValue('username')) return;
    setChallenge({ username, uuid: res.data });
    form.setFields([{ name: 'code', errors: [] }]);
    message.success(`验证码已发送`);
  };

  const loginSuccess = async (token) => {
    const defaultLoginSuccessMessage = '登录成功！';
    setSessionToken(token);
    message.success(defaultLoginSuccessMessage);
    await fetchUserInfo();
    const urlParams = new URL(window.location.href).searchParams;
    const path = urlParams.get('redirect_uri') || '/';
    const target = new URL(path, window.location.origin);
    // 示例应用由独立处理器提供，必须让浏览器重新请求页面。
    if (target.origin === location.origin && ['/demo/', '/wms/'].includes(target.pathname)) {
      window.location.replace(target.pathname);
      return;
    }
    history.push(
      target.origin === location.origin && !target.pathname.startsWith('//')
        ? target.pathname + target.search
        : '/',
    );
  };

  const handleSubmit = async (values) => {
    try {
      // 服务端校验一次即消费验证码，失败后也不能复用。
      if (!challenge?.uuid || challenge.username !== values.username) {
        form.setFields([{ name: 'code', errors: ['请先点击右侧「获取验证码」'] }]);
        return;
      }
      setChallenge(null);
      const response = await login({
        ...values,
        uuid: challenge.uuid,
        autoLogin: true,
        username: getEncrypted(values.username),
        password: getEncrypted(values.password),
      });
      if (response.code === 200) {
        await loginSuccess(response.data?.access_token);
      } else {
        clearSessionToken();
        message.error(response.msg);
      }
    } catch {
      form.setFields([{ name: 'code', value: '', errors: ['请重新获取验证码后再登录'] }]);
    }
  };

  return (
    <div className={styles.wrap}>
      <Helmet>
        <title>登录 - IAM</title>
      </Helmet>
      <div>
        <div className={styles.title}>
          <Space>
            <img
              style={{ width: 36, height: 36 }}
              src={require('@/assets/images/logo.png')}
              alt="IAM"
            />
            IAM
          </Space>
        </div>
        <LoginForm onFinish={handleSubmit} form={form}>
          <ProFormText
            name="username"
            fieldProps={{
              size: 'large',
              prefix: <UserOutlined />,
              onChange: () => setChallenge(null),
            }}
            placeholder="请输入帐号"
            rules={[{ required: true, message: '请输入帐号！' }]}
          />
          <ProFormText.Password
            name="password"
            fieldProps={{ size: 'large', prefix: <LockOutlined /> }}
            placeholder="请输入密码"
            rules={[{ required: true, whitespace: true }]}
          />
          <ProFormCaptcha
            name="code"
            placeholder="请输入验证码"
            extra={
              <span role="status" style={{ color: '#34405c' }}>
                {challenge
                  ? local
                    ? '本地模拟码为 123456，请在 5 分钟内登录。'
                    : '请填写最新收到的验证码。'
                  : '请先点击右侧「获取验证码」，再填写验证码。'}
              </span>
            }
            fieldProps={{ size: 'large', prefix: <PhoneOutlined /> }}
            captchaProps={{ size: 'large' }}
            rules={[{ required: true, message: '请输入验证码！' }]}
            onGetCaptcha={handleGetCaptcha}
          />
        </LoginForm>
      </div>
    </div>
  );
};

export default Login;
