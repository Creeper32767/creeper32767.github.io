<script setup lang="ts">
import type { Component } from "vue";

const colorMode = useColorMode();
const isDark = computed(() => colorMode.value === "dark");
const Toaster = shallowRef<Component>();

// 空闲挂载时再加载 Sonner 渲染器，避免 vue-sonner 进入初始请求
onMounted(async () => {
  try {
    const module = await import("~/components/ui/sonner/Sonner.vue");
    Toaster.value = module.default;
  } catch (error) {
    console.error("Failed to load toast renderer:", error);
  }
});
</script>

<template>
  <component :is="Toaster" v-if="Toaster" :theme="isDark ? 'dark' : 'light'" position="top-center" rich-colors
    close-button />
</template>
