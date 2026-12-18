// 旧版带语言前缀的作品集子路由（如 /en/portfolio/poems）已改为 no_prefix，
// 因此在 SSR / 客户端导航时把旧地址重定向到新的无前缀地址
// 注意：/en/portfolio 等索引页仍然有效
const legacyPortfolioPath = /^\/(en|ja|zh-TW)\/portfolio(\/.+)$/;

export default defineNuxtRouteMiddleware((to) => {
  const match = to.path.match(legacyPortfolioPath);
  if (!match?.[2]) return;

  // 去掉末尾斜杠后为空说明是 /<locale>/portfolio/，属于索引页
  const suffix = (match[2] ?? "").replace(/\/+$/, "");
  if (!suffix) return;

  return navigateTo(
    { path: `/portfolio${suffix}`, query: to.query, hash: to.hash },
    { redirectCode: 301 },
  );
});
