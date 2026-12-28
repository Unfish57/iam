import { generateKeyPairSync, randomBytes, createPrivateKey } from 'node:crypto';
import { mkdir, open, link, unlink } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const local = process.env.IAM_DISPOSABLE_QA === 'yes' ? 'qa.json' : 'local.json';
const file = process.env.OIDC_KEY_FILE
  ? resolve(process.env.OIDC_KEY_FILE)
  : process.env.IAM_COMPOSE === 'yes'
  ? '/home/node/.iam-secrets/local.json'
  : fileURLToPath(new URL('../.iam-secrets/' + local, import.meta.url));
const random = () => randomBytes(32).toString('hex');

// 先将完整密钥写入私有临时文件，再以无覆盖硬链接发布，防止两进程同时初始化。
export async function initialize() {
  if (process.env.OIDC_KEY_FILE) return load();
  await mkdir(dirname(file), { mode: 0o700, recursive: true });
  try {
    return await load();
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  const tmp = file + '.' + random();
  const handle = await open(tmp, 'wx', 0o600);
  try {
    const jwk = generateKeyPairSync('rsa', { modulusLength: 3072 }).privateKey.export({
      format: 'jwk',
    });
    const config = {
      jwk: { ...jwk, kid: random(), alg: 'RS256', use: 'sig' },
      cookie: random(),
      salt: random(),
      demo: random(),
      wms: random(),
    };
    await handle.writeFile(JSON.stringify(config));
    await handle.sync();
    try {
      await link(tmp, file);
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
  } finally {
    await handle.close();
    await unlink(tmp);
  }
  return load();
}
export async function load() {
  const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.mode & 0o077) throw Error('OIDC 密钥文件权限须为 600 或 400');
    const keys = JSON.parse(await handle.readFile('utf8'));
    if (
      !keys.jwk?.kid ||
      keys.jwk.alg !== 'RS256' ||
      ['salt', 'cookie', 'demo', 'wms'].some(
        (k) => typeof keys[k] !== 'string' || keys[k].length < 32,
      )
    )
      throw Error('OIDC 密钥配置不完整');
    const key = createPrivateKey({ key: keys.jwk, format: 'jwk' });
    if (key.asymmetricKeyType !== 'rsa' || key.asymmetricKeyDetails.modulusLength < 2048)
      throw Error('OIDC 签名密钥无效');
    return keys;
  } finally {
    await handle.close();
  }
}
