<script setup lang="ts">

const { locale, locales, t, setLocale } = useI18n();

type SupportedLocale = "zh-CN" | "en" | "ja" | "zh-TW";

// setLocale 会在带语言前缀的路由上跳转到对应语言路径；
// 在 /portfolio/* 这类 no_prefix 路由上只切换界面语言，URL 保持不变
function changeLocale(nextLocale: SupportedLocale) {
  void setLocale(nextLocale);
}
</script>

<template>
  <div class="inline-flex items-center gap-2 text-sm text-muted">
    <span class="sr-only">{{ t("language.label") }}</span>
    <Select :model-value="locale" @update:model-value="changeLocale($event as SupportedLocale)">
      <SelectTrigger :aria-label="t('language.label')" class="w-32">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem v-for="localeOption in locales" :key="localeOption.code" :value="localeOption.code">
          {{ localeOption.name ?? localeOption.code }}
        </SelectItem>
      </SelectContent>
    </Select>
  </div>
</template>
