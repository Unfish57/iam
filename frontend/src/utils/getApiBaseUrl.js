/**
 * 按当前页面域名选择 API 基地址；未命中时使用构建时注入的 API_PATH。
 * 各环境在 config 中配置 API_PATH_BY_HOST。
 */
export function getApiBaseUrl() {
  if (typeof window === 'undefined') {
    return API_PATH;
  }
  const host = window.location.hostname;
  const map = API_PATH_BY_HOST;
  if (map && typeof map === 'object' && map[host]) {
    return map[host];
  }
  return API_PATH;
}
