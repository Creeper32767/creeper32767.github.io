<script setup lang="ts">
import { computed, type Component } from "vue";
import { useRoute } from "vue-router";
import {
  AnimalPawPrint16Filled,
  Apps16Filled,
  BookOpen16Filled,
  Chat16Filled,
  Code16Filled,
  Globe16Filled,
  Home16Filled,
  Navigation16Filled,
  People16Filled,
  Person16Filled,
} from "@ntkrnl64/fluentui-vue-icons";
import type { NavigationItem } from "./SiteHeader.vue";

type PreparedNavigationItem = NavigationItem & {
  isCurrent: boolean;
};

type AnimatedNavigationItem = PreparedNavigationItem & {
  animationIndex: number;
};

const props = defineProps<{
  items: NavigationItem[];
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();

const { t } = useI18n();
const route = useRoute();

function isCurrentItem(item: NavigationItem) {
  if (typeof item.to === "string") {
    return route.path === item.to;
  }

  return (
    item.to.path === route.path &&
    (!item.to.hash || item.to.hash === route.hash)
  );
}

const PANEL_HIDDEN_SECTIONS = new Set(["footer.toolsAndContent"]);
const FRIENDS_LABEL = "footer.siteLinks.friends";
const GUESTBOOK_LABEL = "footer.siteLinks.guestbook";

const navigation = computed(() => {
  const groups = new Map<string, PreparedNavigationItem[]>();
  const footerItems: PreparedNavigationItem[] = [];

  for (const item of props.items) {
    // 面板不再展示「工具与内容」与外部社交链接，只保留站点主要路由
    if (item.external) continue;
    if (item.section && PANEL_HIDDEN_SECTIONS.has(item.section)) continue;

    const preparedItem: PreparedNavigationItem = {
      ...item,
      isCurrent: isCurrentItem(item),
    };

    if (item.label === FRIENDS_LABEL || item.label === GUESTBOOK_LABEL) {
      footerItems.push(preparedItem);
      continue;
    }

    const section = item.section || "navigation.panelTitle";
    const group = groups.get(section) || [];
    group.push(preparedItem);
    groups.set(section, group);
  }

  // 动画序号必须按实际渲染顺序分配：先滚动区内的分组，再底部的固定项
  let animationIndex = 0;
  const animatedGroups = Array.from(groups, ([title, items]) => ({
    title,
    items: items.map(
      (item): AnimatedNavigationItem => ({
        ...item,
        animationIndex: animationIndex++,
      }),
    ),
  }));
  const animatedFooterItems = footerItems.map(
    (item): AnimatedNavigationItem => ({
      ...item,
      animationIndex: animationIndex++,
    }),
  );

  return {
    groups: animatedGroups,
    footerItems: animatedFooterItems,
  };
});

const iconMap: Record<string, Component> = {
  home: Home16Filled,
  person: Person16Filled,
  apps: Apps16Filled,
  book: BookOpen16Filled,
  paw: AnimalPawPrint16Filled,
  code: Code16Filled,
  globe: Globe16Filled,
  people: People16Filled,
  chat: Chat16Filled,
};

function resolveIcon(name?: string): Component {
  return (name ? iconMap[name] : undefined) ?? Globe16Filled;
}

function itemDelay(index: number): string {
  return `${Math.min(450 + index * 100, 2000)}ms`;
}
</script>

<template>
  <Sheet :open="open" @update:open="(value) => !value && emit('close')">
    <SheetContent id="site-navigation-panel" side="right"
      class="flex h-dvh w-4/5 max-w-md flex-col overflow-hidden border-l border-border bg-background/95 p-5 backdrop-blur-xl sm:w-2/5">
      <SheetHeader class="border-b border-border p-0 pb-3">
        <SheetTitle class="flex items-center gap-2 text-lg">
          <Navigation16Filled class="size-6 text-primary-ink" aria-hidden="true" />
          {{ t("navigation.panelTitle") }}
        </SheetTitle>
        <SheetDescription class="sr-only">{{ t("navigation.panelTitle") }}</SheetDescription>
      </SheetHeader>

      <ScrollArea class="navigation-scroll-area min-h-0 flex-1 pr-1">
        <nav class="font-ui-rounded mt-5 flex flex-col gap-4 pb-[5vh]" :aria-label="t('navigation.panelTitle')">
          <section v-for="group in navigation.groups" :key="group.title">
            <h2 class="font-ui-rounded mb-2 px-2 text-base font-semibold tracking-wide text-foreground">
              {{ t(group.title) }}
            </h2>
            <ItemGroup>
              <Item v-for="item in group.items" :key="`${item.label}-${item.animationIndex}`" size="sm"
                class="navigation-item rounded-xl p-0" :class="{ 'navigation-item-current': item.isCurrent }"
                :style="{ '--item-delay': itemDelay(item.animationIndex) }">
                <NuxtLink class="flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-3 text-sm font-medium text-muted focus-visible:border-paw-pink focus-visible:ring-2 focus-visible:ring-paw-pink/20 focus-visible:outline-none
                  hover:bg-muted/20 hover:text-primary-ink" :to="item.to"
                  :aria-current="item.isCurrent ? 'page' : undefined" @click="emit('close')">
                  <ItemMedia variant="icon" class="navigation-item-icon text-primary-ink">
                    <component :is="resolveIcon(item.icon)" aria-hidden="true" />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{{ t(item.label) }}</ItemTitle>
                  </ItemContent>
                </NuxtLink>
              </Item>
            </ItemGroup>
          </section>
        </nav>
      </ScrollArea>

      <ItemGroup v-if="navigation.footerItems.length" class="shrink-0 border-t border-border pt-4">
        <Item v-for="item in navigation.footerItems" :key="`${item.label}-${item.animationIndex}`" size="sm"
          class="navigation-item rounded-xl p-0" :class="{ 'navigation-item-current': item.isCurrent }"
          :style="{ '--item-delay': itemDelay(item.animationIndex) }">
          <NuxtLink class="flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-3 text-sm font-medium text-muted focus-visible:border-paw-pink focus-visible:ring-2 focus-visible:ring-paw-pink/20 focus-visible:outline-none
            hover:bg-muted/20 hover:text-primary-ink" :to="item.to" :aria-current="item.isCurrent ? 'page' : undefined"
            @click="emit('close')">
            <ItemMedia variant="icon" class="navigation-item-icon text-primary-ink">
              <component :is="resolveIcon(item.icon)" aria-hidden="true" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{{ t(item.label) }}</ItemTitle>
            </ItemContent>
          </NuxtLink>
        </Item>
      </ItemGroup>
    </SheetContent>
  </Sheet>
</template>

<style scoped>
.navigation-item {
  animation: navigation-item-in 520ms cubic-bezier(0.2, 0.75, 0.25, 1) both;
  animation-delay: var(--item-delay);
}

@keyframes navigation-item-in {
  from {
    opacity: 0;
    transform: translateX(1.5rem);
  }

  to {
    opacity: 1;
    transform: translateX(0);
  }
}

.navigation-scroll-area {
  scrollbar-width: thin;
  scrollbar-color: var(--app-muted) transparent;
}

.navigation-item-current {
  background: color-mix(in srgb, var(--app-primary) 10%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--app-primary) 30%, transparent);
}

.navigation-item-icon {
  border-color: color-mix(in srgb, var(--app-border) 70%, transparent);
  border-radius: 0.45rem;
  background: transparent;
  box-shadow: 0 1px 2px color-mix(in srgb, var(--app-foreground) 8%, transparent);
}

@media (prefers-reduced-motion: reduce) {
  .navigation-item {
    animation: none;
  }
}
</style>
