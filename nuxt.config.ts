// https://nuxt.com/docs/api/configuration/nuxt-config
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";

import { collectFontGlyphs } from "./scripts/font-glyphs.mjs";
import { resolveCanonicalSiteUrl } from "./scripts/site-url.mjs";

interface PortfolioMeta {
  collection: string;
  items?: Array<{ id?: string }>;
}

function getPortfolioRoutes(cwd: string): string[] {
  const metaDirectory = resolve(cwd, "meta");
  if (!existsSync(metaDirectory)) {
    return [];
  }

  return readdirSync(metaDirectory)
    .filter((file: string) => file.endsWith(".json") && file !== "index.json")
    .flatMap((file: string) => {
      try {
        const raw = readFileSync(resolve(metaDirectory, file), "utf8");
        const meta = JSON.parse(raw) as PortfolioMeta;

        if (!meta.collection) {
          return [];
        }

        const basePath = `/portfolio/${encodeURIComponent(meta.collection)}`;
        const itemPaths = (meta.items ?? [])
          .filter((item): item is { id: string } => Boolean(item?.id))
          .map((item) => `${basePath}/${encodeURIComponent(item.id)}`);

        return [basePath, ...itemPaths];
      } catch (error) {
        console.warn(`[nuxt.config] 跳过无效的 meta 文件 ${file}:`, error);
        return [];
      }
    });
}

const portfolioRoutes = getPortfolioRoutes(process.cwd());

// 字体 glyph 在配置加载时扫描内容生成，避免对动态博客标题写死字符集。
const fontGlyphs = collectFontGlyphs(process.cwd());

// 只有 /portfolio 索引页按语言生成前缀变体；
// /portfolio/* 作品页通过 definePageMeta({ i18n: false }) 使用 no_prefix，只生成无前缀路由
const i18nLocalePrefixes = ["en", "ja", "zh-TW"];

const localizedPortfolioRoutes = i18nLocalePrefixes.map(
  (locale) => `/${locale}/portfolio`,
);

// 默认自规范化：CANONICAL_SITE_URL 未设置时使用当前部署的 SITE_URL
const canonicalSiteUrl = resolveCanonicalSiteUrl();

// 这些依赖按需加载，不能被 vendor 分组提前合并到首屏 chunk
const lazyDependencyMarkers = [
  "pinyin-pro",
  "@codemirror",
  "@lezer",
  "codemirror",
  "vue-codemirror",
  "style-mod",
  "w3c-keyname",
  "crelt",
  "@internationalized",
  "@nuxt/content",
  "@sqlite.org",
  "sqlite3",
  "vue-sonner",
];

const isLazyDependency = (id: string) =>
  lazyDependencyMarkers.some(
    (marker) =>
      id.includes(`node_modules/${marker}`) ||
      id.includes(`node_modules\\${marker}`),
  );

