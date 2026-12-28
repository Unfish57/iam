import { history } from '@umijs/max';
import { Button, Result } from 'antd';

const NoFoundPage = () => {
  const SubTitle = (
    <>
      <p>此页面不存在或者该用户没有此页面权限</p>
      <p>如无此页面权限请联系管理员开通权限</p>
    </>
  );

  return (
    <Result
      status="404"
      title="404 Not Found"
      subTitle={SubTitle}
      extra={
        <Button type="primary" onClick={() => history.push('/')}>
          返回首页
        </Button>
      }
    />
  );
};

export default NoFoundPage;
