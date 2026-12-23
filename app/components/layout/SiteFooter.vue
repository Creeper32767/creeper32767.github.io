<script setup lang="ts">
import { Open16Regular } from "@ntkrnl64/fluentui-vue-icons";
import type { BrandIconName } from "@/types/brand-icons";

withDefaults(
  defineProps<{
    year?: number;
  }>(),
  {
    year: new Date().getFullYear(),
  },
);

const { t } = useI18n();
const localePath = useLocalePath();

const scrollToTop = () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
};

// <NuxtLink> 不会自动处理 i18n 语言前缀，这里统一转换为本地化路径。
// 必须用 computed 包裹：语言切换是客户端路由跳转，组件不会重新挂载，若在 setup 时一次性求值，页脚链接会停留在挂载时的语言
const siteLinks = computed(() => [
  { label: "footer.siteLinks.home", to: localePath("/") },
  { label: "footer.siteLinks.deeperIntro", to: localePath("/deeper-intro") },
  { label: "footer.siteLinks.fursona", to: localePath("/fursona") },
  { label: "footer.siteLinks.projects", to: localePath("/projects") },
  { label: "footer.siteLinks.software", to: localePath("/software-picks") },
  { label: "footer.siteLinks.friends", to: localePath("/friends") },
  { label: "footer.siteLinks.guestbook", to: localePath("/guestbook") },
  { label: "footer.siteLinks.portfolio", to: localePath("/portfolio") },
]);

const contentLinks = computed(() => [
  { label: "footer.contentLinks.editor", to: localePath("/projects/editor") },
  { label: "footer.contentLinks.readerCard", to: localePath("/projects/reader-card") },
  { label: "footer.contentLinks.captureScreen", to: localePath("/projects/capture-screen") },
  { label: "footer.contentLinks.colorConverter", to: localePath("/projects/color-convertor") },
]);

// 社交/联系入口与 deeper-intro 页「猫的通讯录」保持一致，统一用平台图标标记
interface SocialLink {
  label: string;
  href: string;
  icon: BrandIconName;
  external?: boolean;
}

const socialLinks: SocialLink[] = [
  {
    label: "Email",
    href: "mailto:creeper_console@outlook.com",
    icon: "email",
    external: false,
  },
  {
    label: "Bilibili",
    href: "https://space.bilibili.com/3546616696932529",
    icon: "bilibili",
  },
  {
    label: "YouTube",
    href: "https://www.youtube.com/@FreedomDrones",
    icon: "youtube",
  },
  {
    label: "GitHub",
    href: "https://github.com/Creeper32767",
    icon: "github",
  },
  {
    label: "X",
    href: "https://x.com/ConsoleCreeper",
    icon: "x",
  },
  {
    label: "Fursuit.tv",
    href: "https://fursuit.tv/@Creeper32767",
    icon: "fursuit-tv",
  },
  {
    label: "QQ",
    href: "https://qm.qq.com/q/z0qbPFCvlK",
    icon: "qq",
  },
];
</script>

