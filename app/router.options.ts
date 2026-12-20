import type { RouterConfig } from "@nuxt/schema";

/** 读取 CSS 中为固定 Header 预留的滚动偏移（px） */
function getScrollPaddingTop(): number {
  if (typeof window === "undefined") return 0;
  const value = window.getComputedStyle(
    document.documentElement,
  ).scrollPaddingTop;
  return Number.parseFloat(value) || 0;
}

/** 把 URL hash 还原成 `#id`；Vue Router 会通过 getElementById 解析 ID 选择器 */
function hashSelector(hash: string): string {
  let id = hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    // 保留原始 hash，避免非法编码导致整段导航失败
  }
  return `#${id}`;
}

export default <RouterConfig>{
  scrollBehavior(to, from, savedPosition) {
    // hero 过渡进行中时禁用默认滚动恢复
    const busy =
      useState("hero-transition-phase", () => "idle").value !== "idle";
    if (busy) return false;

    if (savedPosition) return savedPosition;

    // hash 导航：滚动到目标元素，并为固定 Header 留出空间
    if (to.hash) {
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      return {
        el: hashSelector(to.hash),
        // Vue Router 会从元素位置中减去 top，这里传正数表示向下留出 Header 空间
        top: getScrollPaddingTop(),
        behavior: prefersReducedMotion ? "auto" : "smooth",
      };
    }

    return { top: 0 };
  },
};
