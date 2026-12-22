<script setup lang="ts">
import { Chat16Regular, Mail16Regular, People16Filled } from "@ntkrnl64/fluentui-vue-icons";
import { siteInfo } from "~/utils/site-info";

const { t } = useI18n();
const localePath = useLocalePath();
</script>

<template>
  <div>
    <main class="mx-auto w-[calc(100%-2rem)] max-w-6xl flex-1 py-12 sm:py-16">
      <header class="page-header">
        <p class="page-eyebrow">{{ t("pageHeaders.guestbook.eyebrow") }}</p>
        <h1 class="page-title">{{ t("pageHeaders.guestbook.title") }}</h1>
        <p class="page-description">{{ t("pageHeaders.guestbook.description") }}</p>
      </header>

      <section aria-labelledby="guestbook-placeholder-title" class="mx-auto max-w-3xl">
        <div v-reveal
          class="rounded-3xl border border-dashed border-border bg-background/60 px-6 py-10 text-center shadow-sm backdrop-blur sm:px-10 sm:py-14">
          <div
            class="mx-auto flex size-16 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary-ink">
            <Chat16Regular class="size-8" aria-hidden="true" />
          </div>

          <h2 id="guestbook-placeholder-title" class="mt-6 text-2xl font-bold sm:text-3xl">
            {{ t("guestbook.title") }}
          </h2>
          <p class="mx-auto mt-4 max-w-xl text-base leading-8 text-muted">{{ t("guestbook.description") }}</p>
          <p class="mx-auto mt-3 max-w-xl text-sm leading-7 text-muted">{{ t("guestbook.note") }}</p>

          <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button as-child class="bg-primary shadow-sm">
              <a :href="`mailto:${siteInfo.email}`">
                <Mail16Regular class="size-4" aria-hidden="true" />
                {{ t("guestbook.emailAction") }}
              </a>
            </Button>
            <Button as-child variant="outline">
              <NuxtLink :to="localePath('/friends')">
                <People16Filled class="size-4" aria-hidden="true" />
                {{ t("guestbook.friendsAction") }}
              </NuxtLink>
            </Button>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>
