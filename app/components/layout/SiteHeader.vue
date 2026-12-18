<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, type RouteLocationRaw } from "vue-router";
import {
  ChevronLeft20Regular,
  ChevronRight20Regular,
  Settings20Regular,
  Navigation20Filled,
  Search20Regular,
} from "@ntkrnl64/fluentui-vue-icons";

export interface NavigationItem {
  label: string;
  to: RouteLocationRaw;
  external?: boolean;
  icon?: string;
  section?: string;
}

const props = withDefaults(
  defineProps<{
    items?: NavigationItem[];
  }>(),
  {
    items: () => [
      { label: "navigation.home", to: "/", icon: "home", section: "footer.sitemap" },
      { label: "footer.siteLinks.deeperIntro", to: "/deeper-intro", icon: "book", section: "footer.sitemap" },
      { label: "footer.siteLinks.fursona", to: "/fursona", icon: "paw", section: "footer.sitemap" },
      { label: "footer.siteLinks.projects", to: "/projects", icon: "apps", section: "footer.sitemap" },
      { label: "footer.siteLinks.software", to: "/software-picks", icon: "apps", section: "footer.sitemap" },
      { label: "footer.siteLinks.friends", to: "/friends", icon: "people", section: "footer.sitemap" },
      { label: "footer.siteLinks.portfolio", to: "/portfolio", icon: "book", section: "footer.sitemap" },
      { label: "footer.contentLinks.editor", to: "/projects/editor", icon: "code", section: "footer.toolsAndContent" },
      { label: "footer.contentLinks.readerCard", to: "/projects/reader-card", icon: "book", section: "footer.toolsAndContent" },
      { label: "footer.contentLinks.captureScreen", to: "/projects/capture-screen", icon: "apps", section: "footer.toolsAndContent" },
      { label: "footer.contentLinks.colorConverter", to: "/projects/color-convertor", icon: "apps", section: "footer.toolsAndContent" },
      {
        label: "navigation.github",
        to: "https://github.com/Creeper32767",
        external: true,
        icon: "globe",
        section: "footer.sitemap",
      },
      {
        label: "navigation.followX",
        to: "https://x.com/ConsoleCreeper",
        external: true,
        icon: "globe",
        section: "footer.sitemap",
      },
    ],
  },
);

const { t } = useI18n();
const localePath = useLocalePath();
const route = useRoute();
const colorMode = useColorMode();
// <NuxtLink> 不会自动处理 i18n 语言前缀，非外部链接统一通过 localePath 本地化
const navigationItems = computed(() =>
  props.items.map((item) =>
    item.external ? item : { ...item, to: localePath(item.to) },
  ),
);

// 桌面端直接展示站点主要路由；「工具与内容」和外部链接仍保留在命令面板中。
const directRouteItems = computed(() =>
  navigationItems.value.filter(
    (item) => !item.external && item.section === "footer.sitemap",
  ),
);

function isCurrentRoute(item: NavigationItem) {
  return typeof item.to === "string" && route.path === item.to;
}

const routeScrollRef = ref<HTMLElement | null>(null);
const canScrollLeft = ref(false);
const canScrollRight = ref(false);

function updateRouteScrollState() {
  const element = routeScrollRef.value;
  if (!element) return;

  const maxScrollLeft = element.scrollWidth - element.clientWidth;
  canScrollLeft.value = element.scrollLeft > 1;
  canScrollRight.value =
    maxScrollLeft > 1 && element.scrollLeft < maxScrollLeft - 1;
}

function scrollRoutes(direction: -1 | 1) {
  const element = routeScrollRef.value;
  if (!element) return;

  const amount = Math.max(element.clientWidth * 0.8, 120);
  element.scrollBy({ left: direction * amount, behavior: "smooth" });
}

let routeResizeObserver: ResizeObserver | undefined;

const isPanelOpen = ref(false);
const isSettingsPanelOpen = ref(false);
const themeModes = ["light", "dark", "system"] as const;
const currentThemeLabel = computed(() => {
  const preference = themeModes.find((mode) => mode === colorMode.preference) ?? "system";
  return t(`theme.${preference}`);
});
// 移动端设置面板改用 Popover 组件：焦点圈定、Esc 关闭与点击外部关闭均由组件内置处理
// 站内搜索（Command 面板）：Ctrl / ⌘ + K 全局快捷键唤起
const isCommandOpen = ref(false);

