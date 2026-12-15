const SURFACE_TAGS = new Set(["DIV", "ARTICLE", "SECTION", "LI", "ASIDE"]);
const STOP_TAGS = new Set(["HTML", "BODY", "MAIN", "HEADER", "FOOTER", "NAV"]);
const MIN_SURFACE_WIDTH = 72;
const MIN_SURFACE_HEIGHT = 36;
const WAVE_LAYER_CLASS = "click-wave-layer";
const WAVE_CLASS = "click-wave";
const WAVE_CORE_CLASS = "click-wave--core";
const WAVE_CLEANUP_DELAY = 1600;
const READY_FLAG = "clickFeedbackReady";
// 手指抬起时的最大偏移，超过则视为滚动而非点击
const TAP_MOVE_TOLERANCE = 10;

interface WaveState {
  count: number;
  changedPosition: boolean;
  originalPosition: string;
}

interface PendingTouch {
  pointerId: number;
  surface: HTMLElement;
  clientX: number;
  clientY: number;
}

const waveStates = new WeakMap<HTMLElement, WaveState>();

// 触摸设备按下时可能是在滚动页面，等抬起后再决定是否产生反馈
let pendingTouch: PendingTouch | null = null;

function hasSurfacePaint(element: HTMLElement) {
  const style = window.getComputedStyle(element);
  if (style.backgroundImage !== "none") return true;
  if (
    style.backgroundColor !== "rgba(0, 0, 0, 0)" &&
    style.backgroundColor !== "transparent"
  ) {
    return true;
  }
  if (style.boxShadow !== "none") return true;

  return [
    style.borderTopWidth,
    style.borderRightWidth,
    style.borderBottomWidth,
    style.borderLeftWidth,
  ].some((width) => Number.parseFloat(width) > 0);
}

function isLargeEnough(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  return rect.width >= MIN_SURFACE_WIDTH && rect.height >= MIN_SURFACE_HEIGHT;
}

/** 找到本次点击应该产生反馈的卡片 / 容器 */
function findSurface(target: Element): HTMLElement | null {
  if (target.closest('[data-ripple="false"]')) return null;

  const explicit = target.closest<HTMLElement>("[data-ripple]");
  if (explicit) return explicit;

  // 整张卡片（.group）优先于卡片内部的局部容器
  const group = target.closest<HTMLElement>(".group");
  if (
    group &&
    !group.closest("header, footer, nav") &&
    isLargeEnough(group) &&
    hasSurfacePaint(group)
  ) {
    return group;
  }

  let current: HTMLElement | null =
    target instanceof HTMLElement ? target : target.parentElement;

  while (current) {
    if (current.dataset.ripple === "false") return null;
    if (current.hasAttribute("data-ripple")) return current;
    if (STOP_TAGS.has(current.tagName)) return null;

    if (
      SURFACE_TAGS.has(current.tagName) &&
      isLargeEnough(current) &&
      hasSurfacePaint(current)
    ) {
      return current;
    }

    current = current.parentElement;
  }

  return null;
}

function isEditingTarget(target: Element) {
  return Boolean(
    target.closest("input, textarea, select, [contenteditable], .cm-editor"),
  );
}

function spawnWave(surface: HTMLElement, clientX: number, clientY: number) {
  let state = waveStates.get(surface);

  if (!state) {
    const originalPosition = surface.style.position;
    const changedPosition =
      window.getComputedStyle(surface).position === "static";

    if (changedPosition) {
      surface.style.position = "relative";
    }

    state = { count: 0, changedPosition, originalPosition };
    waveStates.set(surface, state);
  }

  state.count += 1;

  // 裁切层：把扩散的颜色限制在被点击的容器内部
  const layer = document.createElement("span");
  layer.className = WAVE_LAYER_CLASS;
  layer.setAttribute("aria-hidden", "true");

  const wave = document.createElement("span");
  wave.className = WAVE_CLASS;

  const core = document.createElement("span");
  core.className = `${WAVE_CLASS} ${WAVE_CORE_CLASS}`;

  layer.append(wave, core);
  surface.append(layer);

  // 以裁切层为坐标系，确保圆心精确落在点击位置
  const rect = layer.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const radius = Math.max(
    Math.hypot(x, y),
    Math.hypot(rect.width - x, y),
    Math.hypot(x, rect.height - y),
    Math.hypot(rect.width - x, rect.height - y),
  );
  const size = Math.max(48, radius * 2);

  wave.style.left = `${x}px`;
  wave.style.top = `${y}px`;
  wave.style.width = `${size}px`;
  wave.style.height = `${size}px`;

  // 内核波纹固定在 60px 半径（120px 直径），由 CSS 控制尺寸
  core.style.left = `${x}px`;
  core.style.top = `${y}px`;

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    layer.remove();

    const current = waveStates.get(surface);
    if (!current) return;

    current.count -= 1;
    if (current.count > 0) return;

    if (current.changedPosition) {
      surface.style.position = current.originalPosition;
    }
    waveStates.delete(surface);
  };

  wave.addEventListener("animationend", cleanup, { once: true });
  // 动画被中断或禁用时的兜底清理
  window.setTimeout(cleanup, WAVE_CLEANUP_DELAY);
}

function handlePointerDown(event: PointerEvent) {
  if (event.button !== 0 || !event.isPrimary) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!(event.target instanceof Element)) return;
  if (isEditingTarget(event.target)) return;

  const surface = findSurface(event.target);
  if (!surface) return;

  if (event.pointerType === "touch") {
    pendingTouch = {
      pointerId: event.pointerId,
      surface,
      clientX: event.clientX,
      clientY: event.clientY,
    };
    return;
  }

  spawnWave(surface, event.clientX, event.clientY);
}

function handlePointerUp(event: PointerEvent) {
  if (event.pointerType !== "touch") return;

  const pending = pendingTouch;
  if (!pending || pending.pointerId !== event.pointerId) return;

  pendingTouch = null;
  if (!pending.surface.isConnected) return;

  const moved = Math.hypot(
    event.clientX - pending.clientX,
    event.clientY - pending.clientY,
  );
  if (moved > TAP_MOVE_TOLERANCE) return;

  spawnWave(pending.surface, event.clientX, event.clientY);
}

function handlePointerCancel(event: PointerEvent) {
  if (event.pointerType !== "touch") return;
  if (pendingTouch?.pointerId === event.pointerId) {
    pendingTouch = null;
  }
}

export default defineNuxtPlugin(() => {
  const root = document.documentElement;
  // 避免 HMR 重复注册监听器
  if (root.dataset[READY_FLAG] === "true") return;

  root.dataset[READY_FLAG] = "true";
  document.addEventListener("pointerdown", handlePointerDown, {
    passive: true,
  });
  window.addEventListener("pointerup", handlePointerUp, { passive: true });
  window.addEventListener("pointercancel", handlePointerCancel, {
    passive: true,
  });
});