export default defineNuxtConfig({
  ssr: true,
  // @nuxt/fonts 会把 @font-face（尤其是 Noto Sans SC 的 unicode-range 切片）提升为内联 <style>
  // 关闭样式内联后，这些规则会保留在构建产物的 CSS 文件中，避免每个页面重复携带 @font-face
  features: {
    inlineStyles: false,
  },
  watchers: {
    chokidar: {
      ignored: [
        "**/node_modules/**",
        "**/.git/**",
        "**/.nuxt/**",
        "**/.output/**",
      ],
    },
  },
  nitro: {
    // compatibilityDate 早于 2024-05-07 时，Nitro 在 Netlify 上会选中 legacy 预设，
    // 它在 `nuxt generate` 时会向不存在的 .netlify/functions-internal/server 写入 server.json 导致构建失败。
    // 全静态部署显式使用 netlify-static；其他环境（如 GitHub Pages）保持自动检测。
    preset: process.env.NETLIFY ? "netlify-static" : undefined,
    prerender: {
      crawlLinks: true,
      // 本地开发允许部分路由失败；CI/部署环境必须让预渲染错误直接中断构建，
      // 避免静态站点缺失页面却仍然部署成功。
      failOnError: Boolean(
        process.env.CI || process.env.NETLIFY || process.env.CF_PAGES,
      ),
      // /.netlify/images 是 Netlify Image CDN 的运行时端点，构建期不存在，不能被爬虫预渲染
      ignore: ["/.netlify/"],
      routes: [...portfolioRoutes, ...localizedPortfolioRoutes],
    },
    serverAssets: [
      { baseName: "content", dir: "./content" },
      { baseName: "meta", dir: "./meta" },
    ],
  },

  modules: [
    "@nuxt/content",
    "@nuxt/image",
    "@nuxt/fonts",
    "shadcn-nuxt",
    "@nuxtjs/i18n",
    "@nuxtjs/color-mode",
    "@nuxt/eslint",
  ],

  fonts: {
    defaults: {
      styles: ["normal"],
      formats: ["woff2"],
      // 仅 UI 字体预加载；大体积标题/等宽字体按需加载。
      preload: false,
    },
    experimental: {
      disableLocalFallbacks: true,
    },
    families: [
      {
        name: "Google Sans Flex",
        src: "/fonts/GoogleSansFlex.woff2",
        weight: "400 700",
        style: "normal",
        glyphs: fontGlyphs.ui,
        display: "swap",
        global: true,
        preload: true,
      },
      {
        // Fontsource 的 Google Fonts 镜像包：本地 npm 包 + 可变字体切片，
        // 不依赖构建环境访问 fonts.google.com 元数据接口。
        name: "Noto Sans SC Variable",
        provider: "npm",
        weights: ["400 700"],
        styles: ["normal"],
        subsets: ["chinese-simplified", "latin", "latin-ext"],
        display: "swap",
        // 作为 --font-sans 的中文回退，需要显式注入带 unicode-range 的 @font-face 切片。
        global: true,
        preload: false,
      },
      {
        name: "Outfit Variable",
        provider: "npm",
        weights: ["400 600"],
        styles: ["normal"],
        subsets: ["latin", "latin-ext"],
        display: "swap",
        preload: false,
      },
      {
        name: "GenSenRounded",
        src: "/fonts/GenSenRounded-B.woff2",
        weight: "700",
        style: "normal",
        glyphs: fontGlyphs.display,
        display: "swap",
        global: true,
        preload: false,
      },
      {
        name: "GenSenRounded",
        src: "/fonts/GenSenRounded-H.woff2",
        weight: "800",
        style: "normal",
        glyphs: fontGlyphs.display,
        display: "swap",
        global: true,
        preload: false,
      },
      {
        name: "MapleMono",
        src: "/fonts/MapleMono-Regular.woff2",
        weight: "400",
        style: "normal",
        glyphs: fontGlyphs.mono,
        display: "swap",
        preload: false,
      },
      {
        // MapleMono 没有独立 Medium 静态字重；复用 Regular 轮廓声明 500，
        // 让 font-medium 与文档中的 400/500 字重契约保持一致，且不会额外增加文件体积。
        name: "MapleMono",
        src: "/fonts/MapleMono-Regular.woff2",
        weight: "500",
        style: "normal",
        glyphs: fontGlyphs.mono,
        display: "swap",
        preload: false,
      },
      {
        name: "MapleMono",
        src: "/fonts/MapleMono-Bold.woff2",
        weight: "700",
        style: "normal",
        glyphs: fontGlyphs.mono,
        display: "swap",
        preload: false,
      },
    ],
  },

  i18n: {
    baseUrl: canonicalSiteUrl,
    strategy: "prefix_except_default",
    defaultLocale: "zh-CN",
    locales: [
      {
        code: "zh-CN",
        language: "zh-CN",
        name: "简体中文",
        file: "zh-CN.json",
      },
      {
        code: "en",
        language: "en",
        name: "English",
        file: "en.json",
      },
      {
        code: "ja",
        language: "ja",
        name: "日本語",
        file: "ja.json",
      },
      {
        code: "zh-TW",
        language: "zh-TW",
        name: "繁體中文",
        file: "zh-TW.json",
      },
    ],
    langDir: "locales",
    // 路由本地化配置统一来自 definePageMeta({ i18n })，
    // 不再扫描已弃用的 defineI18nRoute() 宏
    customRoutes: "meta",
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: "i18n_redirected",
      redirectOn: "root",
    },
  },

  image: {
    quality: 80,
    format: ["avif", "webp", "png", "jpeg"],
    presets: {
      avatar: {
        modifiers: {
          format: "webp",
          width: 96,
          height: 96,
          fit: "cover",
          quality: 85,
        },
      },
    },
  },

  shadcn: {
    prefix: "",
    componentDir: "./app/components/ui",
  },

  colorMode: {
    // 跟随系统偏好，允许用户手动选择 light / dark / system
    preference: "system",
    fallback: "system",
    classSuffix: "",
    dataValue: "theme",
  },

  devtools: { enabled: true },

  compatibilityDate: "2024-04-03",

  // vue-sonner v2 将样式独立发布，必须显式引入，否则 Toaster 弹出的 toast 无定位样式（表现为调用无效）
  css: ["~/assets/main.css", "vue-sonner/style.css"],

  app: {
    head: {
      // html lang / title / description 由 useLocaleHead 与 useSiteSeo 按语言动态处理
      link: [
        {
          rel: "icon",
          href: "/favicon.ico",
        },
      ],
    },
  },

  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: [
        "@codemirror/view",
        "@ntkrnl64/fluentui-vue-icons",
        "@vueuse/core",
        "class-variance-authority",
        "cn",
        "codemirror",
        "pinia",
        "reka-ui",
        "vue-codemirror",
      ],
    },

    build: {
      rolldownOptions: {
        output: {
          // 把共享入口 chunk 按依赖域拆成更小的 vendor chunk，避免单个 chunk 超过 500 kB
          codeSplitting: {
            groups: [
              {
                name: "vue-vendor",
                test: /node_modules[\\/](?:vue|vue-router|vue-demi|@vue|unhead|@unhead)[\\/]/,
                priority: 40,
              },
              {
                name: "i18n-vendor",
                test: /node_modules[\\/](?:@intlify|intl-messageformat|@formatjs|@nuxtjs[\\/]i18n)[\\/]/,
                priority: 35,
              },
              {
                name: "ui-vendor",
                test: /node_modules[\\/](?:reka-ui|@floating-ui|@vueuse|@radix-ui)[\\/]/,
                priority: 30,
                minShareCount: 2,
              },
              {
                name: "nuxt-vendor",
                test: (id) =>
                  /node_modules[\\/](?:nuxt|@nuxt|@nuxtjs)[\\/]/.test(id) &&
                  !id.includes("node_modules/@nuxt/content"),
                priority: 25,
              },
              {
                name: "icons-vendor",
                test: /node_modules[\\/]@ntkrnl64[\\/]fluentui-vue-icons[\\/]/,
                priority: 25,
                minShareCount: 2,
              },
              {
                name: "state-vendor",
                test: /node_modules[\\/]pinia[\\/]/,
                priority: 25,
              },
              {
                name: "vendor",
                test: (id) =>
                  id.includes("node_modules") && !isLazyDependency(id),
                priority: 10,
                minShareCount: 2,
                maxSize: 300_000,
              },
            ],
          },
        },
      },
    },
  },
});