<template>
  <footer class="mt-14 border-t border-border bg-background/60" data-transition-static>
    <div class="mx-auto w-[calc(100%-2rem)] max-w-6xl py-8 sm:py-10">
      <div class="grid gap-8 sm:gap-16 sm:grid-cols-[2fr_1fr_1fr_1fr]">
        <div v-reveal>
          <NuxtLink
            class="inline-flex items-center gap-3 rounded-xl text-lg font-bold tracking-tight text-foreground focus-visible:border-paw-pink focus-visible:ring-2 focus-visible:ring-paw-pink/20 focus-visible:outline-none"
            :to="localePath('/')">
            <Avatar class="size-10 border border-border">
              <AvatarImage as-child src="/images/aurelian-avatar.webp">
                <NuxtImg src="/images/aurelian-avatar.webp" alt="Aurelian Avatar" width="96" height="96" preset="avatar"
                  class="aspect-square size-full object-cover" />
              </AvatarImage>
              <AvatarFallback class="bg-primary/10 text-sm font-semibold text-primary-ink">A</AvatarFallback>
            </Avatar>
            <span>渡昕 Aurelian</span>
          </NuxtLink>
          <p class="mt-4 max-w-xl text-sm leading-7 text-muted">
            {{ t("footer.introduction") }}
          </p>
          <div class="mt-5 flex flex-wrap gap-2">
            <NuxtLink v-for="link in socialLinks" :key="link.href"
              class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted transition-colors hover:border-primary/40 hover:text-primary-ink focus-visible:border-paw-pink focus-visible:ring-2 focus-visible:ring-paw-pink/20 focus-visible:outline-none"
              :href="link.href" :target="link.external === false ? undefined : '_blank'"
              :rel="link.external === false ? undefined : 'noopener noreferrer'" :aria-label="link.label"
              :title="link.label">
              <CommonBrandIcon :name="link.icon" class="size-4" />
            </NuxtLink>
          </div>
        </div>

        <div v-reveal="80">
          <h2 class="font-ui-rounded text-sm font-semibold tracking-wide text-foreground">
            {{ t("footer.sitemap") }}
          </h2>
          <ItemGroup class="mt-4 grid grid-cols-2 items-start gap-3 sm:flex sm:flex-col"
            :aria-label="t('footer.sitemap')">
            <Item v-for="link in siteLinks" :key="link.label" size="sm" class="p-0">
              <NuxtLink :to="link.to"
                class="text-sm text-muted transition-colors hover:text-primary-ink focus-visible:rounded-sm focus-visible:border-paw-pink focus-visible:ring-2 focus-visible:ring-paw-pink/20 focus-visible:outline-none">
                {{ t(link.label) }}
              </NuxtLink>
            </Item>
          </ItemGroup>
        </div>

        <div v-reveal="160">
          <h2 class="font-ui-rounded text-sm font-semibold tracking-wide text-foreground">
            {{ t("footer.toolsAndContent") }}
          </h2>
          <ItemGroup class="mt-4 grid grid-cols-2 items-start gap-3 sm:flex sm:flex-col"
            :aria-label="t('footer.toolsAndContent')">
            <Item v-for="link in contentLinks" :key="link.label" size="sm" class="p-0">
              <NuxtLink :to="link.to"
                class="text-sm text-muted transition-colors hover:text-primary-ink focus-visible:rounded-sm focus-visible:border-paw-pink focus-visible:ring-2 focus-visible:ring-paw-pink/20 focus-visible:outline-none">
                {{ t(link.label) }}
              </NuxtLink>
            </Item>
          </ItemGroup>
        </div>

        <div v-reveal="240">
          <h2 class="font-ui-rounded text-sm font-semibold tracking-wide text-foreground">{{ t("footer.siteInfo") }}
          </h2>
          <ItemGroup class="mt-4 grid grid-cols-2 items-baseline gap-3 text-sm text-muted sm:flex sm:flex-col">
            <NuxtLink
              class="inline-flex items-center gap-1 whitespace-nowrap rounded-lg transition-colors hover:text-primary-ink focus-visible:border-paw-pink focus-visible:ring-2 focus-visible:ring-paw-pink/20 focus-visible:outline-none"
              to="https://github.com/Creeper32767/creeper32767.github.io" target="_blank" rel="noopener noreferrer">{{
                t("footer.source") }}
              <Open16Regular class="inline size-4" aria-hidden="true" />
            </NuxtLink>
            <Button variant="link" class="h-auto justify-start p-0 text-left leading-normal font-normal" type="button"
              @click="scrollToTop">
              {{ t("footer.backToTop") }}
            </Button>
          </ItemGroup>
        </div>
      </div>

      <div v-reveal="120"
        class="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted">
        <p>{{ t("footer.copyright", { year }) }}</p>
        <p>{{ t("footer.credit") }}</p>
      </div>
    </div>
  </footer>
</template>
