export const DEFAULT_SITE_URL = "https://creeper32767.github.io";

/**
 * 规范化站点 URL：保留 path，去掉查询串、hash 与末尾斜杠
 * @param {string} value
 */
function normalizeSiteUrl(value) {
  const url = new URL(value);
  const path = url.pathname.replace(/\/+$/, "");
  return `${url.origin}${path}`;
}

/**
 * 当前部署的站点 URL（用于 sitemap / robots）
 * 优先级：SITE_URL > NUXT_PUBLIC_SITE_URL > Netlify URL > Cloudflare CF_PAGES_URL > GitHub Pages
 * @param {NodeJS.ProcessEnv} [env]
 */
export function resolveSiteUrl(env = process.env) {
  const candidate =
    env.SITE_URL ||
    env.NUXT_PUBLIC_SITE_URL ||
    env.URL ||
    env.CF_PAGES_URL ||
    DEFAULT_SITE_URL;

  try {
    return normalizeSiteUrl(candidate);
  } catch {
    console.warn(
      `[site-url] 无效的站点 URL "${candidate}"，回退到 ${DEFAULT_SITE_URL}。`,
    );
    return DEFAULT_SITE_URL;
  }
}

/**
 * canonical / hreflang / og:url 使用的站点 URL
 * 默认自规范化：CANONICAL_SITE_URL 未设置时回退到当前部署的 SITE_URL
 * @param {NodeJS.ProcessEnv} [env]
 */
export function resolveCanonicalSiteUrl(env = process.env) {
  const candidate = env.CANONICAL_SITE_URL;
  if (candidate) {
    try {
      return normalizeSiteUrl(candidate);
    } catch {
      console.warn(
        `[site-url] 无效的 CANONICAL_SITE_URL "${candidate}"，回退到 SITE_URL。`,
      );
    }
  }
  return resolveSiteUrl(env);
}
