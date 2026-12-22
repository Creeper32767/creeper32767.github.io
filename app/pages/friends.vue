<script setup lang="ts">
import { Open16Regular } from "@ntkrnl64/fluentui-vue-icons";
import FriendLinkApply from "~/components/friends/FriendLinkApply.vue";

const { t } = useI18n();

interface FriendLink {
  title: string;
  description: string;
  avatar: string;
  href: string;
}

const { data: friendLinks } = await useContentJson<FriendLink[]>("friends.json");
const friends = computed(() => friendLinks.value ?? []);
</script>

<template>
  <div>
    <main class="mx-auto w-[calc(100%-2rem)] max-w-6xl flex-1 py-12 sm:py-16">
      <header class="page-header">
        <p class="page-eyebrow">{{ t("pageHeaders.friends.eyebrow") }}</p>
        <h1 class="page-title">{{ t("pageHeaders.friends.title") }}</h1>
        <p class="page-description">{{ t("pageHeaders.friends.description") }}</p>
      </header>

      <div class="flex flex-col gap-10">
        <section :aria-label="t('pageHeaders.friends.title')" class="flex flex-col">
          <div v-reveal class="mb-10 flex items-baseline gap-3 border-b border-border pb-4">
            <span class="text-sm leading-7 font-normal text-muted">{{ t("friends.quote") }}</span>
          </div>

          <div v-if="friends.length" class="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-6">
            <article v-for="(friend, index) in friends" :key="friend.href" v-reveal="Math.min(index, 6) * 60"
              data-ripple
              class="group flex h-full flex-col rounded-2xl border border-border bg-background/60 p-6 shadow-sm backdrop-blur transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-1 hover:border-primary/35 hover:shadow-lg">
              <div class="flex flex-1 items-start gap-4">
                <Avatar
                  class="size-16 shrink-0 border border-border shadow-sm transition-transform duration-200 group-hover:scale-105">
                  <AvatarImage as-child :src="friend.avatar">
                    <!-- Bilibili 头像 CDN 会拒绝带本站 Referer 的请求（403），需禁用 Referer -->
                    <NuxtImg :src="friend.avatar" :alt="friend.title" width="64" height="64" sizes="64px"
                      class="aspect-square size-full object-cover" loading="lazy" referrerpolicy="no-referrer" />
                  </AvatarImage>
                  <AvatarFallback class="bg-primary/10 text-lg font-semibold text-primary-ink">
                    {{ friend.title.slice(0, 1) }}
                  </AvatarFallback>
                </Avatar>
                <div class="min-w-0 flex-1">
                  <h2 class="truncate text-xl font-semibold">{{ friend.title }}</h2>
                  <p class="mt-2 text-sm leading-7 text-muted">{{ friend.description }}</p>
                </div>
              </div>
              <TransitionLink :href="friend.href" target="_blank" rel="noopener noreferrer"
                class="mt-4 w-full bg-primary shadow-sm" :aria-label="`${t('friends.visit')} ${friend.title}`">
                {{ t("friends.visit") }}
                <Open16Regular class="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true" />
              </TransitionLink>
            </article>
          </div>

          <p v-else class="rounded-2xl border border-dashed border-border bg-background/40 p-10 text-center text-muted">
            {{ t("friends.empty") }}
          </p>

          <FriendLinkApply />
        </section>
      </div>
    </main>
  </div>
</template>
