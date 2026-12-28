// 仅复制仓库中明确列出的许可文件，不将开发环境配置带入静态资源。
const fs = require('node:fs');
const path = require('node:path');
for (const name of ['LICENSE', 'THIRD_PARTY_NOTICES.md', 'LICENSES']) {
  fs.cpSync(path.resolve(__dirname, '../..', name), path.resolve(__dirname, '../dist', name), {
    recursive: true,
  });
}