const commandGroups = computed(() => {
  const groups = new Map<string, NavigationItem[]>();
  for (const item of navigationItems.value) {
    const section = item.section ?? "navigation.panelTitle";
    const group = groups.get(section) ?? [];
    group.push(item);
    groups.set(section, group);
  }
  return Array.from(groups, ([title, items]) => ({ title, items }));
});

function runNavigationItem(item: NavigationItem) {
  isCommandOpen.value = false;
  if (item.external) {
    window.open(String(item.to), "_blank", "noopener");
    return;
  }
  void navigateTo(item.to);
}

const hasOpenedPanel = ref(false);
const hasOpenedCommand = ref(false);

function togglePanel() {
  isPanelOpen.value = !isPanelOpen.value;
  if (isPanelOpen.value) hasOpenedPanel.value = true;
}

// 命令面板与移动端导航面板首次打开时才加载对应 chunk
watch(isCommandOpen, (open) => {
  if (open) hasOpenedCommand.value = true;
});

function onGlobalKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    isCommandOpen.value = !isCommandOpen.value;
  }
}

onMounted(() => {
  window.addEventListener("keydown", onGlobalKeydown);
  window.addEventListener("resize", updateRouteScrollState);

  const element = routeScrollRef.value;
  if (element) {
    element.addEventListener("scroll", updateRouteScrollState, {
      passive: true,
    });
    routeResizeObserver = new ResizeObserver(updateRouteScrollState);
    routeResizeObserver.observe(element);
  }

  void nextTick(updateRouteScrollState);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onGlobalKeydown);
  window.removeEventListener("resize", updateRouteScrollState);
  routeScrollRef.value?.removeEventListener("scroll", updateRouteScrollState);
  routeResizeObserver?.disconnect();
  routeResizeObserver = undefined;
});

watch(directRouteItems, () => {
  void nextTick(updateRouteScrollState);
});

watch(
  () => route.fullPath,
  () => {
    void nextTick(updateRouteScrollState);
  },
);
</script>

