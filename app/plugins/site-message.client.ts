import type { ExternalToast } from "vue-sonner";

interface SiteMessage {
  id: string;
  title: string;
  description?: string;
  variant?: "info" | "success" | "warning" | "error";
  duration?: number;
  /** 可选：开始展示时间（ISO 8601） */
  startsAt?: string;
  /** 可选：停止展示时间（ISO 8601） */
  endsAt?: string;
}

interface SiteMessagePayload {
  messages?: SiteMessage[];
}

const STORAGE_KEY = "site-messages:seen";
const TOASTER_SELECTOR = "[data-sonner-toaster]";
const TOASTER_TIMEOUT = 5000;
const DEFAULT_MESSAGE_DURATION = 5000;
const SEEN_LIMIT = 100;

function readSeenMessages(): Set<string> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();

    const parsed: unknown = JSON.parse(raw);
    return new Set(
      Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === "string")
        : [],
    );
  } catch {
    return new Set();
  }
}

function writeSeenMessages(seen: Set<string>) {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([...seen].slice(-SEEN_LIMIT)),
    );
  } catch {
    // 隐私模式下 localStorage 不可写时忽略，通知仍会正常展示
  }
}

function isMessageActive(message: SiteMessage, now: number): boolean {
  const startsAt = message.startsAt ? Date.parse(message.startsAt) : Number.NaN;
  if (!Number.isNaN(startsAt) && startsAt > now) return false;

  const endsAt = message.endsAt ? Date.parse(message.endsAt) : Number.NaN;
  if (!Number.isNaN(endsAt) && endsAt < now) return false;

  return true;
}

/**
 * 全局 Toaster 在首屏空闲后才挂载；等它真正渲染出来再调用 toast，
 * 否则 vue-sonner 不会把挂载前的通知补渲染出来
 */
function waitForToaster(): Promise<void> {
  if (document.querySelector(TOASTER_SELECTOR)) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector(TOASTER_SELECTOR)) return;
      cleanup();
      resolve();
    });

    const timeout = window.setTimeout(() => {
      cleanup();
      resolve();
    }, TOASTER_TIMEOUT);

    function cleanup() {
      observer.disconnect();
      window.clearTimeout(timeout);
    }

    observer.observe(document.body, { childList: true, subtree: true });
  });
}

export default defineNuxtPlugin(() => {
  onNuxtReady(async () => {
    const payload = await $fetch<SiteMessagePayload | SiteMessage[]>(
      "/message.json",
      { query: { _: Date.now() } },
    ).catch(() => null);

    if (!payload) return;

    const messages = Array.isArray(payload)
      ? payload
      : Array.isArray(payload.messages)
        ? payload.messages
        : [];

    const now = Date.now();
    const seen = readSeenMessages();
    const pending = messages.filter(
      (message) =>
        typeof message?.id === "string" &&
        typeof message.title === "string" &&
        isMessageActive(message, now) &&
        !seen.has(message.id),
    );

    if (!pending.length) return;

    await waitForToaster();

    const { toast } = await import("vue-sonner");

    // 保持堆叠显示：第 n 条 toast 的持续时间 = 前 n 条消息 duration 之和
    // 这样每条消息轮到自己成为最上层时，仍有完整的 duration 可读
    let totalDuration = 0;
    const stackedMessages = pending.map((message) => {
      totalDuration += message.duration ?? DEFAULT_MESSAGE_DURATION;
      return { message, duration: totalDuration };
    });

    // Sonner 的新 toast 会插入到最上方；倒序调用让 JSON 第一条显示在最上方。
    for (const { message, duration } of [...stackedMessages].reverse()) {
      const options: ExternalToast = {
        id: message.id,
        description: message.description,
        duration,
      };

      switch (message.variant) {
        case "success":
          toast.success(message.title, options);
          break;
        case "warning":
          toast.warning(message.title, options);
          break;
        case "error":
          toast.error(message.title, options);
          break;
        default:
          toast.info(message.title, options);
      }

      seen.add(message.id);
    }

    writeSeenMessages(seen);
  });
});
