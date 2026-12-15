<script setup lang="ts">
import HeroTransitionLayer from "~/components/ui/transition-link/HeroTransitionLayer.vue";

useSiteSeo();
// @nuxtjs/i18n 的 useLocaleHead 负责按当前语言写入 <html lang>、hreflang 备用链接、canonical 与 og:locale
useHead(useLocaleHead());

// 切换主题时给 <html> 添加临时 theme-transition 类，让颜色变化有平滑过渡动画
const colorMode = useColorMode();
const themeTransitionDuration = 250;
let themeTransitionTimeout: number | undefined;

watch(
  () => colorMode.value,
  () => {
    if (!import.meta.client) {
      return;
    }

    const root = document.documentElement;
    root.classList.add("theme-transition");

    if (themeTransitionTimeout) {
      clearTimeout(themeTransitionTimeout);
    }

    themeTransitionTimeout = window.setTimeout(() => {
      root.classList.remove("theme-transition");
      themeTransitionTimeout = undefined;
    }, themeTransitionDuration);
  },
);

// 首屏绘制后再加载全局 Toaster，避免 vue-sonner 进入初始请求
const toasterReady = ref(false);

onMounted(() => {
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(
      () => {
        toasterReady.value = true;
      },
      { timeout: 2000 },
    );
    return;
  }

  globalThis.setTimeout(() => {
    toasterReady.value = true;
  }, 600);
});
</script>

<template>
  <TooltipProvider>
    <NuxtRouteAnnouncer />
    <LayoutDefault>
      <NuxtPage />
      <HeroTransitionLayer />
    </LayoutDefault>
    <!-- 全局 toast：空闲时挂载，渲染器再按需加载；主题在组件内跟随 color-mode -->
    <CommonAppToaster v-if="toasterReady" />
  </TooltipProvider>
</template>