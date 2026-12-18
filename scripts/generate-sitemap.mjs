import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { resolveSiteUrl } from "./site-url.mjs";

const rootDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const metadataDirectory = resolve(rootDirectory, "meta");
const publicDirectory = resolve(rootDirectory, "public");
const baseUrl = resolveSiteUrl();
const defaultLocale = "zh-CN";
const locales = ["zh-CN", "en", "ja", "zh-TW"];

const staticRoutes = [
  "/",
  "/deeper-intro",
  "/fursona",
  "/projects",
  "/projects/editor",
  "/projects/reader-card",
  "/projects/capture-screen",
  "/projects/color-convertor",
  "/software-picks",
  "/friends",
  "/portfolio",
];

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function localePath(route, locale) {
  if (locale === defaultLocale) return route;
  return route === "/" ? `/${locale}` : `/${locale}${route}`;
}

function absoluteUrl(route) {
  return route === "/" ? `${baseUrl}/` : `${baseUrl}${route}`;
}

function isNoPrefixRoute(route) {
  return route.startsWith("/portfolio/");
}

function collectRoutes() {
  const routes = new Set(staticRoutes);
  const indexPath = resolve(metadataDirectory, "index.json");
  if (!existsSync(indexPath)) {
    return [...routes];
  }

  const index = readJson(indexPath);
  for (const collection of index.collections ?? []) {
    if (!collection?.key) continue;

    const collectionRoute = `/portfolio/${encodeURIComponent(collection.key)}`;
    routes.add(collectionRoute);

    const metaPath = collection.metaPath
      ? resolve(rootDirectory, collection.metaPath)
      : resolve(metadataDirectory, `${collection.key}.json`);
    if (!existsSync(metaPath)) continue;

    const meta = readJson(metaPath);
    for (const item of meta.items ?? []) {
      if (typeof item.url === "string" && item.url.startsWith("/")) {
        routes.add(item.url);
      } else if (item.id) {
        routes.add(`${collectionRoute}/${encodeURIComponent(item.id)}`);
      }
    }
  }

  return [...routes].sort((left, right) => {
    if (left === "/") return -1;
    if (right === "/") return 1;
    return left.localeCompare(right, "en");
  });
}

function buildSitemap(routes) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ];
  let urlCount = 0;

  for (const route of routes) {
    // /portfolio/* 作品页使用 no_prefix：所有语言共用同一个无前缀 URL
    if (isNoPrefixRoute(route)) {
      lines.push("  <url>");
      lines.push(`    <loc>${escapeXml(absoluteUrl(route))}</loc>`);
      lines.push("  </url>");
      urlCount += 1;
      continue;
    }

    const alternates = locales.map((locale) => ({
      locale,
      href: absoluteUrl(localePath(route, locale)),
    }));
    const defaultHref = absoluteUrl(localePath(route, defaultLocale));

    for (const { href } of alternates) {
      lines.push("  <url>");
      lines.push(`    <loc>${escapeXml(href)}</loc>`);
      for (const alternate of alternates) {
        lines.push(
          `    <xhtml:link rel="alternate" hreflang="${alternate.locale}" href="${escapeXml(alternate.href)}" />`,
        );
      }
      lines.push(
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(defaultHref)}" />`,
      );
      lines.push("  </url>");
    }
    urlCount += alternates.length;
  }

  lines.push("</urlset>", "");
  return { xml: lines.join("\n"), urlCount };
}

const routes = collectRoutes();
const { xml, urlCount } = buildSitemap(routes);
writeFileSync(resolve(publicDirectory, "sitemap.xml"), xml);
writeFileSync(
  resolve(publicDirectory, "robots.txt"),
  ["User-Agent: *", "Disallow:", "", `Sitemap: ${baseUrl}/sitemap.xml`, ""].join(
    "\n",
  ),
);
console.log(
  `Generated sitemap.xml with ${routes.length} routes (${urlCount} URLs) for ${baseUrl}.`,
);
console.log(`Generated robots.txt for ${baseUrl}.`);
