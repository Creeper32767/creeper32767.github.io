import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { resolveCanonicalSiteUrl } from "./site-url.mjs";

const rootDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const metadataDirectory = resolve(rootDirectory, "meta");
const outputDirectory = existsSync(resolve(rootDirectory, "dist"))
  ? resolve(rootDirectory, "dist")
  : resolve(rootDirectory, ".output/public");
const outputRoot = resolve(outputDirectory);
const baseUrl = resolveCanonicalSiteUrl();
// 默认语言 zh-CN 不带前缀，因此只有这三个语言存在旧版前缀地址
const legacyLocales = ["en", "ja", "zh-TW"];
const deployTargets = new Set(["netlify", "cloudflare", "github"]);
const requestedDeployTarget =
  process.env.DEPLOY_TARGET ||
  (process.env.NETLIFY
    ? "netlify"
    : process.env.CF_PAGES
      ? "cloudflare"
      : "github");
const deployTarget = deployTargets.has(requestedDeployTarget)
  ? requestedDeployTarget
  : "github";

if (deployTarget !== requestedDeployTarget) {
  console.warn(
    `[redirects] 未知的 DEPLOY_TARGET "${requestedDeployTarget}"，按 github 处理。`,
  );
}

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** 把 URL 编码的路由还原成文件系统路径（GitHub Pages 会解码请求路径）。 */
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

function hasControlCharacters(value) {
  return Array.from(value).some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint < 0x20 || codePoint === 0x7f;
  });
}

/** 判断 candidate 是否位于 root 内（含 root 本身）。 */
function isInside(root, candidate) {
  const relativePath = relative(root, candidate);
  return (
    relativePath === "" ||
    (relativePath !== ".." &&
      !relativePath.startsWith(`..${sep}`) &&
      !isAbsolute(relativePath))
  );
}

function resolveInside(root, ...segments) {
  const candidate = resolve(root, ...segments);
  if (!isInside(root, candidate)) {
    throw new Error(`[redirects] 路径越界: ${candidate}`);
  }
  return candidate;
}

/**
 * 解码后的路由不能包含父目录片段、Windows 分隔符或控制字符，
 * 否则会从 .output/public 逃逸到其他目录。
 */
function assertSafeRoute(route) {
  const segments = decodeRoute(route).split("/").filter(Boolean);
  const unsafe = segments.some(
    (segment) =>
      segment === "." ||
      segment === ".." ||
      segment.includes("\\") ||
      hasControlCharacters(segment),
  );
  if (unsafe) {
    throw new Error(`[redirects] 不安全的路由: ${route}`);
  }
}

function collectRoutes() {
  const routes = new Set();
  const indexPath = resolve(metadataDirectory, "index.json");
  if (!existsSync(indexPath)) {
    return [];
  }

  const index = readJson(indexPath);
  for (const collection of index.collections ?? []) {
    if (!collection?.key) continue;

    const collectionRoute = `/portfolio/${encodeURIComponent(collection.key)}`;
    routes.add(collectionRoute);

    const metaPath = collection.metaPath
      ? resolveInside(rootDirectory, collection.metaPath)
      : resolveInside(metadataDirectory, `${collection.key}.json`);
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

  for (const route of routes) {
    assertSafeRoute(route);
  }

  return [...routes];
}

function redirectHtml(route, locale) {
  const href = escapeHtml(route);
  const canonical = escapeHtml(`${baseUrl}${route}`);
  return `<!DOCTYPE html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Redirecting…</title>
<meta http-equiv="refresh" content="0; url=${href}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="noindex">
<script>location.replace(${JSON.stringify(route)} + location.search + location.hash);</script>
</head>
<body>
<p>Redirecting to <a href="${href}">${canonical}</a>…</p>
</body>
</html>
`;
}

/** Netlify 需要 `!` 强制覆盖已存在的静态占位页；Cloudflare 不支持 `!`。 */
function buildRedirects(routes, target) {
  const force = target === "netlify" ? "!" : "";
  const lines = routes.flatMap((route) =>
    legacyLocales.map((locale) => `/${locale}${route}  ${route}  301${force}`),
  );
  return `${lines.join("\n")}\n`;
}

if (!existsSync(outputDirectory)) {
  console.error(
    `[redirects] 输出目录 (${relative(rootDirectory, outputDirectory)}) 不存在，请先运行 nuxt generate 生成静态站点。`,
  );
  process.exit(1);
}

const routes = collectRoutes();
let count = 0;

for (const route of routes) {
  assertSafeRoute(route);
  const routePath = decodeRoute(route).replace(/^\//, "");
  for (const locale of legacyLocales) {
    const filePath = resolveInside(outputRoot, locale, routePath, "index.html");
    // 不覆盖真实页面（例如仍然保留语言前缀的索引页）
    if (existsSync(filePath)) continue;

    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, redirectHtml(route, locale));
    count += 1;
  }
}

if (deployTarget !== "github") {
  writeFileSync(
    resolve(outputDirectory, "_redirects"),
    buildRedirects(routes, deployTarget),
  );
  console.log(
    `Generated _redirects for ${deployTarget} with ${routes.length * legacyLocales.length} rules.`,
  );
} else {
  // 清理上一次构建可能留下的平台专用文件
  rmSync(resolve(outputDirectory, "_redirects"), { force: true });
}

console.log(
  `Generated ${count} legacy portfolio redirect pages for ${routes.length} routes (canonical: ${baseUrl}).`,
);
