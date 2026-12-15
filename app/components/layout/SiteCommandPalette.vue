<script setup lang="ts">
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

function selectItem(item: NavigationItem) {
  emit("select", item);
  open.value = false;
}
</script>

<template>
  <CommandDialog v-model:open="open" :title="t('navigation.searchLabel')"
    :description="t('navigation.searchPlaceholder')">
    <CommandInput :placeholder="t('navigation.searchPlaceholder')" />
    <CommandList>
      <CommandEmpty>{{ t("navigation.searchEmpty") }}</CommandEmpty>
      <CommandGroup v-for="group in groups" :key="group.title" :heading="t(group.title)">
        <CommandItem v-for="item in group.items" :key="`${item.section}-${item.label}`" :value="t(item.label)"
          @select="selectItem(item)">
          {{ t(item.label) }}
        </CommandItem>
      </CommandGroup>
    </CommandList>
  </CommandDialog>
</template>