<template>
  <header class="h-24 max-sm:h-36" data-transition-static>
    <nav
      class="font-ui-rounded fixed top-4 left-1/2 z-50 flex min-h-16 w-[calc(100%-2rem)] sm:max-w-4/5 -translate-x-1/2 flex-col items-stretch gap-3 rounded-2xl border border-border/70 bg-background/80 px-5 py-3 shadow-lg shadow-slate-900/5 backdrop-blur-xl supports-backdrop-filter:bg-background/65 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:py-0">
      <div class="order-1 flex w-full items-center justify-between sm:contents">
        <slot name="brand">
          <NuxtLink class="flex items-center gap-3 rounded-xl text-foreground focus-visible:border-paw-pink focus-visible:ring-2 focus-visible:ring-paw-pink/20 focus-visible:outline-none" :to="localePath('/')"
            aria-label="Creeper32767 home">
            <Avatar class="size-10 border-2 border-background shadow-sm">
              <AvatarImage as-child src="/images/aurelian-avatar.webp">
                <NuxtImg preload src="/images/aurelian-avatar.webp" alt="Creeper32767 Logo" width="96" height="96"
                  preset="avatar" class="aspect-square size-full object-cover" />
              </AvatarImage>
              <AvatarFallback class="bg-primary/10 text-sm font-semibold text-primary-ink">H</AvatarFallback>
            </Avatar>
            <span class="text-lg font-bold tracking-tight">Aurelian</span>
          </NuxtLink>
        </slot>
      </div>

      <div class="order-2 relative hidden min-w-0 lg:flex lg:w-2/5 lg:flex-none">
        <nav ref="routeScrollRef" class="header-route-scroll flex w-full min-w-0 items-center gap-1 overflow-x-auto"
          :aria-label="t('navigation.panelTitle')">
          <NuxtLink v-for="item in directRouteItems" :key="`${item.label}-${String(item.to)}`" :to="item.to"
            class="shrink-0 rounded-lg border border-transparent px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-muted/20 hover:text-primary-ink focus-visible:border-paw-pink focus-visible:ring-2 focus-visible:ring-paw-pink/20 focus-visible:outline-none"
            :class="{ 'bg-primary/10 text-primary-ink': isCurrentRoute(item) }"
            :aria-current="isCurrentRoute(item) ? 'page' : undefined">
            {{ t(item.label) }}
          </NuxtLink>
        </nav>
        <span aria-hidden="true"
          class="pointer-events-none absolute inset-y-0 left-0 z-10 w-5 bg-gradient-to-r from-background to-transparent" />
        <span aria-hidden="true"
          class="pointer-events-none absolute inset-y-0 right-0 z-10 w-5 bg-gradient-to-l from-background to-transparent" />
        <button v-if="canScrollLeft" type="button"
          class="absolute top-0 left-0 z-20 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-muted shadow-sm transition-colors hover:text-primary-ink focus-visible:border-paw-pink focus-visible:ring-2 focus-visible:ring-paw-pink/20 focus-visible:outline-none"
          :aria-label="t('navigation.scrollLeft')" @click="scrollRoutes(-1)">
          <ChevronLeft20Regular class="size-3.5" aria-hidden="true" />
        </button>
        <button v-if="canScrollRight" type="button"
          class="absolute top-0 right-0 z-20 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-muted shadow-sm transition-colors hover:text-primary-ink focus-visible:border-paw-pink focus-visible:ring-2 focus-visible:ring-paw-pink/20 focus-visible:outline-none"
          :aria-label="t('navigation.scrollRight')" @click="scrollRoutes(1)">
          <ChevronRight20Regular class="size-3.5" aria-hidden="true" />
        </button>
      </div>

      <div class="absolute top-3 right-5 flex items-center gap-1 sm:static sm:order-3">
        <div class="hidden items-center gap-1 sm:flex">
          <slot name="actions">
            <CommonLanguageSwitcher />
          </slot>
          <CommonThemeToggle />
          <Tooltip>
            <TooltipTrigger as-child>
              <Button variant="ghost" size="icon" type="button" :aria-label="t('navigation.searchLabel')"
                @click="isCommandOpen = true">
                <Search20Regular class="size-5" aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{{ t("navigation.searchLabel") }} (Ctrl K)</TooltipContent>
          </Tooltip>
        </div>
        <Popover v-model:open="isSettingsPanelOpen">
          <PopoverTrigger as-child>
            <Button variant="ghost" size="icon" type="button"
              class="text-muted hover:bg-primary/10 hover:text-primary-ink sm:hidden"
              :aria-label="t(isSettingsPanelOpen ? 'navigation.closeSettings' : 'navigation.openSettings')"
              :title="t(isSettingsPanelOpen ? 'navigation.closeSettings' : 'navigation.openSettings')">
              <span class="block transition-transform duration-250" :class="{ 'rotate-180': isSettingsPanelOpen }">
                <Settings20Regular class="size-5" aria-hidden="true" />
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent id="site-settings-panel" align="end" side="bottom" class="w-64"
            :aria-label="t('navigation.settingsPanelTitle')">
            <div class="flex flex-col gap-3">
              <div class="flex items-center justify-between gap-6">
                <span class="text-sm text-muted">{{ t("language.label") }}</span>
                <slot name="actions">
                  <CommonLanguageSwitcher />
                </slot>
              </div>
              <div class="flex items-center justify-between gap-6">
                <span class="text-sm text-muted">{{ t("theme.label") }}</span>
                <div class="flex items-center gap-2">
                  <span class="text-sm text-muted">{{ currentThemeLabel }}</span>
                  <CommonThemeToggle />
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>
        <div class="lg:hidden">
          <Tooltip>
            <TooltipTrigger as-child>
              <Button variant="ghost" size="icon" type="button"
                :aria-label="t(isPanelOpen ? 'navigation.closePanel' : 'navigation.openPanel')"
                :aria-expanded="isPanelOpen" aria-controls="site-navigation-panel" @click="togglePanel">
                <Navigation20Filled class="size-5" aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{{ t(isPanelOpen ? "navigation.closePanel" : "navigation.openPanel") }}</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </nav>
    <LazyLayoutSiteNavigationPanel v-if="hasOpenedPanel" :items="navigationItems" :open="isPanelOpen"
      @close="isPanelOpen = false" />

    <!-- 站内搜索（Ctrl / ⌘ + K），首次打开时才加载命令面板 -->
    <LazyLayoutSiteCommandPalette v-if="hasOpenedCommand" v-model:open="isCommandOpen" :groups="commandGroups"
      @select="runNavigationItem" />
  </header>
</template>

<style scoped>
.header-route-scroll {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.header-route-scroll::-webkit-scrollbar {
  display: none;
}
</style>
