import { DefaultFooter } from '@ant-design/pro-components';

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <DefaultFooter
      style={{
        background: 'none',
      }}
      copyright={`${currentYear} IAM 应用管理平台`}
    />
  );
};

export default Footer;
