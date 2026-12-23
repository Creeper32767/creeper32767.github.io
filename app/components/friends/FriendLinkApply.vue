<script setup lang="ts">
import {
  Checkmark16Filled,
  Copy16Regular,
  People16Filled,
  Send16Regular,
} from "@ntkrnl64/fluentui-vue-icons";
import { toast } from "vue-sonner";
import { siteInfo } from "~/utils/site-info";

const { t } = useI18n();

interface FriendApplicationForm {
  name: string;
  url: string;
  avatar: string;
  description: string;
  email: string;
  message: string;
}

type FriendApplicationField = keyof FriendApplicationForm;

interface FriendSiteRow {
  key: string;
  label: string;
  value: string;
  href?: string;
  mono?: boolean;
}

const application = reactive<FriendApplicationForm>({
  name: "",
  url: "",
  avatar: "",
  description: "",
  email: "",
  message: "",
});
const errors = reactive<Partial<Record<FriendApplicationField, string>>>({});

const requirements = computed(() => [
  t("friends.apply.requirementContent"),
  t("friends.apply.requirementNoAds"),
  t("friends.apply.requirementSource"),
  t("friends.apply.requirementAccessible"),
  t("friends.apply.requirementReciprocal"),
  t("friends.apply.requirementStable"),
]);

const friendSiteRows = computed<FriendSiteRow[]>(() => [
  {
    key: "name",
    label: t("friends.apply.siteName"),
    value: t("friends.apply.siteNameValue"),
  },
  {
    key: "url",
    label: t("friends.apply.siteUrl"),
    value: siteInfo.url,
    href: siteInfo.url,
    mono: true,
  },
  {
    key: "description",
    label: t("friends.apply.siteDescription"),
    value: t("friends.apply.siteDescriptionValue"),
  },
  {
    key: "avatar",
    label: t("friends.apply.siteAvatar"),
    value: siteInfo.avatar,
    mono: true,
  },
  {
    key: "email",
    label: t("friends.apply.siteEmail"),
    value: siteInfo.email,
    href: `mailto:${siteInfo.email}`,
    mono: true,
  },
]);

function clearError(field: FriendApplicationField) {
  Reflect.deleteProperty(errors, field);
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function validateApplication(): boolean {
  for (const field of Object.keys(errors) as FriendApplicationField[]) {
    Reflect.deleteProperty(errors, field);
  }

  if (!application.name.trim()) {
    errors.name = t("friends.apply.errors.name");
  }
  if (!isHttpUrl(application.url.trim())) {
    errors.url = t("friends.apply.errors.url");
  }
  const avatar = application.avatar.trim();
  if (avatar && !isHttpUrl(avatar)) {
    errors.avatar = t("friends.apply.errors.avatar");
  }
  if (!application.description.trim()) {
    errors.description = t("friends.apply.errors.description");
  }
  if (!isEmail(application.email.trim())) {
    errors.email = t("friends.apply.errors.email");
  }

  return Object.keys(errors).length === 0;
}

const applicationSubject = computed(() =>
  t("friends.apply.mailSubject", {
    name: application.name.trim() || siteInfo.name,
  }),
);

const applicationBody = computed(() => {
  const rows: Array<[string, string]> = [
    [t("friends.apply.mailFields.name"), application.name.trim()],
    [t("friends.apply.mailFields.url"), application.url.trim()],
    [t("friends.apply.mailFields.avatar"), application.avatar.trim()],
    [t("friends.apply.mailFields.description"), application.description.trim()],
    [t("friends.apply.mailFields.email"), application.email.trim()],
    [t("friends.apply.mailFields.message"), application.message.trim()],
  ];

  return [
    t("friends.apply.mailIntro"),
    "",
    ...rows
      .filter(([, value]) => value)
      .map(([label, value]) => `${label}: ${value}`),
    "",
    t("friends.apply.mailFooter"),
  ].join("\n");
});

const mailtoHref = computed(
  () =>
    `mailto:${siteInfo.application}?subject=${encodeURIComponent(applicationSubject.value)}&body=${encodeURIComponent(applicationBody.value)}`,
);

function submitApplication() {
  if (!validateApplication()) {
    toast.error(t("friends.apply.errors.form"));
    return;
  }

  try {
    window.location.href = mailtoHref.value;
    toast.success(t("friends.apply.success"));
  } catch {
    toast.error(t("friends.apply.copyFailure"));
  }
}

async function copyText(value: string, successMessage: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(successMessage);
  } catch {
    toast.error(t("friends.apply.copyFailure"));
  }
}

function copySiteValue(row: FriendSiteRow) {
  void copyText(row.value, t("friends.apply.copied"));
}

function copyApplication() {
  if (!validateApplication()) {
    toast.error(t("friends.apply.errors.form"));
    return;
  }

  void copyText(
    `${t("friends.apply.mailSubjectLabel")}: ${applicationSubject.value}\n\n${applicationBody.value}`,
    t("friends.apply.copySuccess"),
  );
}
</script>

