import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

assert.equal(process.env.IAM_DISPOSABLE_QA, 'yes');
process.env.OIDC_REDIS_PREFIX = 'iam:oidc:test:' + randomUUID();
const { RedisAdapter, cache, ready, close } = await import('../identity/redis.mjs');
try {
  assert.equal(await ready(), true);
  const session = new RedisAdapter('Session');
  const code = new RedisAdapter('AuthorizationCode');
  const access = new RedisAdapter('AccessToken');
  const device = new RedisAdapter('DeviceCode');
  await session.upsert('old', { uid: 'u' }, 30);
  await session.upsert('new', { uid: 'u', rotated: true }, 30);
  await session.destroy('old');
  assert.equal((await session.findByUid('u')).rotated, true);
  await session.upsert('new', { uid: 'v' }, 30);
  assert.equal(await session.findByUid('u'), undefined);
  await session.destroy('new');
  assert.equal(await session.findByUid('v'), undefined);

  await code.upsert('c', { grantId: 'g', empty: [] }, 30);
  await access.upsert('a', { grantId: 'g' }, 30);
  await device.upsert('d', { grantId: 'g', userCode: 'entry' }, 30);
  assert.equal((await device.findByUserCode('entry')).grantId, 'g');
  const results = await Promise.allSettled(Array.from({ length: 64 }, () => code.consume('c')));
  assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1);
  assert.equal(results.filter((x) => x.reason?.error === 'invalid_grant').length, 63);
  const consumed = await code.find('c');
  assert.ok(consumed.consumed > 0);
  assert.deepEqual(consumed.empty, []);
  await access.revokeByGrantId('g');
  assert.equal(await code.find('c'), undefined);
  assert.equal(await device.findByUserCode('entry'), undefined);
  assert.equal(await access.find('a'), undefined);
  await assert.rejects(() => code.consume('c'), { error: 'invalid_grant' });

  const pending = cache('pending');
  await pending.set('one', { value: true }, 10);
  const claims = await Promise.all(Array.from({ length: 64 }, () => pending.take('one')));
  assert.equal(claims.filter((x) => x?.value).length, 1);
  await session.upsert('expire', { uid: 's' }, 1);
  await pending.set('expire', { value: true }, 1);
  await sleep(1100);
  assert.equal(await session.findByUid('s'), undefined);
  assert.equal(await session.find('expire'), undefined);
  assert.equal(await pending.get('expire'), undefined);
  console.log(
    'Redis: session rotation, TTL, grant revocation, userCode, 64-way consume and GETDEL OK',
  );
} finally {
  close();
}
