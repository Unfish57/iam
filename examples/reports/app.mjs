const reports = [
  ['2026-10', 182, 36400],
  ['2026-11', 216, 45360],
  ['2026-12', 249, 54780],
];

function download(res) {
  res.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="sales.csv"',
  });
  res.end('\uFEFF月份,订单数,销售额（元）\r\n' + reports.map((row) => row.join(',')).join('\r\n'));
}

export const sales = {
  code: 'demo',
  actions: [
    { path: 'report', method: 'GET', label: '查询报表', key: 'demo:report:read' },
    { path: 'export', method: 'GET', label: '导出 CSV', key: 'demo:report:export', run: download },
  ],
  data: (can) => ({ reports, canExport: can('demo:report:export') }),
};