<template>
  <section id="friend-link-apply" v-reveal aria-labelledby="friend-link-apply-title"
    class="relative mt-16 scroll-mt-28 overflow-hidden rounded-3xl border border-border bg-linear-to-br from-primary/10 via-background/80 to-background/50 p-6 shadow-sm backdrop-blur sm:p-8 lg:p-10">
    <div aria-hidden="true"
      class="pointer-events-none absolute -top-24 -right-20 size-64 rounded-full bg-primary/15 blur-3xl" />
    <div aria-hidden="true"
      class="pointer-events-none absolute -bottom-28 -left-24 size-72 rounded-full bg-paw-pink/10 blur-3xl" />

    <header class="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
      <div class="max-w-2xl">
        <p class="page-eyebrow">{{ t("friends.apply.eyebrow") }}</p>
        <h2 id="friend-link-apply-title" class="text-2xl font-bold sm:text-3xl">{{ t("friends.apply.title") }}</h2>
        <p class="mt-3 text-sm leading-7 text-muted">{{ t("friends.apply.description") }}</p>
      </div>
      <div
        class="hidden size-14 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary-ink shadow-sm sm:flex"
        aria-hidden="true">
        <People16Filled class="size-7" />
      </div>
    </header>

    <article
      class="relative mt-8 rounded-2xl border border-border/80 bg-background/75 p-6 shadow-sm backdrop-blur transition-colors hover:border-primary/25">
      <div class="flex items-center gap-3">
        <span class="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary-ink"
          aria-hidden="true">
          <Checkmark16Filled class="size-4" />
        </span>
        <h3 class="text-lg font-semibold">{{ t("friends.apply.requirementsTitle") }}</h3>
      </div>
      <ul class="mt-5 grid gap-3 sm:grid-cols-2">
        <li v-for="(requirement, index) in requirements" :key="requirement"
          class="flex gap-3 rounded-xl border border-transparent px-3 py-2.5 text-sm leading-7 text-muted transition-colors hover:border-border/70 hover:bg-secondary/40">
          <span
            class="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary-ink">
            {{ index + 1 }}
          </span>
          <span>{{ requirement }}</span>
        </li>
      </ul>
    </article>

    <div class="relative mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <article
        class="rounded-2xl border border-border/80 bg-background/75 p-6 shadow-sm backdrop-blur transition-colors hover:border-primary/25">
        <div class="flex items-start gap-4">
          <Avatar class="size-14 shrink-0 border border-border shadow-sm">
            <AvatarImage as-child src="/images/aurelian-avatar.webp">
              <NuxtImg src="/images/aurelian-avatar.webp" :alt="siteInfo.name" width="56" height="56" sizes="56px"
                class="aspect-square size-full object-cover" loading="lazy" referrerpolicy="no-referrer" />
            </AvatarImage>
            <AvatarFallback class="bg-primary/10 text-lg font-semibold text-primary-ink">
              {{ siteInfo.name.slice(0, 1) }}
            </AvatarFallback>
          </Avatar>
          <div class="min-w-0">
            <h3 class="text-lg font-semibold">{{ t("friends.apply.siteInfoTitle") }}</h3>
            <p class="mt-1 text-sm leading-6 text-muted">{{ t("friends.apply.siteInfoDescription") }}</p>
          </div>
        </div>

        <dl class="mt-5 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <div v-for="row in friendSiteRows" :key="row.key"
            class="group max-w-sm min-w-0 rounded-xl border border-border/70 bg-background/60 px-3.5 py-3 transition-colors hover:border-primary/25">
            <dt class="text-xs font-semibold tracking-[0.08em] text-primary-ink uppercase">{{ row.label }}</dt>
            <dd class="mt-1.5 flex items-center gap-2">
              <a v-if="row.href" :href="row.href" :target="row.href.startsWith('http') ? '_blank' : undefined"
                :rel="row.href.startsWith('http') ? 'noopener noreferrer' : undefined"
                class="min-w-0 flex-1 break-all text-sm leading-6 text-link underline-offset-4 hover:underline"
                :class="{ 'font-mono-data': row.mono }">
                {{ row.value }}
              </a>
              <span v-else class="min-w-0 flex-1 wrap-break-word text-sm leading-6"
                :class="{ 'font-mono-data': row.mono }">
                {{ row.value }}
              </span>
              <Button variant="ghost" size="icon-sm" type="button"
                class="shrink-0 text-muted opacity-70 transition-[opacity,color,background-color] group-hover:opacity-100 hover:bg-primary/10 hover:text-primary-ink focus-visible:opacity-100"
                :aria-label="`${t('friends.apply.copy')} ${row.label}`" @click="copySiteValue(row)">
                <Copy16Regular class="size-5" aria-hidden="true" />
              </Button>
            </dd>
          </div>
        </dl>
      </article>

      <form novalidate class="rounded-2xl border border-border/80 bg-background/80 p-6 shadow-sm backdrop-blur sm:p-8"
        @submit.prevent="submitApplication">
        <div class="flex items-start gap-4">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-ink"
            aria-hidden="true">
            <Send16Regular class="size-5" />
          </span>
          <div>
            <h3 class="text-lg font-semibold">{{ t("friends.apply.formTitle") }}</h3>
            <p class="mt-1 text-sm leading-6 text-muted">{{ t("friends.apply.formDescription") }}</p>
          </div>
        </div>

        <FieldGroup class="mt-7 gap-4">
          <div class="grid gap-4 sm:grid-cols-2">
            <Field :data-invalid="Boolean(errors.name)">
              <FieldLabel for="friend-site-name">{{ t("friends.apply.fields.name") }}</FieldLabel>
              <Input id="friend-site-name" v-model="application.name" name="friend-site-name"
                autocomplete="organization" :aria-invalid="Boolean(errors.name)"
                :aria-describedby="errors.name ? 'friend-site-name-error' : undefined"
                :placeholder="t('friends.apply.fields.namePlaceholder')" @update:model-value="clearError('name')" />
              <FieldError v-if="errors.name" id="friend-site-name-error">{{ errors.name }}</FieldError>
            </Field>

            <Field :data-invalid="Boolean(errors.url)">
              <FieldLabel for="friend-site-url">{{ t("friends.apply.fields.url") }}</FieldLabel>
              <Input id="friend-site-url" v-model="application.url" name="friend-site-url" type="url" autocomplete="url"
                inputmode="url" :aria-invalid="Boolean(errors.url)"
                :aria-describedby="errors.url ? 'friend-site-url-error' : undefined"
                :placeholder="t('friends.apply.fields.urlPlaceholder')" @update:model-value="clearError('url')" />
              <FieldError v-if="errors.url" id="friend-site-url-error">{{ errors.url }}</FieldError>
            </Field>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <Field :data-invalid="Boolean(errors.avatar)">
              <FieldLabel for="friend-site-avatar">{{ t("friends.apply.fields.avatar") }}</FieldLabel>
              <Input id="friend-site-avatar" v-model="application.avatar" name="friend-site-avatar" type="url"
                autocomplete="off" inputmode="url" :aria-invalid="Boolean(errors.avatar)"
                :aria-describedby="errors.avatar ? 'friend-site-avatar-error' : undefined"
                :placeholder="t('friends.apply.fields.avatarPlaceholder')" @update:model-value="clearError('avatar')" />
              <FieldError v-if="errors.avatar" id="friend-site-avatar-error">{{ errors.avatar }}</FieldError>
            </Field>

            <Field :data-invalid="Boolean(errors.email)">
              <FieldLabel for="friend-site-email">{{ t("friends.apply.fields.email") }}</FieldLabel>
              <Input id="friend-site-email" v-model="application.email" name="friend-site-email" type="email"
                autocomplete="email" :aria-invalid="Boolean(errors.email)"
                :aria-describedby="errors.email ? 'friend-site-email-error' : undefined"
                :placeholder="t('friends.apply.fields.emailPlaceholder')" @update:model-value="clearError('email')" />
              <FieldError v-if="errors.email" id="friend-site-email-error">{{ errors.email }}</FieldError>
            </Field>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <Field :data-invalid="Boolean(errors.description)">
              <FieldLabel for="friend-site-description">{{ t("friends.apply.fields.description") }}</FieldLabel>
              <Textarea id="friend-site-description" v-model="application.description" name="friend-site-description"
                rows="4" :aria-invalid="Boolean(errors.description)"
                :aria-describedby="errors.description ? 'friend-site-description-error' : undefined"
                :placeholder="t('friends.apply.fields.descriptionPlaceholder')"
                @update:model-value="clearError('description')" />
              <FieldError v-if="errors.description" id="friend-site-description-error">{{ errors.description }}
              </FieldError>
            </Field>

            <Field>
              <FieldLabel for="friend-site-message">{{ t("friends.apply.fields.message") }}</FieldLabel>
              <Textarea id="friend-site-message" v-model="application.message" name="friend-site-message" rows="4"
                :placeholder="t('friends.apply.fields.messagePlaceholder')" />
            </Field>
          </div>
        </FieldGroup>

        <div class="mt-7 rounded-2xl border border-border/70 bg-secondary/40 p-4">
          <div class="flex flex-col gap-3 sm:flex-row">
            <Button type="submit" class="flex-1 bg-primary shadow-sm">
              <Send16Regular class="size-4" aria-hidden="true" />
              {{ t("friends.apply.submit") }}
            </Button>
            <Button type="button" variant="outline" class="bg-background/70" @click="copyApplication">
              <Copy16Regular class="size-4" aria-hidden="true" />
              {{ t("friends.apply.copyApplication") }}
            </Button>
          </div>
          <p class="mt-3 text-xs leading-6 text-muted">
            {{ t("friends.apply.fallbackDescription", { email: siteInfo.application }) }}
          </p>
        </div>
      </form>
    </div>
  </section>
</template>
