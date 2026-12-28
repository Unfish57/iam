import { createClient } from 'redis';
import { errors } from 'oidc-provider';

const qa = process.env.IAM_DISPOSABLE_QA === 'yes';
const prefix = process.env.OIDC_REDIS_PREFIX || 'iam:oidc:' + (qa ? 'qa' : 'local') + ':v1';
if (!/^[\w:-]+$/.test(prefix)) throw Error('OIDC_REDIS_PREFIX 格式无效');

const redis = createClient({
  url: process.env.OIDC_REDIS_URL || 'redis://127.0.0.1:' + (qa ? 26389 : 16389),
  disableOfflineQueue: true,
  commandsQueueMaxLength: 4096,
  commandOptions: { timeout: 1500 },
  socket: { connectTimeout: 1500 },
});
let offline = false;
redis.on('error', () => {
  if (!offline) console.error('OIDC Redis 暂不可用');
  offline = true;
});
redis.on('ready', () => {
  if (offline) console.info('OIDC Redis 已恢复');
  offline = false;
});
// 在启动时留出首次连接时间。Redis 断开时不排队重放命令，也不回退到本地状态。
await Promise.race([
  redis.connect().catch(() => false),
  new Promise((resolve) => setTimeout(resolve, 1600).unref()),
]);

export async function ready() {
  if (!redis.isReady) return false;
  try {
    return (await redis.ping()) === 'PONG';
  } catch {
    return false;
  }
}
export function close() {
  if (redis.isOpen) redis.destroy();
}

function ttl(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) throw Error('OIDC 存储需要有效期');
  return Math.ceil(seconds);
}

const parse = (value) => (value === null ? undefined : JSON.parse(value));

// 每个客户端单独命名。回调交易通过 GETDEL 单次领取，跨实例操作也不能重复取出。
export function cache(namespace) {
  if (!/^[\w:-]+$/.test(namespace)) throw Error('缺少缓存命名空间');
  const key = (id) => prefix + ':cache:' + namespace + ':' + encodeURIComponent(id);
  return {
    async get(id) {
      if (id) return parse(await redis.get(key(id)));
    },
    async set(id, value, seconds) {
      if (!id) throw Error('缺少会话标识');
      await redis.set(key(id), JSON.stringify(value), { EX: ttl(seconds) });
    },
    async drop(id) {
      if (id) await redis.del(key(id));
    },
    async take(id) {
      if (id) return parse(await redis.getDel(key(id)));
    },
  };
}

// 索引值指向完整模型键。过期会话轮换 ID 后，清理旧记录不能删除新会话的同名索引。
const unlink = `
local function unlinkModel(key)
  local index = redis.call('HGET', key, 'index')
  if index and index ~= '' and redis.call('GET', index) == key then
    redis.call('DEL', index)
  end
  local grant = redis.call('HGET', key, 'grant')
  if grant and grant ~= '' then redis.call('SREM', grant, key) end
end
`;

const upsert =
  unlink +
  `
local key = KEYS[1]
local payload, lifetime, index, grant = unpack(ARGV)
unlinkModel(key)
redis.call('HSET', key, 'payload', payload, 'index', index, 'grant', grant)
redis.call('EXPIRE', key, lifetime)
if index ~= '' then redis.call('SET', index, key, 'EX', lifetime) end
if grant ~= '' then
  redis.call('SADD', grant, key)
  if redis.call('TTL', grant) <= tonumber(lifetime) then
    redis.call('EXPIRE', grant, lifetime)
  end
end
`;

const revoke =
  unlink +
  `
local group = KEYS[1]
for _, key in ipairs(redis.call('SMEMBERS', group)) do
  if redis.call('HGET', key, 'grant') == group then
    unlinkModel(key)
    redis.call('DEL', key)
  end
end
redis.call('DEL', group)
`;

// 使用独立字段记录消费时间，避免 JSON 往返时改变协议中的空数组或空对象。
const consume = `
if redis.call('EXISTS', KEYS[1]) == 0 then return 0 end
return redis.call('HSETNX', KEYS[1], 'consumed', redis.call('TIME')[1])
`;

const tokenModels = new Set([
  'AccessToken',
  'AuthorizationCode',
  'RefreshToken',
  'DeviceCode',
  'BackchannelAuthenticationRequest',
  'PreAuthorizedCode',
]);
const groupKey = (id) => prefix + ':grant:' + id;
const evalForKey = (script, key, args = []) => redis.eval(script, { keys: [key], arguments: args });

function unpack(row) {
  if (!row?.[0]) return;
  const payload = JSON.parse(row[0]);
  if (row[1]) payload.consumed = Number(row[1]);
  return payload;
}

export class RedisAdapter {
  constructor(model) {
    this.model = model;
    this.base = prefix + ':model:' + model + ':';
  }

  async upsert(id, payload, expiresIn) {
    const index =
      this.model === 'Session' && payload.uid
        ? this.base + 'uid:' + payload.uid
        : payload.userCode
        ? this.base + 'code:' + payload.userCode
        : '';
    const grant = tokenModels.has(this.model) && payload.grantId ? groupKey(payload.grantId) : '';
    await evalForKey(upsert, this.base + 'id:' + id, [
      JSON.stringify(payload),
      String(ttl(expiresIn)),
      index,
      grant,
    ]);
  }

  async find(id) {
    return unpack(await redis.hmGet(this.base + 'id:' + id, ['payload', 'consumed']));
  }

  async byIndex(index) {
    return unpack(
      await evalForKey(
        `
      local key = redis.call('GET', KEYS[1])
      if key then return redis.call('HMGET', key, 'payload', 'consumed') end
    `,
        this.base + index,
      ),
    );
  }

  findByUid(uid) {
    return this.byIndex('uid:' + uid);
  }
  findByUserCode(code) {
    return this.byIndex('code:' + code);
  }

  async consume(id) {
    if (!(await evalForKey(consume, this.base + 'id:' + id))) {
      throw new errors.InvalidGrant('expired or already consumed');
    }
  }

  async destroy(id) {
    await evalForKey(
      unlink + 'unlinkModel(KEYS[1]) redis.call("DEL", KEYS[1])',
      this.base + 'id:' + id,
    );
  }

  async revokeByGrantId(id) {
    await evalForKey(revoke, groupKey(id));
  }
}
