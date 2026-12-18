<script setup lang="ts">
import { Open16Regular } from "@ntkrnl64/fluentui-vue-icons";

const { t } = useI18n();

interface Software {
  name: string;
  description: string;
  href: string;
  icon: string;
  actionKey?: "get" | "getGithub";
}

interface SoftwareSection {
  id: string;
  title: string;
  subtitle: string;
  items: Software[];
}

const { data: softwareSections } = await useContentJson<SoftwareSection[]>("software.json");
const sections = computed(() => softwareSections.value ?? []);

function actionLabel(software: Software): string {
  return t(`softwarePicks.actions.${software.actionKey ?? "get"}`);
}

</script>

<template>
  <div>
    <main class="mx-auto w-[calc(100%-2rem)] max-w-6xl flex-1 py-12 sm:py-16">
      <header class="page-header">
        <p class="page-eyebrow">{{ t("pageHeaders.software.eyebrow") }}</p>
        <h1 class="page-title">{{ t("pageHeaders.software.title") }}</h1>
        <p class="page-description">{{ t("pageHeaders.software.description") }}</p>
      </header>

      <div class="flex flex-col gap-10">
        <section v-for="section in sections" :id="section.id" :key="section.id" class="flex flex-col">
          <div v-reveal class="mb-10 flex items-baseline gap-3 border-b border-border pb-4">
            <h2 class="text-3xl font-bold">{{ section.title }}</h2>
            <span class="text-sm font-normal text-muted">{{ section.subtitle }}</span>
          </div>

          <div class="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-6">
            <article v-for="(software, index) in section.items" :key="software.name"
              v-reveal="Math.min(index, 6) * 50"
              class="flex h-full flex-col rounded-2xl border border-border bg-background/60 p-6 shadow-sm backdrop-blur transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-1 hover:border-primary/35 hover:shadow-lg">
              <div class="flex flex-1 flex-col">
                <div
                  class="mb-5 flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-border bg-background p-3">
                  <NuxtImg :src="software.icon" alt="" width="36" height="36" sizes="36px"
                    class="h-full w-full object-contain" loading="lazy" />
                </div>
                <h3 class="text-xl font-semibold">{{ software.name }}</h3>
                <p class="mt-3 flex-1 text-sm leading-7 text-muted">{{ software.description }}</p>
              </div>
              <TransitionLink :href="software.href" class="mt-6 w-full bg-primary shadow-sm"
                :aria-label="`${actionLabel(software)} ${software.name}`">
                {{ actionLabel(software) }}
                <Open16Regular class="size-4" aria-hidden="true" />
              </TransitionLink>
            </article>
          </div>
        </section>
      </div>
    </main>

  </div>
</template>
