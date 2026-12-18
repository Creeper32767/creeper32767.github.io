/**
 * 按文件名读取 /content 下的 JSON 数据文件。
 *
 * Nuxt/Vite 会把 import.meta.glob 读取 content 目录时生成的键规范化为相对 srcDir 的路径，
 * 并不会保留编写时的别名形式，因此这里按文件名兜底匹配，避免 key 格式差异导致加载失败
 */
const contentJsonFiles = import.meta.glob("~~/content/**/*.json", {
  import: "default",
}) as Record<string, () => Promise<unknown>>;

const contentJsonLoaders = new Map<string, () => Promise<unknown>>();

for (const [key, loader] of Object.entries(contentJsonFiles)) {
  const fileName = key.split("/").pop();
  if (fileName && !contentJsonLoaders.has(fileName)) {
    contentJsonLoaders.set(fileName, loader);
  }
}

/**
 * 异步加载 /content 下的 JSON 文件
 *
 * @example await loadContentJson<SoftwareSection[]>("software.json")
 */
export async function loadContentJson<T>(fileName: string): Promise<T> {
  const loader = contentJsonLoaders.get(fileName);
  if (!loader) {
    throw new Error(`Content JSON not found: ${fileName}`);
  }

  return (await loader()) as T;
}

/**
 * 页面使用的 JSON 数据加载器，内部使用 useAsyncData 处理 SSR 与缓存
 *
 * @example const { data } = await useContentJson<SoftwareSection[]>("software.json");
 */
export function useContentJson<T>(fileName: string) {
  return useAsyncData<T>(`content-json-${fileName}`, () =>
    loadContentJson<T>(fileName),
  );
}
