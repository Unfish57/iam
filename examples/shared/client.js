const el = (id) => document.getElementById(id);
const wms = location.pathname === '/wms/';
const root = wms ? '/wms/' : '/demo/';
const fmt = (n) => n.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
document.body.classList.toggle('wms', wms);
el('icon').src = wms ? '/icons/warehouse.svg' : '/icons/sales.svg';
document.title = el('brand').textContent = wms ? 'WMS 仓储管理' : '销售报表';
el('kicker').textContent = wms ? 'WAREHOUSE / 01' : 'SALES / Q4';
el('title').textContent = wms ? '库存与出库' : '季度销售概览';
el('context').textContent = wms ? '杭州中心仓 · 演示库存' : '2026 年 10 月 – 12 月 · 演示数据';
el('login').href = '/user/login?redirect_uri=' + encodeURIComponent(root);
el('chartTitle').textContent = wms ? '各库位库存' : '月度趋势';
el('detail').textContent = wms ? '库存明细' : '销售明细';
el('task').hidden = !wms;
el('note').hidden = wms;
const metrics = wms ? ['在库数量', '预留数量'] : ['销售额', '订单数'];
metrics.forEach((name, i) => el('metric').add(new Option(name, i)));
function item(tag, text, parent, cls = '') {
  const child = document.createElement(tag);
  child.textContent = text;
  child.className = cls;
  parent.append(child);
  return child;
}

function clear() {
  el('panel').hidden = true;
  el('export').hidden = true;
  el('identity').textContent = '';
  el('result').textContent = '';
}
window.addEventListener('storage', (event) => {
  if (event.key === 'access_token' || event.key === null) location.reload();
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});

async function request(path, method = 'GET') {
  const token = localStorage.getItem('access_token');
  const r = await fetch(root + path, {
    method,
    headers: token ? { Authorization: 'Bearer ' + token } : {},
  });
  if (r.status === 401) {
    clear();
    location.replace(el('login').href);
    return;
  }
  if (!r.ok) throw Error(r.status + ' · ' + (await r.json()).message);
  return r;
}
function fail(err) {
  clear();
  el('message').textContent = err.message;
  el('login').hidden = false;
}
function render(data) {
  const { name, roles, appCode, grants, stock, reports, canExport } = data;
  el('identity').textContent = el('user').textContent = name;
  el('role').textContent = roles.join('、');
  el('code').textContent = appCode;
  el('grants').replaceChildren();
  for (const { label, key, allowed } of grants) {
    const group = item('div', '', el('grants'), 'grant');
    const line = item('div', label, group, 'row');
    item('b', allowed ? '已授权' : '未授权', line, allowed ? 'badge' : 'badge off');
    item('code', key, group);
  }
  if (wms) {
    for (const id of ['pick', 'approve']) {
      el(id).disabled = !grants.some((g) => g.key === 'wms:outbound:' + id && g.allowed);
    }
  } else {
    el('export').hidden = !canExport;
    el('policy').textContent = canExport
      ? '可下载本季度全部月度明细。下载前服务端将再次核验导出权限。'
      : '当前账号只能在线查看。导出需额外授予 demo:report:export 权限。';
  }
  const rows = wms ? stock : reports;
  const sum = (i) => rows.reduce((s, row) => s + row[i], 0);
  const cards = wms
    ? [
        ['在库总量', fmt(sum(2)) + ' 件'],
        ['已预留', fmt(sum(3)) + ' 件'],
        ['可用库存', fmt(sum(2) - sum(3)) + ' 件'],
      ]
    : [
        ['季度销售额', '¥' + fmt(sum(2))],
        ['订单总数', fmt(sum(1)) + ' 笔'],
        ['平均客单价', '¥' + fmt(sum(2) / sum(1))],
      ];
  el('summary').replaceChildren();
  for (const [label, value] of cards) {
    const card = item('article', '', el('summary'));
    item('span', label, card);
    item('strong', value, card);
  }
  const draw = () => {
    const index = wms ? 2 + el('metric').selectedIndex : 2 - el('metric').selectedIndex;
    const max = Math.max(...rows.map((row) => row[index]), 1);
    el('chart').replaceChildren();
    for (const row of rows) {
      const line = item('div', '', el('chart'), 'bar');
      item('span', wms ? row[1] : row[0].slice(5) + ' 月', line);
      const bar = item('progress', '', line);
      bar.max = max;
      bar.value = row[index];
      bar.setAttribute('aria-label', row[0]);
      item('strong', (!wms && index === 2 ? '¥' : '') + fmt(row[index]), line);
    }
  };
  el('metric').onchange = draw;
  draw();
  const head = document.querySelector('thead'),
    body = document.querySelector('tbody');
  head.replaceChildren();
  body.replaceChildren();
  const tr = head.insertRow();
  for (const label of wms
    ? ['库位', '物料', '在库', '预留', '可用']
    : ['月份', '订单数', '销售额', '环比']) {
    item('th', label, tr);
  }
  rows.forEach((row, i) => {
    const line = body.insertRow();
    const growth = i ? (row[2] / rows[i - 1][2] - 1) * 100 : null;
    const values = wms
      ? [...row, row[2] - row[3]]
      : [
          row[0],
          row[1],
          '¥' + fmt(row[2]),
          i ? (growth > 0 ? '+' : '') + growth.toFixed(1) + '%' : '—',
        ];
    for (const value of values) line.insertCell().textContent = value;
  });
  el('message').textContent = '';
  el('login').hidden = true;
  el('panel').hidden = false;
}
async function load() {
  el('reload').disabled = true;
  el('result').textContent = '';
  try {
    const r = await request(wms ? 'stock' : 'report');
    if (r) render(await r.json());
  } catch (e) {
    fail(e);
  } finally {
    el('reload').disabled = false;
  }
}
el('reload').onclick = load;
el('export').onclick = async () => {
  try {
    const r = await request('export');
    if (!r) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await r.blob());
    link.download = 'sales.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } catch (e) {
    fail(e);
  }
};
for (const id of ['pick', 'approve']) {
  el(id).onclick = async () => {
    try {
      const r = await request(id, 'POST');
      if (r) el('result').textContent = (await r.json()).message;
    } catch (e) {
      fail(e);
    }
  };
}
load();
