// 库存和出库单为只读样本。操作仅验证权限，不产生业务写入。
const stock = [
  ['A-01-03', '无线扫码枪', 186, 28],
  ['A-03-12', '热敏标签纸', 42, 30],
  ['B-02-06', '折叠周转箱', 320, 56],
  ['C-01-09', '防震包装袋', 98, 18],
];

export const warehouse = {
  code: 'wms',
  actions: [
    { path: 'stock', method: 'GET', label: '查询库存', key: 'wms:stock:read' },
    {
      path: 'pick',
      method: 'POST',
      label: '执行拣货',
      key: 'wms:outbound:pick',
      run: (_, reply) => reply({ message: '拣货权限校验通过，模拟拣货 28 件。库存未变动。' }),
    },
    {
      path: 'approve',
      method: 'POST',
      label: '复核出库',
      key: 'wms:outbound:approve',
      run: (_, reply) => reply({ message: '复核权限校验通过，模拟出库单已通过复核。未实际发货。' }),
    },
  ],
  data: () => ({ stock }),
};
