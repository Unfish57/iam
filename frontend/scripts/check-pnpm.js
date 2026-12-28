// 校验是否使用pnpm
if (!/pnpm/.test(process.env.npm_execpath || '')) {
  console.error('❌ 请使用 pnpm 安装依赖！');
  process.exit(1);
}
