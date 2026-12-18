# Creeper32767's Personal Website

<div align="center">

The source code for my personal portfolio and blog, hosted at [creeper32767.github.io](https://creeper32767.github.io).

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-Deployed-green.svg)](https://creeper32767.github.io/)

</div>

## About the project

This repository contains the source code for my personal website. It is a content-driven Nuxt application for sharing projects, writing, and other personal content.

The application uses Nuxt's file-based routing and Nuxt Content to render pages from the `content/` directory. The interface is built with Vue, Tailwind CSS, and shadcn-nuxt components, with VueUse providing client-side utilities such as responsive server-side rendering support.

## Built with

- [Nuxt 4](https://nuxt.com/)
- [Vue 3](https://vuejs.org/)
- [Nuxt Content](https://content.nuxt.com/)
- [@nuxtjs/i18n](https://i18n.nuxtjs.org/)
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [shadcn-nuxt](https://www.shadcn-vue.com/)
- [Pinia](https://pinia.vuejs.org/)
- [VueUse](https://vueuse.org/)

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) and [pnpm](https://pnpm.io/)
- A modern web browser

This project uses pnpm and includes a `pnpm-workspace.yaml` file for workspace and build configuration.

### Installation

Clone the repository and install its dependencies:

```sh
git clone https://github.com/Creeper32767/creeper32767.github.io.git
cd creeper32767.github.io
pnpm install
```

### Development

Start the Nuxt development server:

```sh
pnpm dev
```

The site is available at [http://localhost:3000](http://localhost:3000).

Portfolio metadata in `meta/` is generated from Markdown frontmatter and content. The generator runs automatically before development, builds, and static generation; run it directly with `pnpm metadata:generate` when needed.

Runtime font subsets in `public/fonts/` are generated from the source fonts in `app/assets/fonts/source/`. Generation runs automatically before development, builds, and static generation with a stale check; run `pnpm fonts:generate` to force a rebuild. The generated WOFF2 files are not tracked in git.

### Production

Build the application:

```sh
pnpm build
```

Generate a static version of the site:

```sh
pnpm generate
```

Preview a production build locally:

```sh
pnpm preview
```

The available commands are defined in [`package.json`](./package.json).

## Site notifications

Site-wide toast notifications are configured in [`public/message.json`](./public/message.json) and loaded asynchronously by [`app/plugins/site-message.client.ts`](./app/plugins/site-message.client.ts).

### Message format

```json
{
  "messages": [
    {
      "id": "[ID]",
      "title": "[YOUR TITLE]",
      "description": "[CONTENT]",
      "variant": "info",
      "duration": 3000,
      "startsAt": "2026-12-18T00:00:00+08:00",
      "endsAt": "2026-12-20T00:00:00+08:00"
    }
  ]
}
```

| Field | Required | Description |
| --- | --- | --- |
| `id` | Yes | Unique, stable identifier used for de-duplication. Change it to show an updated message again. |
| `title` | Yes | Toast title. Keep it short. |
| `description` | No | Supporting text. One or two sentences at most. |
| `variant` | No | `info` (default), `success`, `warning`, or `error`. |
| `duration` | No | Display time in milliseconds. Defaults to `8000`. |
| `startsAt` | No | ISO 8601 start time. The message is hidden before this time. |
| `endsAt` | No | ISO 8601 end time. The message is hidden after this time. |

### Ordering

Messages are displayed **stacked in array order**, with the first JSON message at the top of the stack. The plugin calls Sonner in reverse order so the first entry is rendered first/top. Put the most important or time-sensitive message first.

### Duration guidelines

Use these buckets so messages are readable without lingering too long:

| Description length | Duration |
| --- | --- |
| ≤ 30 characters | `3000` |
| 31–70 characters | `5000` |
| 71–120 characters | `7000` |
| > 120 characters | `10000` |

Keep durations between `3000` and `10000`. If `duration` is omitted, the plugin falls back to `5000`.

Each `duration` is the time a message should remain **fully visible after it becomes the top toast**. The plugin computes each toast's lifetime cumulatively so stacked messages do not disappear early:

| Message position | Actual toast lifetime |
| --- | --- |
| 1 (top) | `d1` |
| 2 | `d1 + d2` |
| 3 | `d1 + d2 + d3` |

Because messages are stacked, the total time is roughly the sum of their durations. Keep the queue short.

### Display rules

- A message is shown once per browser. Seen IDs are stored in `localStorage` under `site-messages:seen`.
- To re-show an edited message, change its `id` or clear that `localStorage` key.
- Only messages inside their `startsAt` / `endsAt` window are shown.
- Messages are stacked; only the top toast is fully expanded. Cumulative lifetimes ensure each message gets its full duration once it reaches the top. Keep the queue to 2–3 messages.
- Cumulative lifetimes assume natural auto-close. If a toast is dismissed early, lower toasts may remain longer than their own duration.
- The plugin runs on the client after hydration and waits for the global Toaster before showing messages, so notifications are not part of the SSR output.

## Deployment

The site is deployed as static output (`.output/public`) to GitHub Pages, Netlify, and Cloudflare Pages. `sitemap.xml` and `robots.txt` are generated at build time and are not tracked in git.

### Site URL

All absolute URLs (sitemap, `robots.txt`, canonical, hreflang, `og:url`) use the URL of the deployment being built:

| Variable | Purpose | Default |
| --- | --- | --- |
| `SITE_URL` | Deployment URL used by `sitemap.xml` and `robots.txt` | `https://creeper32767.github.io` |
| `CANONICAL_SITE_URL` | Canonical / hreflang / `og:url` origin | `SITE_URL` (self-canonical) |

`SITE_URL` falls back to `NUXT_PUBLIC_SITE_URL`, then Netlify's `URL`, then Cloudflare's `CF_PAGES_URL`, then the GitHub Pages default. Set `SITE_URL` explicitly when using a custom domain.

`CANONICAL_SITE_URL` is optional. Leave it unset for self-canonical deployments (the default); set it only if every deployment should point canonical URLs at one primary domain.

### Platform settings

- **GitHub Pages**: the workflow sets `SITE_URL=https://creeper32767.github.io`.
- **Netlify**: build command `pnpm generate`, publish directory `.output/public`. `URL` is detected automatically; set `SITE_URL` for a custom domain. Legacy portfolio URLs are emitted as `_redirects` with `301!`.
- **Cloudflare Pages**: build command `pnpm generate`, output directory `.output/public`. `CF_PAGES_URL` is detected automatically; set `SITE_URL` for a custom domain. Legacy portfolio URLs are emitted as `_redirects` with `301`.

`DEPLOY_TARGET=netlify|cloudflare|github` overrides platform detection for the redirect file. Each platform should build from source so the correct redirect variant is generated.

The repository also includes a GitHub Actions workflow for GitHub Pages deployment. The workflow installs dependencies, runs `pnpm generate` to build the static site (including regenerated font subsets), and uploads `.output/public`. Deployments are triggered by pushes to the `main` branch and can also be started manually from the Actions tab.

See the [Nuxt deployment documentation](https://nuxt.com/docs/getting-started/deployment) and [GitHub Pages documentation](https://docs.github.com/en/pages) for additional details.

## License

Distributed under the MIT License. See [LICENSE](./LICENSE) for more information.

## Contact

Creeper32767 - [@Creeper32767](https://github.com/Creeper32767)

Project link: [https://github.com/Creeper32767/creeper32767.github.io](https://github.com/Creeper32767/creeper32767.github.io)
