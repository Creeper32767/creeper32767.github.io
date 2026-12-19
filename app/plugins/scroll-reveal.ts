import type { Directive, DirectiveBinding } from "vue";

interface RevealOptions {
  /** 动画开始前的延迟（毫秒），用于同组元素错峰出现 */
  delay?: number;
  /** 元素向上移动的距离（像素），默认由 CSS 变量控制 */
  distance?: number;
}

type RevealValue = number | RevealOptions | undefined;

const REVEAL_CLASS = "reveal";
const PENDING_CLASS = "reveal-pending";
const VISIBLE_CLASS = "reveal-visible";
const ANIMATION_NAME = "reveal-rise";
const MAX_DELAY = 800;

let observer: IntersectionObserver | undefined;
let fallbackObserver: IntersectionObserver | undefined;

function normalizeOptions(value: RevealValue): RevealOptions {
  if (typeof value === "number") return { delay: value };
  return value ?? {};
}

function handleIntersection(entries: IntersectionObserverEntry[]) {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    observer?.unobserve(entry.target);
    fallbackObserver?.unobserve(entry.target);
    reveal(entry.target as HTMLElement);
  }
}

function getObserver(): IntersectionObserver {
  if (!observer) {
    observer = new IntersectionObserver(handleIntersection, {
      // 元素顶部进入视口下缘 10% 以内时开始呈现，适配高度差异较大的卡片
      threshold: 0,
      rootMargin: "0px 0px -10% 0px",
    });
  }
  return observer;
}

/**
 * 回退方案：页面最底部的元素（例如页脚版权栏）在最大滚动位置也无法越过
 * 上面 -10% 的触发线，只用一个观察器会导致它们永远保持隐藏
 * 这里使用完整视口作为触发区域；普通元素仍会先被 -10% 观察器触发
 */
function getFallbackObserver(): IntersectionObserver {
  if (!fallbackObserver) {
    fallbackObserver = new IntersectionObserver(handleIntersection, {
      threshold: 0,
    });
  }
  return fallbackObserver;
}

function reveal(element: HTMLElement) {
  // 两个观察器可能在同一帧内同时命中，避免重复播放动画
  if (element.classList.contains(VISIBLE_CLASS)) return;
  element.classList.remove(PENDING_CLASS);
  element.classList.add(VISIBLE_CLASS);
  element.addEventListener(
    "animationend",
    (event: AnimationEvent) => {
      if (event.animationName !== ANIMATION_NAME) return;
      // 动画结束后交还给元素自身的样式，避免 forwards 填充长期占用合成层
      element.classList.remove(VISIBLE_CLASS);
    },
    { once: true },
  );
}

/**
 * 滚动渐进呈现：元素进入视口时自下而上淡入。
 * - 首屏已可见的元素保持原样，避免水合后闪一下再播放动画
 * - 尊重 prefers-reduced-motion，直接展示内容
 * - 服务端不输出任何隐藏样式，禁用 JS 时内容依然完整可见
 */
const revealDirective: Directive<HTMLElement, RevealValue> = {
  mounted(element, binding: DirectiveBinding<RevealValue>) {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
      return;
    }

    const { delay = 0, distance } = normalizeOptions(binding.value);
    const safeDelay = Math.min(Math.max(delay, 0), MAX_DELAY);

    if (safeDelay > 0) {
      element.style.setProperty("--reveal-delay", `${safeDelay}ms`);
    }
    if (typeof distance === "number") {
      element.style.setProperty(
        "--reveal-distance",
        `${Math.max(distance, 0)}px`,
      );
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    element.classList.add(REVEAL_CLASS);

    const rect = element.getBoundingClientRect();
    const viewportHeight =
      window.innerHeight || document.documentElement.clientHeight;

    if (rect.top < viewportHeight && rect.bottom > 0) {
      return;
    }

    element.classList.add(PENDING_CLASS);
    getObserver().observe(element);
    getFallbackObserver().observe(element);
  },
  unmounted(element) {
    observer?.unobserve(element);
    fallbackObserver?.unobserve(element);
  },
  getSSRProps() {
    return {};
  },
};

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive("reveal", revealDirective);
});
