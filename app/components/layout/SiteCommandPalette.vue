<script setup lang="ts">
import type { Component } from "vue";
import { useRoute } from "vue-router";
import {
  AnimalPawPrint16Filled,
  Apps16Filled,
  ArrowEnter20Regular,
  BookOpen16Filled,
  Code16Filled,
  Chat16Filled,
  Globe16Filled,
  Home16Filled,
  Navigation16Filled,
  People16Filled,
  Person16Filled,
} from "@ntkrnl64/fluentui-vue-icons";
import type { NavigationItem } from "./SiteHeader.vue";

interface CommandPaletteGroup {
  title: string;
  items: NavigationItem[];
}

defineProps<{
  groups: CommandPaletteGroup[];
}>();

const emit = defineEmits<{
  select: [item: NavigationItem];
}>();

const open = defineModel<boolean>("open", { default: false });
const { t } = useI18n();
const route = useRoute();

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
  return (name ? iconMap[name] : undefined) ?? Navigation16Filled;
}

function isCurrentItem(item: NavigationItem): boolean {
  if (typeof item.to === "string") {
    return route.path === item.to;
  }

  return (
    item.to.path === route.path &&
    (!item.to.hash || item.to.hash === route.hash)
  );
}

function selectItem(item: NavigationItem) {
  emit("select", item);
  open.value = false;
}
</script>

<template>
  <CommandDialog v-model:open="open" :title="t('navigation.searchLabel')"
    :description="t('navigation.searchPlaceholder')"
    content-class="w-[calc(100%-2rem)] max-w-152 gap-0 rounded-2xl border-border/85 bg-background/95 p-0 shadow-[0_24px_80px_color-mix(in_srgb,var(--app-foreground)_18%,transparent),0_8px_24px_color-mix(in_srgb,var(--app-foreground)_8%,transparent)] backdrop-blur-xl [&_[data-slot=dialog-close]]:hidden">
    <div class="flex h-13 items-center justify-between border-b border-border/70 px-4">
      <div class="flex items-center gap-2.5 font-ui-rounded text-sm font-bold text-foreground">
        <span>{{ t("navigation.searchLabel") }}</span>
      </div>
    </div>
    <CommandInput class="h-15 text-base"
      wrapper-class="h-15 gap-3 border-border/70 px-4 text-muted [&>svg]:size-4.5 [&>svg]:opacity-70"
      :placeholder="t('navigation.searchPlaceholder')" />
    <CommandList
      class="max-h-[min(26rem,calc(100dvh-12rem))] px-2 pt-1.5 pb-2 scroll-py-1.5 **:data-[slot=command-group-heading]:px-2 **:data-[slot=command-group-heading]:py-1.5 **:data-[slot=command-group-heading]:font-ui-rounded **:data-[slot=command-group-heading]:text-xs **:data-[slot=command-group-heading]:font-bold **:data-[slot=command-group-heading]:uppercase **:data-[slot=command-group-heading]:tracking-widest **:data-[slot=command-group-heading]:text-muted">
      <CommandEmpty class="py-10 text-center text-muted">{{ t("navigation.searchEmpty") }}</CommandEmpty>

      <CommandGroup v-for="group in groups" :key="group.title" class="px-0.5 py-1" :heading="t(group.title)">
        <CommandItem v-for="item in group.items" :key="`${item.section}-${item.label}`" :value="t(item.label)"
          class="group my-0.5 min-h-13 gap-3 rounded-xl border border-transparent px-2.5 py-2 text-foreground transition duration-150 data-highlighted:translate-x-0.5 data-highlighted:border-primary/20 data-highlighted:bg-primary/10 data-highlighted:text-primary-ink motion-reduce:transition-none"
          :class="{ 'bg-primary/10': isCurrentItem(item) }" @select="selectItem(item)">
          <span
            class="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-background/90 text-primary-ink shadow-[0_2px_8px_color-mix(in_srgb,var(--app-foreground)_5%,transparent)]"
            aria-hidden="true">
            <component :is="resolveIcon(item.icon)" class="size-4" />
          </span>
          <span class="min-w-0 flex-1 truncate font-ui-rounded text-sm font-semibold">
            {{ t(item.label) }}
          </span>
          <ArrowEnter20Regular
            class="ml-auto size-4 text-muted opacity-0 transition-opacity duration-150 group-data-highlighted:opacity-85"
            aria-hidden="true" />
        </CommandItem>
      </CommandGroup>
    </CommandList>

    <div class="flex min-h-10 items-center gap-1.5 border-t border-border/70 px-4 text-sm text-muted"
      aria-hidden="true">
      <span
        class="inline-flex h-5 min-w-9 items-center justify-center rounded-xl border border-border bg-muted/10 text-xs tracking-widest">↑↓</span>
      <span>{{ t("navigation.panelTitle") }}</span>
    </div>
  </CommandDialog>
</template>
