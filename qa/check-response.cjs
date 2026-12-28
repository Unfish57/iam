const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

// 仅头像读取允许无内容或二进制响应。上传、删除和其他管理 API 必须满足 JSON 契约。
async function checkResponse(response) {
  const pathname = new URL(response.url()).pathname;
  if (!pathname.includes('/api/')) return;
  const method = response.request().method();
  const status = response.status();
  const type = response.headers()['content-type']?.split(';')[0].trim().toLowerCase();
  if (method === 'GET' && pathname.endsWith('/api/v1/system/user/profile/avatar')) {
    if (status === 204) return;
    if (status === 200 && type === 'image/png') {
      const content = await response.body();
      if (content.subarray(0, pngSignature.length).equals(pngSignature)) return;
    }
  } else if (status === 200 && type === 'application/json') {
    const result = await response.json();
    if (Number(result.code) === 200) return;
    throw Error(`${method} ${pathname} 业务码 ${result.code}`);
  }
  throw Error(`${method} ${pathname} HTTP ${status} ${type || ''}`);
}

function watchPage(page) {
  const fail = (error) => {
    process.exitCode = 1;
    console.error('ERROR', error.message);
  };
  page.on('pageerror', fail);
  page.on('response', (response) => checkResponse(response).catch(fail));
}

module.exports = { watchPage, checkResponse };
