import { useEffect, useState } from 'react';
import { Link } from '@umijs/max';
import { Alert, Button, Card, Empty, Input, Select, Space, Spin, Tag, Typography } from 'antd';
import {
  AppstoreOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  KeyOutlined,
  LoginOutlined,
  ReloadOutlined,
  SearchOutlined,
  TeamOutlined,
  WarningOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { getConsole, explainPermission, belongsToApp } from '@/services/system/console';
import styles from './index.less';

const { Text } = Typography;
const examples = {
  demo: ['reader', 'demo:report:export', 18085],
  wms: ['warehouse', 'wms:outbound:approve', 18086],
};

function Decision({ result }) {
  const rows = [
    {
      key: '账号状态',
      pass: result.enabled,
      sources: [result.enabled ? '账号正常' : '账号已停用'],
    },
    {
      key: '应用状态',
      pass: result.active,
      sources: [result.active ? '应用已启用' : '应用不可用'],
    },
    ...result.checks,
  ];
  return (
    <div data-testid="diagnosis-result" aria-live="polite">
      <Alert
        showIcon
        type={result.allowed ? 'success' : 'warning'}
        message={result.allowed ? '允许访问' : '拒绝访问'}
      />
      {rows.map((row) => (
        <div className={styles.step} key={row.key}>
          {row.pass ? (
            <CheckCircleFilled style={{ color: '#11946c' }} />
          ) : (
            <CloseCircleFilled style={{ color: '#d43838' }} />
          )}
          <div>
            <strong>{row.key}</strong>
            <Text type={row.pass ? 'secondary' : 'danger'}>
              {row.sources.join('、') || '缺少授权，请核对角色与菜单'}
            </Text>
          </div>
        </div>
      ))}
    </div>
  );
}

function Diagnose({ app, resources }) {
  const example = Object.hasOwn(examples, app.code) ? examples[app.code] : [];
  const [username, setUsername] = useState(example[0] || '');
  const [permission, setPermission] = useState(
    resources.find((r) => r.permission === example[1])?.permission || resources[0]?.permission,
  );
  const [result, setResult] = useState();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    setResult();
    try {
      const response = await explainPermission({
        username: username.trim(),
        app: app.code,
        permission,
      });
      setResult(response.data);
    } catch {
      setResult(null);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card
      title={
        <Space>
          <SearchOutlined />
          权限诊断
        </Space>
      }
      extra={<Tag>{app.code}</Tag>}
    >
      <div className={styles.query}>
        <Input
          aria-label="用户账号"
          data-testid="diagnose-username"
          prefix={<UserOutlined />}
          disabled={busy}
          value={username}
          placeholder="输入用户账号"
          onChange={(e) => {
            setUsername(e.target.value);
            setResult();
          }}
        />
        <Select
          aria-label="目标权限"
          data-testid="diagnose-permission"
          disabled={busy}
          value={permission}
          placeholder="选择权限"
          onChange={(v) => {
            setPermission(v);
            setResult();
          }}
          options={resources.map((r) => ({
            value: r.permission,
            label: r.name + ' · ' + r.permission,
          }))}
        />
        <Button
          data-testid="diagnose-submit"
          type="primary"
          onClick={run}
          loading={busy}
          disabled={!username.trim() || !permission}
        >
          开始诊断
        </Button>
      </div>
      {result ? (
        <Decision result={result} />
      ) : result === null ? (
        <Alert type="error" message="诊断失败，请检查账号和应用配置。" />
      ) : (
        <div className={styles.hint}>
          <KeyOutlined />
          <strong>追踪用户的权限来源</strong>
          <Text type="secondary">确认账号和操作，查看访问条件及授权角色。</Text>
        </div>
      )}
    </Card>
  );
}

function Application({ app, data }) {
  const roles = data.roles.filter((r) => r.code === app.code);
  const resources = data.resources.filter((r) => belongsToApp(r.permission, app.code));
  const port = examples[app.code]?.[2];
  const oidc =
    port && ['127.0.0.1', 'localhost'].includes(location.hostname)
      ? 'http://127.0.0.1:' + (port + (location.port === '28080' ? 10000 : 0)) + '/'
      : null;
  return (
    <div className={styles.panels}>
      <Card
        title={
          <Space>
            {app.name}
            <Tag color={String(app.status) === '1' ? 'green' : 'default'}>
              {String(app.status) === '1' ? '已启用' : '已停用'}
            </Tag>
          </Space>
        }
        extra={<Link to="/system/app">应用管理</Link>}
      >
        <div className={styles.row}>
          <Text type="secondary">应用编码</Text>
          <Text code copyable>
            {app.code}
          </Text>
        </div>
        <div className={styles.row}>
          <Text type="secondary">跳转地址</Text>
          <Text code>{app.url || '未配置'}</Text>
        </div>
        {oidc && (
          <div className={styles.row}>
            <Text type="secondary">跨站登录</Text>
            <a href={oidc} target="_blank" rel="noopener noreferrer">
              打开 OIDC 示例 ↗
            </a>
          </div>
        )}
        <div className={styles.heading}>
          <strong>应用角色 · {roles.length}</strong>
          <Link to="/system/role">角色管理</Link>
        </div>
        {roles.length === 0 && <Text type="secondary">尚未配置角色</Text>}
        {roles.map((r) => (
          <div className={styles.row} key={r.roleKey}>
            <span>
              {r.name} {String(r.status) !== '0' && <Tag>停用</Tag>}{' '}
              <Text type="secondary">{r.roleKey}</Text>
            </span>
            <Text>{r.members} 人</Text>
          </div>
        ))}
        <div className={styles.heading}>
          <strong>权限资源 · {resources.length}</strong>
          <Link to="/system/menu">菜单管理</Link>
        </div>
        {resources.length === 0 && <Text type="secondary">尚未配置权限资源</Text>}
        {resources.map((r) => (
          <div className={styles.row} key={r.id ?? r.permission}>
            <span>
              {r.name} {String(r.status) !== '0' && <Tag>停用</Tag>}
            </span>
            <Text code>{r.permission}</Text>
          </div>
        ))}
      </Card>
      <Diagnose app={app} resources={resources} />
    </div>
  );
}

export default function ConsolePage() {
  const [data, setData] = useState();
  const [selected, select] = useState();
  const [loading, setLoading] = useState(true);
  async function refresh() {
    setLoading(true);
    try {
      const response = await getConsole();
      setData(response.data);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  if (!data)
    return loading ? (
      <Spin />
    ) : (
      <Alert
        type="error"
        message="无法加载工作台，请检查管理员权限与服务状态。"
        action={<Button onClick={refresh}>重试</Button>}
      />
    );
  const { metrics, apps } = data;
  const app = apps.find((a) => a.code === selected) || apps[0];
  const stats = [
    ['账号总数', metrics.usersTotal, TeamOutlined, '#5146da', '/system/user'],
    ['应用数量', apps.length, AppstoreOutlined, '#08796e', '/system/app'],
    ['角色总数', metrics.rolesTotal, KeyOutlined, '#2464c4', '/system/role'],
    ['24 小时登录成功', metrics.logins, LoginOutlined, '#08796e', '/system/log/logininfor'],
    ['24 小时登录失败', metrics.failures, WarningOutlined, '#b45309', '/system/log/logininfor'],
  ];
  return (
    <main className={styles.page}>
      <div className={styles.head}>
        <h2>身份与访问概览</h2>
        <Button icon={<ReloadOutlined />} onClick={refresh} loading={loading}>
          刷新数据
        </Button>
      </div>
      <div className={styles.metrics}>
        {stats.map(([name, value, Icon, color, path]) => (
          <Link key={name} to={path}>
            <Card hoverable size="small">
              <div className={styles.metric}>
                <Icon style={{ color, background: color + '14' }} />
                <div>
                  <Text type="secondary">{name}</Text>
                  <strong>{value}</strong>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
      <div className={styles.head}>
        <h2>应用控制台</h2>
        {app && (
          <Select
            aria-label="选择应用"
            data-testid="console-app"
            className={styles.selector}
            value={app.code}
            onChange={select}
            options={apps.map((a) => ({ value: a.code, label: a.name + ' · ' + a.code }))}
          />
        )}
      </div>
      {app ? (
        <Application key={app.code} data={data} app={app} />
      ) : (
        <Empty description="尚未登记业务应用">
          <Link to="/system/app">前往应用管理</Link>
        </Empty>
      )}
    </main>
  );
}
