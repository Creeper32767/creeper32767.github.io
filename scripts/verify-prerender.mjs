import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { discoverStaticRoutes } from "./site-routes.mjs";

const rootDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const metadataDirectory = resolve(rootDirectory, "meta");
const outputDirectory = existsSync(resolve(rootDirectory, "dist"))
  ? resolve(rootDirectory, "dist")
  : resolve(rootDirectory, ".output/public");
const defaultLocale = "zh-CN";
const locales = ["zh-CN", "en", "ja", "zh-TW"];

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, "utf8"));
}

/** 静态输出目录使用解码后的文件名（例如中文作品 ID） */
function decodeRoute(route) {
  return route
    .split("/")
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    })
    .join("/");
}

function localePath(route, locale) {
  if (locale === defaultLocale) return route;
  return route === "/" ? `/${locale}` : `/${locale}${route}`;
}

function routeToOutputFile(route) {
  const routePath = decodeRoute(route).replace(/^\/+/, "");
  return resolve(outputDirectory, routePath, "index.html");
}

function collectPortfolioRoutes() {
  const indexPath = resolve(metadataDirectory, "index.json");
  if (!existsSync(indexPath)) return [];

  const index = readJson(indexPath);
  const routes = new Set();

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
      if (typeof item.url === "string" && item.url.startsWith("/portfolio/")) {
        routes.add(item.url);
      } else if (item.id) {
        routes.add(`${collectionRoute}/${encodeURIComponent(item.id)}`);
      }
    }
  }

  return [...routes];
}

if (!existsSync(outputDirectory)) {
  console.error(
    `[verify] 输出目录 (${relative(rootDirectory, outputDirectory)}) 不存在，请先运行 nuxt generate 生成静态站点。`,
  );
  process.exit(1);
}

const staticRoutes = discoverStaticRoutes(rootDirectory);
const expectedRoutes = [
  ...staticRoutes.flatMap((route) =>
    locales.map((locale) => localePath(route, locale)),
  ),
  ...collectPortfolioRoutes(),
];

const missing = expectedRoutes.filter(
  (route) => !existsSync(routeToOutputFile(route)),
);

if (missing.length) {
  console.error(`[verify] 缺少 ${missing.length} 个预渲染页面：`);
  for (const route of missing) {
    console.error(
      `  - ${route} -> ${relative(rootDirectory, routeToOutputFile(route))}`,
    );
  }
  process.exit(1);
}

console.log(`[verify] 已验证 ${expectedRoutes.length} 个预渲染页面。`);
