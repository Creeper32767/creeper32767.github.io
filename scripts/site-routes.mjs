import { existsSync, readdirSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";

// Nuxt 页面文件可能使用的扩展名；只要包含页面文件就会被识别为路由。
const PAGE_EXTENSIONS = new Set([".js", ".jsx", ".mjs", ".ts", ".tsx", ".vue"]);

function* walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      yield* walk(path);
    } else if (entry.isFile()) {
      yield path;
    }
  }
}

function isDynamicSegment(segment) {
  return segment.includes("[") || segment.includes("]");
}

/**
 * 从 `app/pages` 自动发现静态路由，避免 sitemap / 构建校验各自维护一份手动清单。
 * 动态路由（如 `[collection]/[id].vue`）由 Portfolio 元数据单独生成，这里跳过。
 *
 * @param {string} [root]
 * @returns {string[]}
 */
export function discoverStaticRoutes(root = process.cwd()) {
  const pagesDirectory = resolve(root, "app/pages");
  if (!existsSync(pagesDirectory)) {
    return [];
  }

  const routes = new Set();

  for (const file of walk(pagesDirectory)) {
    const extension = extname(file).toLowerCase();
    if (!PAGE_EXTENSIONS.has(extension)) {
      continue;
    }

    const relativePath = relative(pagesDirectory, file).split(sep).join("/");
    const segments = relativePath.slice(0, -extension.length).split("/").filter(Boolean);

    // Nuxt 会忽略以 . 开头的文件；动态段由元数据生成，不能当成静态路由。
    if (segments[0]?.startsWith(".") || segments.some(isDynamicSegment)) {
      continue;
    }

    if (segments.at(-1) === "index") {
      segments.pop();
    }

    routes.add(`/${segments.join("/")}`);
  }

  return [...routes].sort((left, right) => {
    if (left === "/") return -1;
    if (right === "/") return 1;
    return left.localeCompare(right, "en");
  });
}
